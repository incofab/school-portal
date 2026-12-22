<?php

namespace App\Console\Commands\OneTime;

use App\Enums\InstitutionSettingType;
use App\Enums\ResultSettingType;
use App\Enums\ResultSheetType;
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
                        $templateExists = ResultSheetTemplate::query()
                            ->withoutGlobalScopes()
                            ->where('slug', $legacyTemplate)
                            ->where('result_type', ResultSheetType::FullTerm->value)
                            ->exists();

                        if ($templateExists) {
                            foreach (
                                [
                                    ResultSettingType::TemplateFirstTerm,
                                    ResultSettingType::TemplateSecondTerm,
                                    ResultSettingType::TemplateThirdTerm,
                                    ResultSettingType::TemplateMidTerm,
                                ] as $key
                            ) {
                                $values[$key->value] ??= $legacyTemplate;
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
              "Scanned {$scanned} result settings; ".
              ($dryRun ? 'would update' : 'updated').
              " {$updated}; skipped {$skipped}."
        );

        return self::SUCCESS;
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
