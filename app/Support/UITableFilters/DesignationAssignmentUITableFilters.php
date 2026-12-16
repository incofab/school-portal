<?php

namespace App\Support\UITableFilters;

class DesignationAssignmentUITableFilters extends BaseUITableFilter
{
  protected array $sortableColumns = [];

  protected function generalSearch(string $search)
  {
    return $this;
  }

  private function joinInstitutionUser(): static
  {
    $this->callOnce(
      'joinInstitutionUser',
      fn() => $this->baseQuery->leftJoin(
        'institution_users',
        'institution_users.id',
        'designation_assignments.institution_user_id'
      )
    );

    return $this;
  }

  private function joinUser(): static
  {
    $this->joinInstitutionUser()->callOnce(
      'joinUser',
      fn() => $this->baseQuery->leftJoin(
        'users',
        'users.id',
        'institution_users.user_id'
      )
    );

    return $this;
  }

  public function orderByConfiguredUserName(): static
  {
    $this->joinUser();

    return parent::orderByConfiguredUserName();
  }

  protected function directQuery()
  {
    $this->joinUser();

    return $this;
  }
}
