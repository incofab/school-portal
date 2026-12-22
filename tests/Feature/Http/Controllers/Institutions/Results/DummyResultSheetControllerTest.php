<?php

use App\Enums\InstitutionSettingType;
use App\Enums\ResultSettingType;
use App\Models\Course;
use App\Models\Institution;
use App\Models\InstitutionSetting;
use App\Models\ResultSheetTemplate;
use Database\Seeders\ResultSheetTemplateSeeder;
use Inertia\Testing\AssertableInertia as Assert;

use function Pest\Laravel\actingAs;

beforeEach(function () {
  $this->seed(ResultSheetTemplateSeeder::class);
});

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
      ResultSettingType::Template->value => 'template-1'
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
        'template' => 'template-6'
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
          'template' => 'template-1'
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

it('seeds template 9 as a session result template', function () {
  expect(
    ResultSheetTemplate::query()
      ->where('slug', 'template-9')
      ->value('result_type')
  )->toBe('session');

  $institution = Institution::factory()->create();

  actingAs($institution->createdBy)
    ->get(
      route('institutions.result-sheets.dummy', [
        'institution' => $institution,
        'template' => 'template-9'
      ])
    )
    ->assertOk()
    ->assertInertia(
      fn(Assert $page) => $page->component(
        'institutions/session-result-sheets/session-result-template-1'
      )
    );
});

it('renders session previews with sample results for every term', function () {
  $institution = Institution::factory()->create();
  Course::factory()
    ->count(10)
    ->withInstitution($institution)
    ->create();

  actingAs($institution->createdBy)
    ->get(
      route('institutions.result-sheets.dummy', [
        'institution' => $institution,
        'template' => 'template-9'
      ])
    )
    ->assertOk()
    ->assertInertia(
      fn(Assert $page) => $page
        ->component(
          'institutions/session-result-sheets/session-result-template-1'
        )
        ->has('sessionResult.student')
        ->has('termResultDetails.first.courseResults', 10)
        ->has('termResultDetails.second.courseResults', 10)
        ->has('termResultDetails.third.courseResults', 10)
    );
});

it('renders mid-term templates with mid-term demo results', function () {
  $template = ResultSheetTemplate::query()
    ->where('slug', 'template-1')
    ->firstOrFail();
  $template->update(['result_type' => 'mid-term']);
  $institution = Institution::factory()->create();

  actingAs($institution->createdBy)
    ->get(
      route('institutions.result-sheets.dummy', [
        'institution' => $institution,
        'template' => $template->slug
      ])
    )
    ->assertOk()
    ->assertInertia(
      fn(Assert $page) => $page
        ->component("institutions/result-sheets/{$template->slug}")
        ->where('termResult.for_mid_term', true)
        ->where('termDetail.for_mid_term', true)
    );
});

it('seeds the result sheet template catalog idempotently', function () {
  $this->seed(ResultSheetTemplateSeeder::class);

  expect(ResultSheetTemplate::query()->count())
    ->toBe(9)
    ->and(
      ResultSheetTemplate::query()
        ->where('slug', 'template-9')
        ->value('result_type')
    )
    ->toBe('session');
});
