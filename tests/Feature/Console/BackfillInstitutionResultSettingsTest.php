<?php

use App\Enums\InstitutionSettingType;
use App\Enums\ResultSettingType;
use App\Models\Institution;
use App\Models\InstitutionSetting;
use Database\Seeders\ResultSheetTemplateSeeder;
use Illuminate\Support\Facades\Artisan;

beforeEach(function () {
    $this->seed(ResultSheetTemplateSeeder::class);
});

it('backfills legacy templates and grade position mode without replacing new choices', function () {
    $institution = Institution::factory()->create();
    $setting = InstitutionSetting::factory()->create([
        'institution_id' => $institution->id,
        'key' => InstitutionSettingType::Result->value,
        'type' => 'array',
        'value' => json_encode([
            ResultSettingType::Template->value => 'template-1',
            ResultSettingType::TemplateSecondTerm->value => 'template-2',
            ResultSettingType::PositionDisplayType->value => 'grade',
            ResultSettingType::DisplayGrade->value => false,
        ]),
    ]);

    Artisan::call('institutions:backfill-result-settings');

    $values = json_decode($setting->fresh()->value, true);

    expect($values)->toMatchArray([
        ResultSettingType::TemplateFirstTerm->value => 'template-1',
        ResultSettingType::TemplateSecondTerm->value => 'template-2',
        ResultSettingType::TemplateThirdTerm->value => 'template-1',
        ResultSettingType::TemplateMidTerm->value => 'template-1',
        ResultSettingType::DisplayGrade->value => false,
        ResultSettingType::DisplaySubjectPosition->value => false,
        ResultSettingType::DisplayClassPosition->value => false,
    ]);
    expect($values)
        ->not->toHaveKey(ResultSettingType::Template->value)
        ->not->toHaveKey(ResultSettingType::PositionDisplayType->value);

    Artisan::call('institutions:backfill-result-settings');
    expect(json_decode($setting->fresh()->value, true))->toBe($values);
});

it('translates position, grade, and none modes to the new visibility flags', function () {
    $positionInstitution = Institution::factory()->create();
    $gridInstitution = Institution::factory()->create();
    $noneInstitution = Institution::factory()->create();

    foreach (
        [
            [$positionInstitution, 'position'],
            [$gridInstitution, 'grid'],
            [$noneInstitution, 'none'],
        ] as [$institution, $mode]
    ) {
        InstitutionSetting::factory()->create([
            'institution_id' => $institution->id,
            'key' => InstitutionSettingType::Result->value,
            'type' => 'array',
            'value' => json_encode([
                ResultSettingType::PositionDisplayType->value => $mode,
            ]),
        ]);
    }

    Artisan::call('institutions:backfill-result-settings');

    $positionValues = json_decode(
        InstitutionSetting::query()
            ->where('institution_id', $positionInstitution->id)
            ->where('key', InstitutionSettingType::Result->value)
            ->value('value'),
        true
    );
    $noneValues = json_decode(
        InstitutionSetting::query()
            ->where('institution_id', $noneInstitution->id)
            ->where('key', InstitutionSettingType::Result->value)
            ->value('value'),
        true
    );
    $gridValues = json_decode(
        InstitutionSetting::query()
            ->where('institution_id', $gridInstitution->id)
            ->where('key', InstitutionSettingType::Result->value)
            ->value('value'),
        true
    );

    expect($positionValues)->toMatchArray([
        ResultSettingType::DisplayGrade->value => false,
        ResultSettingType::DisplaySubjectPosition->value => true,
        ResultSettingType::DisplayClassPosition->value => true,
    ]);
    expect($noneValues)->toMatchArray([
        ResultSettingType::DisplayGrade->value => false,
        ResultSettingType::DisplaySubjectPosition->value => false,
        ResultSettingType::DisplayClassPosition->value => false,
    ]);
    expect($gridValues)->toMatchArray([
        ResultSettingType::DisplayGrade->value => true,
        ResultSettingType::DisplaySubjectPosition->value => false,
        ResultSettingType::DisplayClassPosition->value => false,
    ]);
});

it('supports a dry run without changing legacy result settings', function () {
    $institution = Institution::factory()->create();
    $setting = InstitutionSetting::factory()->create([
        'institution_id' => $institution->id,
        'key' => InstitutionSettingType::Result->value,
        'type' => 'array',
        'value' => json_encode([
            ResultSettingType::Template->value => 'template-1',
            ResultSettingType::PositionDisplayType->value => 'position',
        ]),
    ]);
    $legacyTemplate = InstitutionSetting::factory()->create([
        'institution_id' => $institution->id,
        'key' => 'result-template',
        'type' => 'string',
        'value' => 'template-1',
    ]);
    $original = $setting->value;

    Artisan::call('institutions:backfill-result-settings', ['--dry-run' => true]);

    expect($setting->fresh()->value)->toBe($original);
    expect($legacyTemplate->fresh())->not->toBeNull();
});

it('backfills the standalone result-template institution setting', function () {
    $institution = Institution::factory()->create();
    $sessionInstitution = Institution::factory()->create();
    $resultSetting = InstitutionSetting::factory()->create([
        'institution_id' => $institution->id,
        'key' => InstitutionSettingType::Result->value,
        'type' => 'array',
        'value' => json_encode([
            ResultSettingType::TemplateFirstTerm->value => 'template-2',
            ResultSettingType::ExamMode->value => 'both',
        ]),
    ]);
    InstitutionSetting::factory()->create([
        'institution_id' => $institution->id,
        'key' => 'result-template',
        'type' => 'string',
        'value' => 'template-1',
    ]);
    InstitutionSetting::factory()->create([
        'institution_id' => $sessionInstitution->id,
        'key' => 'result-template',
        'type' => 'string',
        'value' => 'template-9',
    ]);

    Artisan::call('institutions:backfill-result-settings');

    expect(json_decode($resultSetting->fresh()->value, true))->toMatchArray([
        ResultSettingType::TemplateFirstTerm->value => 'template-2',
        ResultSettingType::TemplateSecondTerm->value => 'template-1',
        ResultSettingType::TemplateThirdTerm->value => 'template-1',
        ResultSettingType::TemplateMidTerm->value => 'template-1',
        ResultSettingType::ExamMode->value => 'both',
    ]);
    expect(
        InstitutionSetting::query()
            ->where('institution_id', $institution->id)
            ->where('key', 'result-template')
            ->exists()
    )->toBeFalse();

    $sessionResultSetting = InstitutionSetting::query()
        ->where('institution_id', $sessionInstitution->id)
        ->where('key', InstitutionSettingType::Result->value)
        ->firstOrFail();
    expect(json_decode($sessionResultSetting->value, true))->toMatchArray([
        ResultSettingType::TemplateSession->value => 'template-9',
    ]);
});
