<?php

namespace App\Support\UITableFilters;

use App\Enums\UserFullNameFormat;
use App\Support\SettingsHandler;
use App\Support\UITableFilters\Concerns\HasDateRangeFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

abstract class BaseUITableFilter
{
  use HasDateRangeFilters;

  protected array $sortableColumns;
  private $calledFns = [];
  private SettingsHandler $settingHandler;

  public function __construct(
    protected array $requestData,
    protected Builder $baseQuery
  ) {
    $this->settingHandler = SettingsHandler::makeFromRoute();
    $this->validateRequestData();
  }

  protected function extraValidationRules(): array
  {
    return [];
  }

  public static function make(array $requestData, Builder $baseQuery): static
  {
    return new static($requestData, $baseQuery);
  }

  private function validateRequestData(): static
  {
    $this->requestData = Validator::validate($this->requestData, [
      'sortDir' => ['required_with:sortKey', 'string', Rule::in('asc', 'desc')],
      'sortKey' => ['required_with:sortDir', 'string'],
      'search' => ['nullable', 'string'],
      'institution_id' => ['sometimes', 'integer'],
      ...$this->dateRangeValidationRules(),
      ...$this->extraValidationRules()
    ]);

    return $this;
  }

  function forInstitution()
  {
    $this->requestData['institution_id'] = currentInstitution()->id;
    return $this;
  }

  function forCurrentTerm()
  {
    $this->requestData[
      'academic_session_id'
    ] = $this->settingHandler->getCurrentAcademicSession();
    $this->requestData['term'] = $this->settingHandler->getCurrentTerm();
    return $this;
  }

  private function sortQuery(): static
  {
    $sortDir = $this->requestGet('sortDir');
    $sortKey = $this->requestGet('sortKey');
    $columnName = $this->sortableColumns[$sortKey] ?? null;

    if (empty($columnName)) {
      return $this;
    }

    $this->baseQuery->orderBy($columnName, $sortDir);

    return $this;
  }

  public function getQuery()
  {
    return $this->baseQuery;
  }

  public function orderByConfiguredUserName(): static
  {
    self::applyConfiguredUserNameOrder(
      $this->baseQuery,
      $this->settingHandler->getUserFullNameFormat()
    );

    return $this;
  }

  public static function applyConfiguredUserNameOrder(
    Builder $query,
    ?string $nameFormat = null
  ): Builder {
    $nameFormat ??= SettingsHandler::makeFromRoute()->getUserFullNameFormat();
    $format = UserFullNameFormat::tryFrom($nameFormat ?? '') ??
      UserFullNameFormat::default();

    $query->reorder();
    foreach ($format->orderingColumns() as $column) {
      $query->orderBy($column);
    }

    return $query;
  }

  /** Handle searches from the url request params */
  abstract protected function directQuery();

  /** Perform a search */
  abstract protected function generalSearch(string $search);

  public function filterQuery(): static
  {
    return $this->directQuery()
      ->applyDateRangeFilters()
      ->when(
        $this->requestGet('search'),
        fn(self $that, $search) => $that->generalSearch($search)
      )
      ->sortQuery();
  }

  protected function requestGet($key, $default = null)
  {
    return $this->requestData[$key] ?? $default;
  }

  protected function when(
    $value,
    callable $callback,
    ?callable $negativeCallback = null
  ): static {
    if ($value) {
      $callback($this, $value);
    } else {
      if ($negativeCallback) {
        $negativeCallback($this, $value);
      }
    }
    return $this;
  }

  protected function callOnce($key, callable $callback): static
  {
    if (!in_array($key, $this->calledFns)) {
      $this->calledFns[] = $key;
      $callback();
    }
    return $this;
  }

  private $useCurrentTerm = true;
  /** Should be called before the filter query is called */
  public function dontUseCurrentTerm()
  {
    $this->useCurrentTerm = false;
    return $this;
  }

  public function getTerm($default = null)
  {
    return $this->requestGet('term') ??
      ($this->useCurrentTerm
        ? $this->settingHandler->getCurrentTerm($default)
        : null);
  }

  public function getAcademicSession($default = null)
  {
    return $this->requestGet('academicSession') ??
      ($this->useCurrentTerm
        ? $this->settingHandler->getCurrentAcademicSession($default)
        : null);
  }
}
