<?php

namespace App\Models;

use App\Enums\ResultSheetType;
use App\Enums\TermType;
use Illuminate\Database\Eloquent\Builder;

class ResultSheetTemplate extends BaseModel
{
  protected $guarded = [];

  public function inertiaComponent(): string
  {
    if ($this->result_type === ResultSheetType::Session->value) {
      return 'institutions/session-result-sheets/session-result-template-1';
    }

    return "institutions/result-sheets/{$this->slug}";
  }

  public function scopeForResultType(
    Builder $query,
    ResultSheetType|string $type
  ): Builder {
    $value = $type instanceof ResultSheetType ? $type->value : $type;

    return $query->where('result_type', $value);
  }

  public function scopeAvailableForTerm(
    Builder $query,
    string|TermType|null $term
  ): Builder {
    return $query->where(function (Builder $query) use ($term) {
      $query->whereNull('term');

      if ($term !== null) {
        $query->orWhere('term', $term);
      }
    });
  }
}
