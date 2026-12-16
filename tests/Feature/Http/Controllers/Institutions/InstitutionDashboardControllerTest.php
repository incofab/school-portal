<?php

use App\Enums\Payments\PaymentPurpose;
use App\Enums\Payments\PaymentStatus;
use App\Enums\InstitutionUserType;
use App\Enums\InstitutionSettingType;
use App\Enums\TermType;
use App\Models\AcademicSession;
use App\Models\BankAccount;
use App\Models\Fee;
use App\Models\Institution;
use App\Models\ManualPayment;
use App\Models\InstitutionSetting;
use App\Models\User;
use App\Support\SettingsHandler;
use Inertia\Testing\AssertableInertia;

use function Pest\Laravel\actingAs;

beforeEach(function () {
  $this->institution = Institution::factory()->create();
  $this->institutionGroup = $this->institution->institutionGroup;
  $this->admin = $this->institution->createdBy;
  $this->accountant = User::factory()
    ->accountant($this->institution)
    ->create();
  $this->student = User::factory()
    ->student($this->institution)
    ->create();
  $this->fee = Fee::factory()
    ->institution($this->institution)
    ->create();
});

function makeDashboardManualPayment(
  $test,
  array $attributes = []
): ManualPayment {
  return ManualPayment::factory()
    ->institution($test->institution)
    ->payable($test->student)
    ->paymentable($test->fee)
    ->create([
      'user_id' => $test->student->id,
      'amount' => $test->fee->amount,
      'purpose' => PaymentPurpose::Fee->value,
      ...$attributes
    ]);
}

it('shows dashboard attention summary for institution admins', function () {
  makeDashboardManualPayment($this);
  makeDashboardManualPayment($this, [
    'status' => PaymentStatus::Confirmed->value
  ]);

  actingAs($this->admin)
    ->get(route('institutions.dashboard', $this->institution))
    ->assertInertia(function (AssertableInertia $page) {
      $page
        ->component('institutions/dashboard')
        ->where('attentionSummary.pendingManualPaymentsCount', 1)
        ->where('attentionSummary.unreadChatCount', 0)
        ->where('attentionSummary.hasBankAccounts', false)
        ->where('attentionSummary.canManageBankAccounts', true);
    });
});

it(
  'blocks manager accounts from accessing institution pages directly',
  function () {
    $manager = User::factory()
      ->adminManager()
      ->create();
    $manager->institutionUsers()->create([
      'institution_id' => $this->institution->id,
      'type' => InstitutionUserType::Admin
    ]);

    actingAs($manager)
      ->getJson(route('institutions.dashboard', $this->institution))
      ->assertForbidden();
  }
);

it('shows dashboard attention summary for accountants', function () {
  BankAccount::factory()
    ->accountable($this->institutionGroup)
    ->create();
  makeDashboardManualPayment($this);

  actingAs($this->accountant)
    ->get(route('institutions.dashboard', $this->institution))
    ->assertInertia(function (AssertableInertia $page) {
      $page
        ->component('institutions/dashboard')
        ->where('attentionSummary.pendingManualPaymentsCount', 1)
        ->where('attentionSummary.unreadChatCount', 0)
        ->where('attentionSummary.hasBankAccounts', true)
        ->where('attentionSummary.canManageBankAccounts', false);
    });
});

it('does not expose dashboard attention summary to students', function () {
  makeDashboardManualPayment($this);

  actingAs($this->student)
    ->get(route('institutions.dashboard', $this->institution))
    ->assertInertia(function (AssertableInertia $page) {
      $page
        ->component('institutions/dashboard')
        ->where('attentionSummary', null);
    });
});

it(
  'warns when institution academic context differs from the platform calendar',
  function () {
    $platformSession = AcademicSession::factory()->create([
      'title' => '2026/2027',
      'current_term' => TermType::Second
    ]);
    $institutionSession = AcademicSession::factory()->create([
      'title' => '2025/2026'
    ]);
    InstitutionSetting::query()->updateOrCreate(
      [
        'institution_id' => $this->institution->id,
        'key' => InstitutionSettingType::CurrentAcademicSession->value
      ],
      ['value' => $institutionSession->id]
    );
    InstitutionSetting::query()->updateOrCreate(
      [
        'institution_id' => $this->institution->id,
        'key' => InstitutionSettingType::CurrentTerm->value
      ],
      ['value' => TermType::First->value]
    );
    SettingsHandler::clear();

    actingAs($this->admin)
      ->get(route('institutions.dashboard', $this->institution))
      ->assertInertia(function (AssertableInertia $page) use (
        $platformSession,
        $institutionSession
      ) {
        $page
          ->component('institutions/dashboard')
          ->where(
            'academicContextWarning.platformSession',
            $platformSession->title
          )
          ->where(
            'academicContextWarning.platformTerm',
            TermType::Second->value
          )
          ->where(
            'academicContextWarning.institutionSession',
            $institutionSession->title
          )
          ->where(
            'academicContextWarning.institutionTerm',
            TermType::First->value
          )
          ->where('academicContextWarning.sessionMismatch', true)
          ->where('academicContextWarning.termMismatch', true);
      });
  }
);

it(
  'does not warn when institution academic context matches the platform calendar',
  function () {
    $platformSession = AcademicSession::factory()->create([
      'current_term' => TermType::Third
    ]);
    InstitutionSetting::query()->updateOrCreate(
      [
        'institution_id' => $this->institution->id,
        'key' => InstitutionSettingType::CurrentAcademicSession->value
      ],
      ['value' => $platformSession->id]
    );
    InstitutionSetting::query()->updateOrCreate(
      [
        'institution_id' => $this->institution->id,
        'key' => InstitutionSettingType::CurrentTerm->value
      ],
      ['value' => TermType::Third->value]
    );
    SettingsHandler::clear();

    actingAs($this->admin)
      ->get(route('institutions.dashboard', $this->institution))
      ->assertInertia(
        fn(AssertableInertia $page) => $page
          ->component('institutions/dashboard')
          ->where('academicContextWarning.sessionMismatch', false)
          ->where('academicContextWarning.termMismatch', false)
      );
  }
);
