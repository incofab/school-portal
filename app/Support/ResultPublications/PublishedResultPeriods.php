<?php

namespace App\Support\ResultPublications;

use App\Models\InstitutionGroup;
use App\Models\TermResult;
use Illuminate\Support\Collection;

class PublishedResultPeriods
{
  /** @return array<int, array<int, array{academic_session_id: int, term: string}>> */
  public function forInstitutions(Collection $institutions): array
  {
    return $this->periodsByInstitution($institutions->pluck('id')->all());
  }

  /** @return array<int, array<int, array{academic_session_id: int, term: string}>> */
  public function forInstitutionGroups(Collection $institutionGroups): array
  {
    $institutionIds = $institutionGroups
      ->flatMap(
        fn(InstitutionGroup $group) => $group->institutions->pluck('id')
      )
      ->unique()
      ->values()
      ->all();

    return $this->periodsByInstitution($institutionIds);
  }

  /** @return array<int, array<int, array{academic_session_id: int, term: string}>> */
  private function periodsByInstitution(array $institutionIds): array
  {
    if (!$institutionIds) {
      return [];
    }

    return TermResult::query()
      ->withoutGlobalScope('institution')
      ->whereIn('institution_id', $institutionIds)
      ->whereNotNull('result_publication_id')
      ->select('institution_id', 'academic_session_id', 'term')
      ->distinct()
      ->get()
      ->groupBy('institution_id')
      ->map(
        fn(Collection $results) => $results
          ->map(
            fn(TermResult $result) => [
              'academic_session_id' => (int) $result->academic_session_id,
              'term' => $result->term->value
            ]
          )
          ->values()
          ->all()
      )
      ->all();
  }
}
