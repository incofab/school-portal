<?php

namespace App\Actions\CourseResult;

use App\Models\Assessment;
use App\Models\CourseResult;
use App\Models\CourseResultInfo;
use App\Models\CourseTeacher;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TransferCourseResultInfo
{
  public static function run(
    CourseResultInfo $courseResultInfo,
    string $toTerm,
    bool $toForMidTerm,
    array $assessmentMap,
    ?CourseTeacher $courseTeacher = null
  ): void {
    $fromTerm = $courseResultInfo->term?->value ?? $courseResultInfo->term;
    $fromForMidTerm = (bool) $courseResultInfo->for_mid_term;
    if ($fromTerm === $toTerm && $fromForMidTerm === $toForMidTerm) {
      throw ValidationException::withMessages([
        'term' =>
          'Select a different term or mid-term option to transfer results.'
      ]);
    }

    $sourceAssessments = Assessment::getAssessments(
      $fromTerm,
      $fromForMidTerm,
      $courseResultInfo->classification_id
    );
    $targetAssessments = Assessment::getAssessments(
      $toTerm,
      $toForMidTerm,
      $courseResultInfo->classification_id
    );
    $targetIds = [
      ...$targetAssessments
        ->pluck('id')
        ->map(fn($id) => (string) $id)
        ->all(),
      'exam'
    ];
    $missingTargetKeys = array_diff($targetIds, array_keys($assessmentMap));
    if ($missingTargetKeys) {
      throw ValidationException::withMessages([
        'assessment_map' =>
          'Provide mapping entries for all target assessments.'
      ]);
    }

    $sourceOptions = [
      ...$sourceAssessments
        ->pluck('id')
        ->map(fn($id) => (string) $id)
        ->all(),
      'exam'
    ];
    $invalidSources = collect($assessmentMap)
      ->flatMap(fn($values) => (array) $values)
      ->filter(
        fn($value) => $value !== null &&
          $value !== '' &&
          !in_array((string) $value, $sourceOptions, true)
      )
      ->values()
      ->all();
    if ($invalidSources) {
      throw ValidationException::withMessages([
        'assessment_map' =>
          'One or more mapped values are invalid for the selected term.'
      ]);
    }

    $courseResults = CourseResult::query()
      ->where([
        'institution_id' => $courseResultInfo->institution_id,
        'course_id' => $courseResultInfo->course_id,
        'classification_id' => $courseResultInfo->classification_id,
        'academic_session_id' => $courseResultInfo->academic_session_id,
        'term' => $fromTerm,
        'for_mid_term' => $fromForMidTerm
      ])
      ->get();
    if ($courseResults->isEmpty()) {
      throw ValidationException::withMessages([
        'assessment_map' => 'No results found to transfer.'
      ]);
    }

    $courseTeacher ??= CourseTeacher::query()
      ->where('course_id', $courseResultInfo->course_id)
      ->where('classification_id', $courseResultInfo->classification_id)
      ->where('user_id', $courseResults->first()->teacher_user_id)
      ->first();
    if (!$courseTeacher) {
      throw ValidationException::withMessages([
        'course_teacher_id' =>
          'No course teacher found for one or more results.'
      ]);
    }

    DB::transaction(function () use (
      $courseResults,
      $assessmentMap,
      $toTerm,
      $toForMidTerm,
      $courseTeacher,
      $sourceAssessments,
      $targetAssessments
    ) {
      $sourceById = $sourceAssessments->keyBy('id');
      $targetById = $targetAssessments->keyBy('id');
      $targetKeys = $targetAssessments
        ->map(fn(Assessment $assessment) => $assessment->assessmentResultKey())
        ->values()
        ->all();

      foreach ($courseResults as $courseResult) {
        $mappedAssessments = array_fill_keys([...$targetKeys, 'exam'], 0);
        $sourceValues = (array) ($courseResult->assessment_values ?? []);
        $sourceValues['exam'] = $courseResult->exam ?? 0;
        foreach ($assessmentMap as $targetId => $sourceIds) {
          $targetId = (string) $targetId;
          $targetKey =
            $targetId === 'exam'
              ? 'exam'
              : $targetById->get((int) $targetId)?->assessmentResultKey();
          if (!$targetKey) {
            continue;
          }

          foreach ((array) $sourceIds as $sourceId) {
            if ($sourceId === null || $sourceId === '') {
              continue;
            }
            if ((string) $sourceId === 'exam') {
              $mappedAssessments[$targetKey] += $sourceValues['exam'] ?? 0;
              continue;
            }
            $sourceAssessment = $sourceById->get((int) $sourceId);
            if ($sourceAssessment) {
              $mappedAssessments[
                $targetKey
              ] += Assessment::assessmentScoreFromValues(
                $sourceValues,
                $sourceAssessment
              );
            }
          }
        }

        RecordCourseResult::run(
          [
            'institution_id' => $courseResult->institution_id,
            'student_id' => $courseResult->student_id,
            'academic_session_id' => $courseResult->academic_session_id,
            'term' => $toTerm,
            'for_mid_term' => $toForMidTerm,
            'exam' => $mappedAssessments['exam'] ?? 0,
            'remark' => $courseResult->remark,
            'ass' => collect($mappedAssessments)
              ->except('exam')
              ->toArray()
          ],
          $courseTeacher,
          false
        );
      }
    });

    $classification = $courseResultInfo->classification()->first();
    if ($classification) {
      EvaluateCourseResultForClass::run(
        $classification,
        $courseResultInfo->course_id,
        $courseResultInfo->academic_session_id,
        $toTerm,
        $toForMidTerm
      );
    }
  }
}
