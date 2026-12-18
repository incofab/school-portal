<?php

namespace App\Support\ResultPublications;

use App\Actions\Messages\SendTermResultToGuardians;
use App\Enums\InstitutionUserType;
use App\Enums\PriceLists\PaymentStructure;
use App\Enums\TermType;
use App\Models\Institution;
use App\Models\InstitutionGroup;
use App\Models\PriceList;
use App\Models\ResultPublication;
use App\Models\TermResult;
use App\Models\User;
use App\Support\Audit\AcademicIntegrityActivityLogger;
use App\Support\Audit\ModelAudit;
use App\Support\CommissionHandler;
use App\Support\Fundings\FundingHandler;
use App\Support\Res;
use App\Support\SettingsHandler;
use App\Support\TransactionHandler;
use DB;
use Exception;
use Illuminate\Support\Str;

abstract class PublishResult
{
  protected $resultsToPublish;

  protected $numOfStudents;

  protected $academicSessionId;

  protected $term;

  protected InstitutionGroup $institutionGroup;

  protected array $submittedClassIds;

  /**
   * @var array{
   *  'institution_id': int,
   *  'institution_group_id': int,
   *  'academic_session_id': int,
   *  'payment_structure': string
   * } $resultPublicationBindingData
   */
  protected array $resultPublicationBindingData;

  public function __construct(
    protected User $staffUser,
    protected Institution $institution,
    protected SettingsHandler $settingHandler,
    protected PriceList $priceList,
    array $submittedClassIds,
    ?int $academicSessionId = null,
    TermType|string|null $term = null,
    protected ?bool $sendToGuardiansWhatsapp = false
  ) {
    $this->submittedClassIds = $submittedClassIds;
    $this->institutionGroup = $priceList->institutionGroup;
    $this->academicSessionId =
      $academicSessionId ?? $this->settingHandler->getCurrentAcademicSession();
    $this->term =
      $term instanceof TermType
        ? $term->value
        : $term ?? $settingHandler->getCurrentTerm();
    $this->resultsToPublish = $this->queryResultsToPublish()->get();
    $this->numOfStudents = $this->countStudents();

    $this->resultPublicationBindingData = [
      // 'institution_id' => $this->institution->id,
      'institution_group_id' => $this->institutionGroup->id,
      'academic_session_id' => $this->academicSessionId,
      'payment_structure' => $this->priceList->payment_structure
    ];
  }

  abstract public function getAmountToPay();

  public function getBillingSummary(?float $amountToPay = null): array
  {
    $amountToPay = $amountToPay ?? $this->getAmountToPay();
    $walletBalance = $this->institutionGroup->credit_wallet;
    $amountNeeded = max($amountToPay - $walletBalance, 0);

    return [
      'amount_to_pay' => $amountToPay,
      'wallet_balance' => $walletBalance,
      'amount_needed' => $amountNeeded,
      'has_insufficient_balance' => $amountNeeded > 0,
      'can_get_loan' =>
        $amountNeeded <= 0 ||
        $this->institutionGroup->canGetLoan($amountNeeded),
      'results_to_publish_count' => $this->resultsToPublish->count(),
      'num_of_students' => $this->numOfStudents,
      'payment_structure' => $this->priceList->payment_structure->value,
      'unit_amount' => $this->priceList->amount
    ];
  }

  public function execute(): Res
  {
    $publication = null;
    $resultsToPublishCount = 0;

    $res = DB::transaction(function () use (
      &$publication,
      &$resultsToPublishCount
    ) {
      $this->institutionGroup = $this->institutionGroup->freshWithLockForUpdate();
      $this->resultsToPublish = $this->queryResultsToPublish(true)->get();
      $this->numOfStudents = $this->countStudents();
      $resultsToPublishCount = $this->resultsToPublish->count();

      if ($resultsToPublishCount <= 0) {
        return failRes('No unpublished result found');
      }

      $amountToPay = $this->getAmountToPay();

      if ($this->institutionGroup->credit_wallet < $amountToPay) {
        $loanRes = $this->processLoan($amountToPay);
        if ($loanRes->isNotSuccessful()) {
          return $loanRes;
        }

        $this->institutionGroup = $this->institutionGroup->freshWithLockForUpdate();
      }

      $publication = ModelAudit::withoutAuditingFor(
        ResultPublication::class,
        fn() => $this->createResultPublication($resultsToPublishCount)
      );

      TermResult::whereIn('id', $this->resultsToPublish->pluck('id'))->update([
        'result_publication_id' => $publication->id,
        ...$this->settingHandler->resultActivationRequired()
          ? []
          : ['is_activated' => true]
      ]);

      if ($amountToPay > 0) {
        $reference = Str::orderedUuid()->toString();

        $dTransaction = TransactionHandler::make(
          $this->institution,
          $reference
        )->deductCreditWallet($amountToPay, $publication, 'Result Publication');

        CommissionHandler::make($reference)->creditPartners(
          $this->institutionGroup,
          $amountToPay,
          $dTransaction,
          $this->getPartnerCommissionAmount($amountToPay)
        );
      }

      return successRes('Result published successfully');
    });

    if ($res->isNotSuccessful() || !$publication) {
      return $res;
    }

    app(AcademicIntegrityActivityLogger::class)->resultPublished(
      $this->institution,
      $publication,
      $resultsToPublishCount,
      $this->submittedClassIds,
      (bool) $this->sendToGuardiansWhatsapp
    );

    if ($this->sendToGuardiansWhatsapp) {
      $this->sendResultsToGuardians();
    }

    return $res;
  }

  private function getPartnerCommissionAmount(float $amountToPay): ?float
  {
    if ($this->priceList->partner_commission <= 0) {
      return null;
    }

    if ($this->priceList->amount <= 0) {
      return null;
    }

    return ($amountToPay / $this->priceList->amount) *
      $this->priceList->partner_commission;
  }

  public function sendResultsToGuardians()
  {
    (new SendTermResultToGuardians(
      $this->institution,
      $this->staffUser
    ))->multiSend($this->resultsToPublish);
  }

  protected function getResultPublication(): ?ResultPublication
  {
    return ResultPublication::query()
      ->where([...$this->resultPublicationBindingData, 'term' => $this->term])
      ->first();
  }

  private function createResultPublication(
    int $resultsToPublishCount
  ): ResultPublication {
    $publication = $this->getResultPublication();

    if (!$publication) {
      $publication = ResultPublication::create([
        ...$this->resultPublicationBindingData,
        'institution_id' => $this->institution->id,
        'term' => $this->term,
        'num_of_results' => $resultsToPublishCount,
        'staff_user_id' => $this->staffUser->id,
        'num_of_students' => $this->numOfStudents
      ]);
    } else {
      $publication
        ->fill([
          'num_of_results' =>
            $publication->num_of_results + $resultsToPublishCount,
          'staff_user_id' => $this->staffUser->id,
          'num_of_students' => $this->numOfStudents
        ])
        ->save();
    }

    return $publication;
  }

  private function processLoan($amountToPay): Res
  {
    $loanAmountNeeded = $amountToPay - $this->institutionGroup->credit_wallet;

    if (!$this->institutionGroup->canGetLoan($loanAmountNeeded)) {
      return failRes(
        'Insufficient Credit Balance. ₦' .
          number_format($amountToPay) .
          ' Required.',
        [
          'insufficient_balance' => true,
          'billing' => $this->getBillingSummary($amountToPay)
        ]
      );
    }

    $data = [
      'amount' => $loanAmountNeeded,
      'reference' => Str::orderedUuid()->toString(),
      'remark' => 'Loan for Result Publication'
    ];

    $obj = new FundingHandler($this->institutionGroup, $this->staffUser, $data);
    $res = $obj->requestDebt();

    return $res;
  }

  private function queryResultsToPublish(bool $lockForUpdate = false)
  {
    $query = TermResult::where('institution_id', $this->institution->id)
      ->whereIn('classification_id', $this->submittedClassIds)
      ->where('academic_session_id', $this->academicSessionId)
      ->where('term', $this->term)
      ->where('for_mid_term', false)
      ->whereNull('result_publication_id')
      ->with('student.user', 'student.guardian', 'academicSession');

    return $lockForUpdate ? $query->lockForUpdate() : $query;
  }

  private function countStudents(): int
  {
    return $this->institutionGroup
      ->institutions()
      ->withCount([
        'institutionUsers as student_users_count' => fn($query) => $query
          ->withoutGlobalScope('institution')
          ->where('type', InstitutionUserType::Student->value)
      ])
      ->get()
      ->sum('student_users_count');
  }

  public static function make(
    User $staffUser,
    Institution $institution,
    SettingsHandler $settingHandler,
    PriceList $priceList,
    array $submittedClassIds,
    ?int $academicSessionId = null,
    TermType|string|null $term = null,
    ?bool $sendToGuardiansWhatsapp = false
  ): static {
    $className = '';
    switch ($priceList->payment_structure) {
      case PaymentStructure::PerStudentPerTerm:
        $className = PublishResultPerStudentPerTerm::class;
        break;
      case PaymentStructure::PerStudentPerSession:
        $className = PublishResultPerStudentPerSession::class;
        break;
      case PaymentStructure::PerTerm:
        $className = PublishResultPerTerm::class;
        break;
      case PaymentStructure::PerSession:
        $className = PublishResultPerSession::class;
        break;
      default:
        throw new Exception('Payment structure unrecognized');
        break;
    }

    return new $className(
      $staffUser,
      $institution,
      $settingHandler,
      $priceList,
      $submittedClassIds,
      $academicSessionId,
      $term,
      $sendToGuardiansWhatsapp
    );
  }
}
