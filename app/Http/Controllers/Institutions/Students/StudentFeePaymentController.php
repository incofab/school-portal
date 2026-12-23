<?php

namespace App\Http\Controllers\Institutions\Students;

use App\Actions\Payments\FeePaymentHandler;
use App\DTO\PaymentReferenceDto;
use App\Enums\Payments\PaymentMerchantType;
use App\Enums\Payments\PaymentPurpose;
use App\Enums\TermType;
use App\Http\Controllers\Controller;
use App\Models\Fee;
use App\Models\FeeCategory;
use App\Models\FeePayment;
use App\Models\Institution;
use App\Models\ManualPayment;
use App\Models\Receipt;
use App\Models\Student;
use App\Rules\ValidateExistsRule;
use App\Support\Payments\Merchants\PaymentMerchant;
use App\Support\Payments\Processors\PaymentProcessor;
use App\Support\SettingsHandler;
use App\Support\UITableFilters\FeePaymentUITableFilters;
use App\Support\UITableFilters\ReceiptUITableFilters;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Enum;

class StudentFeePaymentController extends Controller
{
  public function index(
    Institution $institution,
    Student $student,
    ?Receipt $receipt = null
  ) {
    $receipt?->load('academicSession', 'fee');
    $query = FeePaymentUITableFilters::make(
      [
        ...request()->all(),
        'user' => $student->user_id,
        'receipt' => $receipt?->id
      ],
      FeePayment::query()->select('fee_payments.*')
    )
      ->filterQuery()
      ->getQuery()
      ->with('fee', 'receipt');

    return inertia('institutions/students/payments/list-student-fee-payments', [
      'receipt' => $receipt,
      'feePayments' => paginateFromRequest($query->latest('id')),
      'student' => $student
    ]);
  }

  public function receipts(Institution $institution, Student $student)
  {
    $settingshandler = SettingsHandler::makeFromRoute();
    $query = ReceiptUITableFilters::make(
      request()->all(),
      Receipt::query()
        ->select('receipts.*')
        ->where('receipts.user_id', $student->user_id)
    )
      ->filterQuery()
      ->getQuery()
      ->with([
        'academicSession',
        'fee.feeCategories.feeable' => FeeCategory::feeableConstraint()
      ]);

    return inertia('institutions/students/payments/list-student-receipts', [
      'fees' => Fee::query()->get(),
      'receipts' => paginateFromRequest($query->latest('id')),
      'student' => $student->load('user')
    ]);
  }

  public function printReceipt(Institution $institution, Receipt $receipt)
  {
    $receipt->load(
      'fee',
      'feePayments.payable',
      'feePayments.confirmedBy',
      'academicSession',
      'user'
    );

    return inertia('institutions/students/payments/print-receipt', [
      'receipt' => $receipt,
      'student' => Student::where('user_id', $receipt->user_id)
        ->with('classification')
        ->firstOrFail()
    ]);
  }

  public function feePaymentView(
    Request $request,
    Institution $institution,
    Student $student
  ) {
    $student->load('classification');
    $settingshandler = SettingsHandler::makeFromRoute();
    $filters = Validator::make($request->all(), [
      'academic_session_id' => [
        'nullable',
        'integer',
        'exists:academic_sessions,id'
      ],
      'term' => ['nullable', new Enum(TermType::class)]
    ])->validate();
    $academicSession =
      $filters['academic_session_id'] ??
      $settingshandler->getCurrentAcademicSession();
    $term = $filters['term'] ?? $settingshandler->getCurrentTerm();

    return inertia(
      'institutions/students/payments/record-student-fee-payment',
      [
        'student' => $student,
        'fees' => $student->studentFees($term, $academicSession),
        'bankAccounts' => $institution->institutionGroup->bankAccounts()->get()
      ]
    );
  }

  public function feePaymentStore(
    Request $request,
    Institution $institution,
    Student $student
  ) {
    $feeRule = new ValidateExistsRule(Fee::class);
    $data = $request->validate([
      'academic_session_id' => ['nullable', 'exists:academic_sessions,id'],
      'term' => ['nullable', new Enum(TermType::class)],
      'fee_id' => ['required', $feeRule],
      'amount' => ['nullable', 'numeric'],
      'merchant' => ['nullable', new Enum(PaymentMerchantType::class)]
    ]);

    $fee = $feeRule->getModel();
    $receipt = FeePaymentHandler::getReceipt($fee, $student->user);
    $hasAlreadyPaid = $receipt?->hasPaid() ?? false;
    abort_if($hasAlreadyPaid, 403, 'Fee already paid');

    $amount = $data['amount'] ?? ($receipt?->amount_remaining ?? $fee->amount);
    $user = currentUser();
    $settingshandler = SettingsHandler::makeFromRoute();

    $merchant = $request->merchant ?? PaymentMerchantType::getDefault();
    $reference = ManualPayment::generateReference();
    $redirectUrl =
      $merchant === PaymentMerchantType::Manual->value
        ? route('institutions.manual-payments.show', [$institution, $reference])
        : instRoute('students.receipts.index', $student->id);

    $paymentReferenceDto = new PaymentReferenceDto(
      institution_id: $institution->id,
      merchant: $merchant,
      payable: $student->user,
      paymentable: $fee,
      amount: $amount,
      purpose: PaymentPurpose::Fee,
      user_id: $user->id,
      reference: $reference,
      redirect_url: $redirectUrl,
      meta: [
        ...$data,
        'academic_session_id' =>
          $data['academic_session_id'] ??
          $settingshandler->getCurrentAcademicSession(),
        'term' => $data['term'] ?? $settingshandler->getCurrentTerm()
      ]
    );

    if ($merchant === PaymentMerchantType::Manual->value) {
      [$res] = PaymentMerchant::make($merchant)->init($paymentReferenceDto);
      // info(json_encode($res->toArray()));
      // dd($res);
      abort_unless($res->isSuccessful(), 403, $res->getMessage());

      return $this->ok($res->toArray());
    }

    [$res, $paymentReference] = PaymentMerchant::make($merchant)->init(
      $paymentReferenceDto
    );

    abort_unless($res->isSuccessful(), 403, $res->getMessage());
    if ($merchant === PaymentMerchantType::UserWallet->value) {
      $res = PaymentProcessor::make(
        $paymentReference
      )->processPaymentWithTransaction();

      return $this->apiRes($res, 402);
    }

    return $this->ok($res->toArray());
  }
}
