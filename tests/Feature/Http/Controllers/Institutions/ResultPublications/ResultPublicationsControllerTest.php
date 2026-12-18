<?php

use App\Enums\InstitutionSettingType;
use App\Enums\PriceLists\PaymentStructure;
use App\Enums\PriceLists\PriceType;
use App\Enums\TermType;
use App\Models\AcademicSession;
use App\Models\Classification;
use App\Models\Institution;
use App\Models\InstitutionSetting;
use App\Models\ResultPublication;
use App\Models\TermResult;
use App\Support\SettingsHandler;
use App\Models\Partner;

use function Pest\Laravel\postJson;

/**
 * ./vendor/bin/pest --filter ResultPublicationsControllerTest
 */

// Setup shared data
beforeEach(function () {
  // Create an Institution
  SettingsHandler::clear();
  $this->institution = Institution::factory()->create();
  $this->instAdmin = $this->institution->createdBy;
  $this->academicSession = AcademicSession::factory()->create();
  $this->term = TermType::First;
  $this->academicSessionInstitutionSetting = InstitutionSetting::factory()
    ->academicSession($this->institution, $this->academicSession)
    ->create();
  $this->termInstitutionSetting = InstitutionSetting::factory()
    ->term($this->institution, $this->term->value)
    ->create();

  // Create Classifications for the Institution
  $this->classes = Classification::factory(3)
    ->for($this->institution)
    ->create();

  // Create an Institution Group
  $this->institutionGroup = $this->institution->institutionGroup;

  $this->priceList = $this->institutionGroup
    ->priceLists()
    ->where('type', PriceType::ResultChecking)
    ->first();
  $this->priceList->update(['amount' => 100]);

  $this->institutionGroup
    ->fill(['credit_wallet' => $this->priceList->amount * 10])
    ->save();

  // Authenticate a User
  $this->actingAs($this->instAdmin);
});

// Test index method
it(
  'returns classifications for the institution in the index view',
  function () {
    $this->priceList
      ->fill([
        'payment_structure' => PaymentStructure::PerTerm->value,
        'amount' => 5000
      ])
      ->save();
    $this->institutionGroup->update(['credit_wallet' => 2000]);
    TermResult::factory(3)
      ->withInstitution($this->institution)
      ->create([
        'classification_id' => $this->classes->first()->id,
        'academic_session_id' => $this->academicSession->id,
        'term' => $this->term->value,
        'result_publication_id' => null
      ]);

    $response = $this->get(
      route('institutions.result-publications.create', $this->institution)
    );

    $response->assertInertia(
      fn($page) => $page
        ->component(
          'institutions/result-publications/create-result-publication'
        )
        ->where('publicationBilling.amount_to_pay', 5000)
        ->where('publicationBilling.wallet_balance', 2000)
        ->where('publicationBilling.amount_needed', 3000)
        ->where('publicationBilling.has_insufficient_balance', true)
    );
  }
);

it('publishes results when valid data is provided', function () {
  $termResults = TermResult::factory(3)
    ->for($this->academicSession)
    ->withInstitution($this->institution)
    ->create([
      'classification_id' => $this->classes->first()->id,
      'term' => TermType::First->value
    ]);

  $payload = [
    'classifications' => [$this->classes->first()->id]
  ];

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  $this->assertDatabaseHas('result_publications', [
    'institution_id' => $this->institution->id,
    'num_of_results' => $termResults->count()
  ]);

  $resultPublication = ResultPublication::query()
    ->latest()
    ->first();
  foreach ($termResults as $result) {
    $this->assertDatabaseHas('term_results', [
      'id' => $result->id,
      'result_publication_id' => $resultPublication->id
    ]);
  }
});

it('publishes results for the selected academic session and term', function () {
  $selectedAcademicSession = AcademicSession::factory()->create();
  $selectedTerm = TermType::Second;
  $classificationId = $this->classes->first()->id;

  $currentTermResults = TermResult::factory(2)
    ->for($this->academicSession)
    ->withInstitution($this->institution)
    ->create([
      'classification_id' => $classificationId,
      'term' => $this->term->value
    ]);

  $selectedTermResults = TermResult::factory(3)
    ->for($selectedAcademicSession)
    ->withInstitution($this->institution)
    ->create([
      'classification_id' => $classificationId,
      'term' => $selectedTerm->value
    ]);

  postJson(
    route('institutions.result-publications.store', $this->institution),
    [
      'classifications' => [$classificationId],
      'academic_session_id' => $selectedAcademicSession->id,
      'term' => $selectedTerm->value
    ]
  )->assertOk();

  $this->assertDatabaseHas('result_publications', [
    'institution_id' => $this->institution->id,
    'academic_session_id' => $selectedAcademicSession->id,
    'term' => $selectedTerm->value,
    'num_of_results' => $selectedTermResults->count()
  ]);

  foreach ($selectedTermResults as $result) {
    expect($result->fresh()->result_publication_id)->not->toBeNull();
  }

  foreach ($currentTermResults as $result) {
    expect($result->fresh()->result_publication_id)->toBeNull();
  }
});

it('shows billing for the selected academic session and term', function () {
  $this->priceList
    ->fill([
      'payment_structure' => PaymentStructure::PerTerm->value,
      'amount' => 5000
    ])
    ->save();

  $selectedAcademicSession = AcademicSession::factory()->create();
  $selectedTerm = TermType::Second;

  TermResult::factory(3)
    ->for($this->academicSession)
    ->withInstitution($this->institution)
    ->create([
      'classification_id' => $this->classes->first()->id,
      'term' => $this->term->value
    ]);

  TermResult::factory(4)
    ->for($selectedAcademicSession)
    ->withInstitution($this->institution)
    ->create([
      'classification_id' => $this->classes->first()->id,
      'term' => $selectedTerm->value
    ]);

  $response = $this->get(
    route('institutions.result-publications.create', [
      $this->institution,
      'academic_session_id' => $selectedAcademicSession->id,
      'term' => $selectedTerm->value
    ])
  );

  $response->assertInertia(
    fn($page) => $page
      ->component('institutions/result-publications/create-result-publication')
      ->where('academic_session_id', $selectedAcademicSession->id)
      ->where('term', $selectedTerm->value)
      ->where('publicationBilling.results_to_publish_count', 4)
  );
});

// Test store method failure case: no unpublished results
it(
  'fails to publish results when no unpublished results are found',
  function () {
    $payload = [
      'classifications' => [$this->classes->first()->id]
    ];

    postJson(
      route('institutions.result-publications.store', $this->institution),
      $payload
    )->assertStatus(401);
    expect(ResultPublication::all())->toBeEmpty();
  }
);

// Test store method failure case: insufficient credit
it(
  'fails to publish results when there is insufficient credit balance',
  function () {
    // Reduce credit wallet to simulate insufficient balance
    $this->institutionGroup->update(['credit_wallet' => 0, 'loan_limit' => 0]);
    $this->priceList
      ->fill([
        'payment_structure' => PaymentStructure::PerTerm->value,
        'amount' => 5000
      ])
      ->save();

    $termResults = TermResult::factory(3)
      ->withInstitution($this->institution)
      ->create([
        'classification_id' => $this->classes->first()->id,
        'academic_session_id' => $this->academicSession->id,
        'term' => TermType::First->value,
        'result_publication_id' => null
      ]);

    $payload = [
      'classifications' => [$termResults->first()->classification_id]
    ];

    postJson(
      route('institutions.result-publications.store', $this->institution),
      $payload
    )
      ->assertStatus(401)
      ->assertJsonPath('insufficient_balance', true)
      ->assertJsonPath('billing.amount_to_pay', 5000)
      ->assertJsonPath('billing.wallet_balance', 0)
      ->assertJsonPath('billing.amount_needed', 5000);

    $this->assertDatabaseMissing('result_publications', [
      'institution_id' => $this->institution->id
    ]);
  }
);

// Test store method failure case: insufficient credit
it('tests for payment Structure: PerTerm', function () {
  $paymentStructure = PaymentStructure::PerTerm;
  $amount = 100000;
  $this->institutionGroup->fill(['credit_wallet' => $amount])->save();
  $this->priceList
    ->fill(['payment_structure' => $paymentStructure->value, 'amount' => 5000])
    ->save();

  $termResults = TermResult::factory(3)
    ->withInstitution($this->institution)
    ->create([
      'classification_id' => $this->classes->first()->id,
      'academic_session_id' => $this->academicSession->id,
      'term' => $this->term->value
    ]);

  $payload = [
    'classifications' => [$termResults->first()->classification_id]
  ];

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  //   assertTrue($this->institutionGroup->fresh()->credit_wallet === $amount - $this->priceList->amount);
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $amount - $this->priceList->amount
  );

  SettingsHandler::clear();
  $newTerm = TermType::Second;
  $this->termInstitutionSetting
    ->fill([
      'key' => InstitutionSettingType::CurrentTerm->value,
      'value' => $newTerm->value
    ])
    ->save();
  // Calling a different term
  $termResults = TermResult::factory(4)
    ->withInstitution($this->institution)
    ->create([
      'classification_id' => $this->classes->first()->id,
      'academic_session_id' => $this->academicSession->id,
      'term' => $newTerm->value
    ]);

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $amount - 2 * $this->priceList->amount
  );
});

// Test store method failure case: insufficient credit
it('tests for payment Structure: PerStudentPerTerm', function () {
  $termResultProp = [
    'classification_id' => $this->classes->first()->id,
    'academic_session_id' => $this->academicSession->id,
    'term' => $this->term->value
  ];
  $paymentStructure = PaymentStructure::PerStudentPerTerm;
  $amount = 100000;
  $this->institutionGroup->fill(['credit_wallet' => $amount])->save();
  $this->priceList
    ->fill(['payment_structure' => $paymentStructure->value, 'amount' => 5000])
    ->save();

  $termResults = TermResult::factory(3)
    ->withInstitution($this->institution)
    ->create($termResultProp);
  $payload = ['classifications' => [$this->classes->first()->id]];

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  $numOfStudents = $this->institution->students()->count();
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $amount - $numOfStudents * $this->priceList->amount
  );

  $termResults = TermResult::factory(2)
    ->withInstitution($this->institution)
    ->create($termResultProp);

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  $numOfStudents = $numOfStudents + $termResults->count();
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $amount - $numOfStudents * $this->priceList->amount
  );

  // Calling a different term
  SettingsHandler::clear();
  $newTerm = TermType::Second;
  $this->termInstitutionSetting
    ->fill([
      'key' => InstitutionSettingType::CurrentTerm->value,
      'value' => $newTerm->value
    ])
    ->save();
  $termResults = TermResult::factory(4)
    ->withInstitution($this->institution)
    ->create([...$termResultProp, 'term' => $newTerm->value]);

  $newBalance = $this->institutionGroup->fresh()->credit_wallet;
  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  $numOfStudents = $this->institution->students()->count();
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $newBalance - $numOfStudents * $this->priceList->amount
  );
});

it(
  'charges only newly added students for later per-student-per-term publication',
  function () {
    $unitAmount = 5000;
    $openingBalance = 100000;
    $termResultProp = [
      'classification_id' => $this->classes->first()->id,
      'academic_session_id' => $this->academicSession->id,
      'term' => $this->term->value
    ];
    $payload = ['classifications' => [$this->classes->first()->id]];

    $this->institutionGroup->fill(['credit_wallet' => $openingBalance])->save();
    $this->priceList
      ->fill([
        'payment_structure' => PaymentStructure::PerStudentPerTerm->value,
        'amount' => $unitAmount
      ])
      ->save();

    $initialResults = TermResult::factory(3)
      ->withInstitution($this->institution)
      ->create($termResultProp);

    postJson(
      route('institutions.result-publications.store', $this->institution),
      $payload
    )->assertOk();

    $publication = ResultPublication::query()
      ->where('institution_id', $this->institution->id)
      ->where('academic_session_id', $this->academicSession->id)
      ->where('term', $this->term->value)
      ->firstOrFail();
    expect($publication)
      ->num_of_students->toBe($initialResults->count())
      ->num_of_results->toBe($initialResults->count());
    expect($this->institutionGroup->fresh())->credit_wallet->toBe(
      (float) ($openingBalance - $initialResults->count() * $unitAmount)
    );

    $newResults = TermResult::factory(2)
      ->withInstitution($this->institution)
      ->create($termResultProp);

    postJson(
      route('institutions.result-publications.store', $this->institution),
      $payload
    )->assertOk();

    $publication->refresh();
    expect($publication)
      ->num_of_students->toBe($initialResults->count() + $newResults->count())
      ->num_of_results->toBe($initialResults->count() + $newResults->count());
    expect($this->institutionGroup->fresh())->credit_wallet->toBe(
      (float) ($openingBalance -
        ($initialResults->count() + $newResults->count()) * $unitAmount)
    );
  }
);

it(
  'charges the institution group for combined student growth across institutions',
  function () {
    $unitAmount = 5000;
    $openingBalance = 100000;
    $termResultProp = [
      'academic_session_id' => $this->academicSession->id,
      'term' => $this->term->value
    ];
    $institutionB = Institution::factory()->create([
      'institution_group_id' => $this->institutionGroup->id
    ]);
    $classB = Classification::factory()
      ->for($institutionB)
      ->create();
    InstitutionSetting::factory()
      ->academicSession($institutionB, $this->academicSession)
      ->create();
    InstitutionSetting::factory()
      ->term($institutionB, $this->term->value)
      ->create();

    $this->institutionGroup->update(['credit_wallet' => $openingBalance]);
    $this->priceList->update([
      'payment_structure' => PaymentStructure::PerStudentPerTerm->value,
      'amount' => $unitAmount
    ]);

    $resultsA = TermResult::factory(2)
      ->withInstitution($this->institution)
      ->create([
        ...$termResultProp,
        'classification_id' => $this->classes->first()->id
      ]);
    $resultsB = TermResult::factory(1)
      ->withInstitution($institutionB)
      ->create([...$termResultProp, 'classification_id' => $classB->id]);
    $preview = $this->get(
      route('institutions.result-publications.create', [
        $this->institution,
        'academic_session_id' => $this->academicSession->id,
        'term' => $this->term->value
      ])
    );
    $preview->assertInertia(
      fn($page) => $page
        ->where('publicationBilling.num_of_students', 3)
        ->where('publicationBilling.amount_to_pay', 3 * $unitAmount)
        ->where(
          'publicationBilling.results_to_publish_count',
          $resultsA->count()
        )
    );

    postJson(
      route('institutions.result-publications.store', $this->institution),
      [
        'classifications' => [$this->classes->first()->id],
        ...$termResultProp
      ]
    )->assertOk();

    $publication = ResultPublication::query()
      ->where('institution_group_id', $this->institutionGroup->id)
      ->where('academic_session_id', $this->academicSession->id)
      ->where('term', $this->term->value)
      ->firstOrFail();

    expect($publication)
      ->num_of_students->toBe(3)
      ->num_of_results->toBe($resultsA->count());
    expect($this->institutionGroup->fresh())->credit_wallet->toBe(
      (float) ($openingBalance - 3 * $unitAmount)
    );

    $this->actingAs($institutionB->createdBy);
    postJson(route('institutions.result-publications.store', $institutionB), [
      'classifications' => [$classB->id],
      ...$termResultProp
    ])->assertOk();

    $publication->refresh();
    expect($publication)
      ->num_of_students->toBe(3)
      ->num_of_results->toBe($resultsA->count() + $resultsB->count());
    expect($this->institutionGroup->fresh())->credit_wallet->toBe(
      (float) ($openingBalance - 3 * $unitAmount)
    );

    $newResultB = TermResult::factory(1)
      ->withInstitution($institutionB)
      ->create([...$termResultProp, 'classification_id' => $classB->id]);

    postJson(route('institutions.result-publications.store', $institutionB), [
      'classifications' => [$classB->id],
      ...$termResultProp
    ])->assertOk();

    $publication->refresh();
    expect($publication)
      ->num_of_students->toBe(4)
      ->num_of_results->toBe(
        $resultsA->count() + $resultsB->count() + $newResultB->count()
      );
    expect($this->institutionGroup->fresh())->credit_wallet->toBe(
      (float) ($openingBalance - 4 * $unitAmount)
    );

    $transactions = $publication->transactions;
    expect($transactions)->toHaveCount(2);
    expect($transactions->sum('amount'))->toBe((float) (4 * $unitAmount));
  }
);

it(
  'tracks group-wide student growth across institutions and terms per session',
  function () {
    $unitAmount = 4000;
    $openingBalance = 100000;
    $institutionB = Institution::factory()->create([
      'institution_group_id' => $this->institutionGroup->id
    ]);
    $classB = Classification::factory()
      ->for($institutionB)
      ->create();
    InstitutionSetting::factory()
      ->academicSession($institutionB, $this->academicSession)
      ->create();
    InstitutionSetting::factory()
      ->term($institutionB, $this->term->value)
      ->create();
    $this->institutionGroup->update(['credit_wallet' => $openingBalance]);
    $this->priceList->update([
      'payment_structure' => PaymentStructure::PerStudentPerSession->value,
      'amount' => $unitAmount
    ]);

    $resultsA = TermResult::factory(2)
      ->withInstitution($this->institution)
      ->create([
        'classification_id' => $this->classes->first()->id,
        'academic_session_id' => $this->academicSession->id,
        'term' => $this->term->value
      ]);
    $resultsB = TermResult::factory(1)
      ->withInstitution($institutionB)
      ->create([
        'classification_id' => $classB->id,
        'academic_session_id' => $this->academicSession->id,
        'term' => $this->term->value
      ]);
    $payloadA = [
      'classifications' => [$this->classes->first()->id],
      'academic_session_id' => $this->academicSession->id,
      'term' => $this->term->value
    ];

    postJson(
      route('institutions.result-publications.store', $this->institution),
      $payloadA
    )->assertOk();
    $publication = ResultPublication::query()
      ->where('institution_group_id', $this->institutionGroup->id)
      ->where('academic_session_id', $this->academicSession->id)
      ->firstOrFail();

    expect($publication)
      ->num_of_students->toBe(3)
      ->num_of_results->toBe($resultsA->count());
    expect($this->institutionGroup->fresh())->credit_wallet->toBe(
      (float) ($openingBalance - 3 * $unitAmount)
    );

    $this->actingAs($institutionB->createdBy);
    $secondTermResult = TermResult::factory()->create([
      'institution_id' => $institutionB->id,
      'student_id' => $resultsB->first()->student_id,
      'classification_id' => $classB->id,
      'academic_session_id' => $this->academicSession->id,
      'term' => TermType::Second->value
    ]);
    postJson(route('institutions.result-publications.store', $institutionB), [
      'classifications' => [$classB->id],
      'academic_session_id' => $this->academicSession->id,
      'term' => TermType::Second->value
    ])->assertOk();

    $publication->refresh();
    expect($publication)
      ->num_of_students->toBe(3)
      ->num_of_results->toBe($resultsA->count() + $resultsB->count() + 1);
    expect($this->institutionGroup->fresh())->credit_wallet->toBe(
      (float) ($openingBalance - 3 * $unitAmount)
    );

    $newStudentResult = TermResult::factory(1)
      ->withInstitution($institutionB)
      ->create([
        'classification_id' => $classB->id,
        'academic_session_id' => $this->academicSession->id,
        'term' => TermType::Second->value
      ]);
    postJson(route('institutions.result-publications.store', $institutionB), [
      'classifications' => [$classB->id],
      'academic_session_id' => $this->academicSession->id,
      'term' => TermType::Second->value
    ])->assertOk();

    $publication->refresh();
    expect($publication)
      ->num_of_students->toBe(4)
      ->num_of_results->toBe(
        $resultsA->count() + $resultsB->count() + 1 + $newStudentResult->count()
      );
    expect($this->institutionGroup->fresh())->credit_wallet->toBe(
      (float) ($openingBalance - 4 * $unitAmount)
    );
    expect($publication->transactions)->toHaveCount(2);
    expect($publication->transactions->sum('amount'))->toBe(
      (float) (4 * $unitAmount)
    );
  }
);

it('tests for payment Structure: PerSession', function () {
  $paymentStructure = PaymentStructure::PerSession;
  $termResultProp = [
    'classification_id' => $this->classes->first()->id,
    'academic_session_id' => $this->academicSession->id,
    'term' => $this->term->value
  ];
  $amount = 100000;
  $this->institutionGroup->fill(['credit_wallet' => $amount])->save();
  $this->priceList
    ->fill(['payment_structure' => $paymentStructure->value, 'amount' => 5000])
    ->save();

  $termResults1 = TermResult::factory(3)
    ->withInstitution($this->institution)
    ->create($termResultProp);

  $payload = ['classifications' => [$termResultProp['classification_id']]];

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  // Different term
  SettingsHandler::clear();
  $newTerm = TermType::Second;
  $this->termInstitutionSetting
    ->fill([
      'key' => InstitutionSettingType::CurrentTerm->value,
      'value' => $newTerm->value
    ])
    ->save();
  foreach ($termResults1 as $key => $tr) {
    TermResult::factory()
      ->withInstitution($this->institution)
      ->create([
        ...$termResultProp,
        'term' => $newTerm->value,
        'student_id' => $tr->student_id
      ]);
  }
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $amount - $this->priceList->amount
  );

  // Calling a different Session
  SettingsHandler::clear();
  $newSession = AcademicSession::factory()->create();
  $this->academicSessionInstitutionSetting
    ->fill(['value' => $newSession->id])
    ->save();
  $this->termInstitutionSetting
    ->fill(['value' => $termResultProp['term']])
    ->save();
  $termResults = TermResult::factory(4)
    ->withInstitution($this->institution)
    ->create([...$termResultProp, 'academic_session_id' => $newSession->id]);
  // dd([
  //   $termResults->toArray(),
  //   'props' => $termResultProp,
  //   'settings' => InstitutionSetting::all()->toArray()
  // ]);
  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $amount - 2 * $this->priceList->amount
  );
});

// Test store method failure case: insufficient credit
it('tests for payment Structure: PerStudentPerSession', function () {
  $termResultProp = [
    'classification_id' => $this->classes->first()->id,
    'academic_session_id' => $this->academicSession->id,
    'term' => $this->term->value
  ];
  $paymentStructure = PaymentStructure::PerStudentPerSession;
  $amount = 1000000;
  $this->institutionGroup->fill(['credit_wallet' => $amount])->save();
  $this->priceList
    ->fill(['payment_structure' => $paymentStructure->value, 'amount' => 5000])
    ->save();

  $termResults1 = TermResult::factory(3)
    ->withInstitution($this->institution)
    ->create($termResultProp);
  $payload = ['classifications' => [$this->classes->first()->id]];

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  $numOfStudents = $this->institution->students()->count();
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $amount - $numOfStudents * $this->priceList->amount
  );

  SettingsHandler::clear();
  $newTerm = TermType::Second;
  $this->termInstitutionSetting
    ->fill([
      'key' => InstitutionSettingType::CurrentTerm->value,
      'value' => $newTerm->value
    ])
    ->save();

  foreach ($termResults1 as $key => $tr) {
    TermResult::factory()
      ->withInstitution($this->institution)
      ->create([
        ...$termResultProp,
        'term' => $newTerm->value,
        'student_id' => $tr->student_id
      ]);
  }
  $termResults = TermResult::factory(2)
    ->withInstitution($this->institution)
    ->create([...$termResultProp, 'term' => $newTerm->value]);

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  $numOfStudents = $numOfStudents + $termResults->count();
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $amount - $numOfStudents * $this->priceList->amount
  );

  // Calling a different session
  SettingsHandler::clear();
  $newSession = AcademicSession::factory()->create();
  $this->academicSessionInstitutionSetting
    ->fill(['value' => $newSession->id])
    ->save();
  $this->termInstitutionSetting
    ->fill(['value' => $termResultProp['term']])
    ->save();

  foreach ($termResults1 as $key => $tr) {
    TermResult::factory()
      ->withInstitution($this->institution)
      ->create([
        ...$termResultProp,
        'academic_session_id' => $newSession->id,
        'student_id' => $tr->student_id
      ]);
  }

  $newBalance = $this->institutionGroup->fresh()->credit_wallet;
  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )
    // ->dump();
    ->assertOk();
  $numOfStudents = $this->institution->students()->count();
  expect($this->institutionGroup->fresh())->credit_wallet->toBe(
    $newBalance - $numOfStudents * $this->priceList->amount
  );
});

it('publishes result with loan', function () {
  $termResultProp = [
    'classification_id' => $this->classes->first()->id,
    'academic_session_id' => $this->academicSession->id
  ];
  $paymentStructure = PaymentStructure::PerSession;
  $amount = 5000;
  $this->institutionGroup
    ->fill([
      'credit_wallet' => 0,
      'debt_wallet' => 0,
      'loan_limit' => $amount - 100
    ])
    ->save();
  $this->priceList
    ->fill([
      'payment_structure' => $paymentStructure->value,
      'amount' => $amount
    ])
    ->save();

  $termResults = TermResult::factory(3)
    ->withInstitution($this->institution)
    ->create($termResultProp);
  $payload = ['classifications' => [$termResultProp['classification_id']]];

  // Won't publish is loan limit not enough
  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertStatus(401);

  $this->institutionGroup->fill(['loan_limit' => $amount])->save();

  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  expect($this->institutionGroup->fresh())->credit_wallet->toBe(0.0);
  expect($this->institutionGroup->fresh())->debt_wallet->toBe(
    $this->priceList->amount
  );
});

it('credits partners after successful result publication', function () {
  $this->priceList
    ->fill(['payment_structure' => PaymentStructure::PerTerm])
    ->save();
  // 1) Arrange: give the institution group a single partner, with a known commission rate
  $referringPartner = Partner::factory()
    ->withReferral($this->institutionGroup)
    ->create();
  $partner = $referringPartner->referrals()->first();

  // 2) Create some TermResult records to publish
  $termResults = TermResult::factory(5)
    ->withInstitution($this->institution)
    ->for($this->academicSession, 'academicSession')
    ->create([
      'classification_id' => $this->classes->first()->id,
      'term' => $this->term->value
    ]);

  $payload = [
    'classifications' => [$this->classes->first()->id]
  ];

  // 3) Act: hit the store endpoint
  postJson(
    route('institutions.result-publications.store', $this->institution),
    $payload
  )->assertOk();

  // 4) Find the newly created publication and its related transaction
  $publication = ResultPublication::latest()->first();
  $transaction = $publication->transactions()->firstOrFail();

  // 5) Calculate what the partner *should* have received
  $totalAmountPaid = $this->priceList->amount;
  $partnerCommissionRate = $partner->commission / 100;
  $expectedCommission = $totalAmountPaid * $partnerCommissionRate;

  // 6) Assert: there is a commission record tying that partner to this transaction
  $this->assertDatabaseHas('commissions', [
    'partner_id' => $referringPartner->id,
    'commissionable_id' => $transaction->id,
    'commissionable_type' => $transaction->getMorphClass(),
    'amount' => $totalAmountPaid * ($partner->referral_commission / 100)
  ]);
  $this->assertDatabaseHas('commissions', [
    'partner_id' => $partner->id,
    'commissionable_id' => $transaction->id,
    'commissionable_type' => $transaction->getMorphClass(),
    'amount' => $expectedCommission
  ]);
});

it(
  'credits fixed price-list partner commission and referral commission from the fixed amount',
  function () {
    $this->priceList
      ->fill([
        'payment_structure' => PaymentStructure::PerStudentPerTerm,
        'amount' => 400,
        'partner_commission' => 100
      ])
      ->save();
    $this->institutionGroup->fill(['credit_wallet' => 2000])->save();
    $referringPartner = Partner::factory()
      ->withReferral($this->institutionGroup)
      ->create();
    $partner = $referringPartner->referrals()->first();

    TermResult::factory(5)
      ->withInstitution($this->institution)
      ->for($this->academicSession, 'academicSession')
      ->create([
        'classification_id' => $this->classes->first()->id,
        'term' => $this->term->value
      ]);

    postJson(
      route('institutions.result-publications.store', $this->institution),
      ['classifications' => [$this->classes->first()->id]]
    )->assertOk();

    $publication = ResultPublication::latest()->first();
    $transaction = $publication->transactions()->firstOrFail();
    $expectedPartnerCommission = ($transaction->amount / 400) * 100;
    $expectedReferralCommission =
      $expectedPartnerCommission * ($partner->referral_commission / 100);

    expect($expectedPartnerCommission)->toBe(500.0);
    expect($expectedReferralCommission)->toBe(50.0);

    $this->assertDatabaseHas('commissions', [
      'partner_id' => $partner->id,
      'commissionable_id' => $transaction->id,
      'commissionable_type' => $transaction->getMorphClass(),
      'amount' => $expectedPartnerCommission
    ]);
    $this->assertDatabaseHas('commissions', [
      'partner_id' => $referringPartner->id,
      'commissionable_id' => $transaction->id,
      'commissionable_type' => $transaction->getMorphClass(),
      'amount' => $expectedReferralCommission
    ]);
  }
);
