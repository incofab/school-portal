<?php

namespace App\Actions\CourseResult;

use App\Models\CourseResultInfo;
use App\Models\CourseTeacher;
use App\Models\Institution;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TransferMultipleCourseResultInfo
{
  /**
   * Transfer the selected subjects together so a failure leaves the batch unchanged.
   */
  public static function run(
    Institution $institution,
    array $courseResultInfoIds,
    string $toTerm,
    bool $toForMidTerm,
    array $assessmentMap
  ): void {
    $selected = CourseResultInfo::query()
      ->where('institution_id', $institution->id)
      ->whereIn('id', $courseResultInfoIds)
      ->get();

    if ($selected->count() !== count($courseResultInfoIds)) {
      throw ValidationException::withMessages([
        'course_result_info_ids' =>
          'One or more selected subjects are unavailable.'
      ]);
    }

    $first = $selected->first();
    $sameSource = $selected->every(
      fn($item) => $item->classification_id === $first->classification_id &&
        $item->academic_session_id === $first->academic_session_id &&
        $item->term === $first->term &&
        $item->for_mid_term === $first->for_mid_term
    );
    if (!$sameSource) {
      throw ValidationException::withMessages([
        'course_result_info_ids' =>
          'Select subjects from the same class, session, term, and result type.'
      ]);
    }

    $institutionUser = currentInstitutionUser();
    if ($institutionUser->isTeacher()) {
      $courseIds = CourseTeacher::query()
        ->where('classification_id', $first->classification_id)
        ->where('user_id', $institutionUser->user_id)
        ->pluck('course_id');

      if (
        $selected->contains(
          fn($item) => !$courseIds->contains($item->course_id)
        )
      ) {
        abort(403, 'You can only transfer results for your course');
      }
    }

    DB::transaction(function () use (
      $selected,
      $institutionUser,
      $toTerm,
      $toForMidTerm,
      $assessmentMap
    ) {
      foreach ($selected as $courseResultInfo) {
        $courseTeacher = $institutionUser->isTeacher()
          ? CourseTeacher::query()
            ->where('course_id', $courseResultInfo->course_id)
            ->where('classification_id', $courseResultInfo->classification_id)
            ->where('user_id', $institutionUser->user_id)
            ->first()
          : null;

        TransferCourseResultInfo::run(
          $courseResultInfo,
          $toTerm,
          $toForMidTerm,
          $assessmentMap,
          $courseTeacher
        );
      }
    });
  }
}
