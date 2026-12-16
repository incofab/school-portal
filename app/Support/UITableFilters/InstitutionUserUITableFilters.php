<?php

namespace App\Support\UITableFilters;

class InstitutionUserUITableFilters extends BaseUITableFilter
{
  protected array $sortableColumns = [];

  protected function generalSearch(string $search)
  {
    $this->joinUser()->baseQuery->where(
      fn($query) => $query
        ->where('users.last_name', 'like', "%$search%")
        ->orWhere('users.first_name', 'like', "%$search%")
        ->orWhere('users.other_names', 'like', "%$search%")
    );

    return $this;
  }

  public function joinUser(): static
  {
    $this->callOnce(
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
