<?php

namespace App\Console\Commands\OneTime;

use App\Enums\InstitutionSettingType;
use App\Enums\ResultSettingType;
use App\Enums\ResultSheetType;
use App\Enums\TermType;
use App\Models\InstitutionSetting;
use App\Models\ResultSheetTemplate;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;

class BackfillInstitutionResultSettings extends Command
{
    protected $signature =
        'institutions:backfill-result-settings {--dry-run : Show the changes without saving them}';

    protected $description =
        'Translate legacy institution result settings into the current result settings.';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $scanned = 0;
        $updated = 0;
        $skipped = 0;

        [$templateRowsScanned, $templateRowsUpdated, $templateRowsSkipped] =
            $this->backfillStandaloneTemplates($dryRun);
        $scanned += $templateRowsScanned;
        $updated += $templateRowsUpdated;
        $skipped += $templateRowsSkipped;

        InstitutionSetting::query()
            ->withoutGlobalScopes()
            ->where('key', InstitutionSettingType::Result->value)
            ->orderBy('id')
            ->chunkById(200, function (Collection $settings) use (
                $dryRun,
                &$scanned,
                &$updated,
                &$skipped
            ) {
                foreach ($settings as $setting) {
                    $scanned++;
                    $values = $this->decodeValues($setting->value);
                    if ($values === null) {
                        $skipped++;

                        continue;
                    }

                    $changed = false;
                    $legacyTemplate = $values[ResultSettingType::Template->value] ?? null;
                    if (is_string($legacyTemplate) && $legacyTemplate !== '') {
                        $template = ResultSheetTemplate::query()
                            ->withoutGlobalScopes()
                            ->where('slug', $legacyTemplate)
                            ->first();
                        $templateSettings = $template
                            ? $this->templateSettings($template)
                            : [];

                        if ($templateSettings !== []) {
                            foreach ($templateSettings as $key => $slug) {
                                $values[$key] ??= $slug;
                            }
                            unset($values[ResultSettingType::Template->value]);
                            $changed = true;
                        } else {
                            $skipped++;
                        }
                    }

                    $legacyPositionMode = $values[
                      ResultSettingType::PositionDisplayType->value
                    ] ?? null;
                    $positionValues = $this->positionSettings($legacyPositionMode);
                    if ($positionValues !== null) {
                        foreach ($positionValues as $key => $value) {
                            $values[$key] ??= $value;
                        }
                        unset($values[ResultSettingType::PositionDisplayType->value]);
                        $changed = true;
                    } elseif (
                        array_key_exists(ResultSettingType::PositionDisplayType->value, $values)
                    ) {
                        $skipped++;
                    }

                    if (! $changed) {
                        continue;
                    }

                    $updated++;
                    if (! $dryRun) {
                        $setting->value = json_encode($values);
                        $setting->type = 'array';
                        $setting->save();
                    }
                }
            });

        $this->components->info(
            ($dryRun ? 'Dry run complete. ' : 'Backfill complete. ').
              "Scanned {$scanned} settings; ".
              ($dryRun ? 'would update' : 'updated').
              " {$updated}; skipped {$skipped}."
        );

        return self::SUCCESS;
    }

    /** @return array{int, int, int} */
    private function backfillStandaloneTemplates(bool $dryRun): array
    {
        $scanned = 0;
        $updated = 0;
        $skipped = 0;

        InstitutionSetting::query()
            ->withoutGlobalScopes()
            ->where('key', 'result-template')
            ->orderBy('id')
            ->chunkById(200, function (Collection $templateSettings) use (
                $dryRun,
                &$scanned,
                &$updated,
                &$skipped
            ) {
                foreach ($templateSettings as $templateSetting) {
                    $scanned++;
                    $templateSlug = trim((string) $templateSetting->value);
                    $template = $templateSlug !== ''
                        ? ResultSheetTemplate::query()
                            ->withoutGlobalScopes()
                            ->where('slug', $templateSlug)
                            ->first()
                        : null;
                    $templateSettings = $template
                        ? $this->templateSettings($template)
                        : [];

                    if ($templateSettings === []) {
                        $skipped++;

                        continue;
                    }

                    $resultSetting = InstitutionSetting::query()
                        ->withoutGlobalScopes()
                        ->where('institution_id', $templateSetting->institution_id)
                        ->where('key', InstitutionSettingType::Result->value)
                        ->first();
                    $values = $this->decodeValues($resultSetting?->value) ?? [];
                    $updatedValues = $values;
                    foreach ($templateSettings as $key => $slug) {
                        $updatedValues[$key] ??= $slug;
                    }

                    $updated++;
                    if ($dryRun) {
                        continue;
                    }

                    if (! $resultSetting || $updatedValues !== $values) {
                        $resultSetting ??= new InstitutionSetting([
                            'institution_id' => $templateSetting->institution_id,
                            'key' => InstitutionSettingType::Result->value,
                        ]);
                        $resultSetting->value = json_encode($updatedValues);
                        $resultSetting->type = 'array';
                        $resultSetting->save();
                    }

                    $templateSetting->delete();
                }
            });

        return [$scanned, $updated, $skipped];
    }

    /** @return array<string, string> */
    private function templateSettings(ResultSheetTemplate $template): array
    {
        return match ($template->result_type) {
            ResultSheetType::Session->value => [
                ResultSettingType::TemplateSession->value => $template->slug,
            ],
            ResultSheetType::MidTerm->value => [
                ResultSettingType::TemplateMidTerm->value => $template->slug,
            ],
            ResultSheetType::FullTerm->value => $this->fullTermTemplateSettings(
                $template
            ),
            default => []
        };
    }

    /** @return array<string, string> */
    private function fullTermTemplateSettings(
        ResultSheetTemplate $template
    ): array {
        $termSettings = [
            TermType::First->value => ResultSettingType::TemplateFirstTerm->value,
            TermType::Second->value => ResultSettingType::TemplateSecondTerm->value,
            TermType::Third->value => ResultSettingType::TemplateThirdTerm->value,
        ];
        $settings = [];
        foreach ($termSettings as $term => $key) {
            if ($template->term === null || $template->term === $term) {
                $settings[$key] = $template->slug;
            }
        }

        $settings[ResultSettingType::TemplateMidTerm->value] = $template->slug;

        return $settings;
    }

    /** @return array<string, bool>|null */
    private function positionSettings(mixed $mode): ?array
    {
        return match (strtolower((string) $mode)) {
            'grade', 'grid' => [
                ResultSettingType::DisplayGrade->value => true,
                ResultSettingType::DisplaySubjectPosition->value => false,
                ResultSettingType::DisplayClassPosition->value => false,
            ],
            'position' => [
                ResultSettingType::DisplayGrade->value => false,
                ResultSettingType::DisplaySubjectPosition->value => true,
                ResultSettingType::DisplayClassPosition->value => true,
            ],
            'none', 'hidden' => [
                ResultSettingType::DisplayGrade->value => false,
                ResultSettingType::DisplaySubjectPosition->value => false,
                ResultSettingType::DisplayClassPosition->value => false,
            ],
            default => null
        };
    }

    /** @return array<string, mixed>|null */
    private function decodeValues(mixed $rawValues): ?array
    {
        if (is_array($rawValues)) {
            return $rawValues;
        }

        if (! is_string($rawValues) || $rawValues === '') {
            return null;
        }

        $values = json_decode($rawValues, true);

        return is_array($values) ? $values : null;
    }
}
