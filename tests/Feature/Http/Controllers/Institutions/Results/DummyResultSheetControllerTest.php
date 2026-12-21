<?php

use App\Enums\InstitutionSettingType;
use App\Enums\ResultSettingType;
use App\Enums\ResultTemplateType;
use App\Models\Course;
use App\Models\Institution;
use App\Models\InstitutionSetting;
use Inertia\Testing\AssertableInertia as Assert;

use function Pest\Laravel\actingAs;

it('renders the dummy result sheet template supplied by the URL', function () {
  $institution = Institution::factory()->create();
  InstitutionSetting::query()
    ->where('institution_id', $institution->id)
    ->where('key', InstitutionSettingType::Result->value)
    ->delete();
  InstitutionSetting::factory()->create([
    'institution_id' => $institution->id,
    'key' => InstitutionSettingType::Result->value,
    'value' => json_encode([
      ResultSettingType::Template->value => ResultTemplateType::Template1->value
    ]),
    'type' => 'array'
  ]);
  Course::factory()
    ->count(16)
    ->withInstitution($institution)
    ->create();

  actingAs($institution->createdBy)
    ->get(
      route('institutions.result-sheets.dummy', [
        'institution' => $institution,
        'template' => ResultTemplateType::Template6->value
      ])
    )
    ->assertOk()
    ->assertInertia(
      fn(Assert $page) => $page
        ->component('institutions/result-sheets/template-6')
        ->has('courseResults', 14)
        ->has('courseResultInfoData', 14)
        ->has('subjectCumulativeAverages', 14)
        ->where('termResult.average', fn($average) => is_numeric($average))
    );
});

it(
  'tops up dummy result sheet subjects when institution subjects are fewer than ten',
  function () {
    $institution = Institution::factory()->create();

    actingAs($institution->createdBy)
      ->get(
        route('institutions.result-sheets.dummy', [
          'institution' => $institution,
          'template' => ResultTemplateType::Template1->value
        ])
      )
      ->assertOk()
      ->assertInertia(
        fn(Assert $page) => $page
          ->component('institutions/result-sheets/template-1')
          ->has('courseResults', 10)
          ->has('assessments', 2)
      );
  }
);

it(
  'renders template 9 dummy result sheets with annual subject totals',
  function () {
    $institution = Institution::factory()->create();
    InstitutionSetting::query()
      ->where('institution_id', $institution->id)
      ->where('key', InstitutionSettingType::Result->value)
      ->delete();
    InstitutionSetting::factory()->create([
      'institution_id' => $institution->id,
      'key' => InstitutionSettingType::Result->value,
      'value' => json_encode([
        ResultSettingType::Template->value =>
          ResultTemplateType::Template9->value
      ]),
      'type' => 'array'
    ]);

    actingAs($institution->createdBy)
      ->get(
        route('institutions.result-sheets.dummy', [
          'institution' => $institution,
          'template' => ResultTemplateType::Template9->value
        ])
      )
      ->assertOk()
      ->assertInertia(
        fn(Assert $page) => $page
          ->component('institutions/result-sheets/template-9')
          ->has('courseResults', 10)
          ->has('subjectTermTotals', 10)
      );
  }
);
