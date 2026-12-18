<?php

namespace App\Actions\CourseResult;

use App\Models\ClassResultInfo;
use App\Models\TermResult;
use Illuminate\Support\Facades\DB;

class SaveClassResultComments
{
  /**
   * Persist only comment fields that differ from their current values.
   *
   * @param array<int, array{term_result_id: int, teacher_comment?: ?string, principal_comment?: ?string}> $comments
   */
  public function run(ClassResultInfo $classResultInfo, array $comments): void
  {
    DB::transaction(function () use ($classResultInfo, $comments) {
      $termResults = TermResult::query()
        ->where('institution_id', $classResultInfo->institution_id)
        ->where('classification_id', $classResultInfo->classification_id)
        ->where('academic_session_id', $classResultInfo->academic_session_id)
        ->where('term', $classResultInfo->term)
        ->where('for_mid_term', $classResultInfo->for_mid_term)
        ->whereIn(
          'term_results.id',
          collect($comments)->pluck('term_result_id')
        )
        ->get()
        ->keyBy('id');

      abort_unless(
        $termResults->count() === count($comments),
        422,
        'One or more student results no longer belong to this class result.'
      );

      foreach ($comments as $comment) {
        $termResult = $termResults->get($comment['term_result_id']);
        $updates = [];

        foreach (['teacher_comment', 'principal_comment'] as $field) {
          if (array_key_exists($field, $comment)) {
            $value = $comment[$field] ?? '';
            if ($termResult->{$field} !== $value) {
              $updates[$field] = $value;
            }
          }
        }

        if ($updates) {
          $termResult->fill($updates)->save();
        }
      }
    });
  }
}
