<?php

namespace App\Models;

use App\Enums\ResultSheetType;
use App\Rules\ValidateExistsRule;
use App\Rules\ValidateUniqueRule;
use App\Traits\InstitutionScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;

use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Validation\Rule;

class ClassDivision extends BaseModel
{
  use HasFactory, InstitutionScope, SoftDeletes;

  public $guarded = [];
  protected $casts = [
    'institution_id' => 'integer'
  ];

  static function createRule(?ClassDivision $classDivision = null)
  {
    return [
      'title' => [
        'required',
        'string',
        'max:100',
        (new ValidateUniqueRule(ClassDivision::class, 'title'))->when(
          $classDivision,
          fn($q) => $q->ignore($classDivision->id, 'id')
        )
      ],
      'result_template' => [
        'nullable',
        Rule::exists('result_sheet_templates', 'slug')->where(
          'result_type',
          ResultSheetType::FullTerm->value
        )
      ],
      'classification_ids' => ['sometimes', 'array'],
      'classification_ids.*' => [
        'integer',
        new ValidateExistsRule(Classification::class)
      ]
    ];
  }

  function institution()
  {
    return $this->belongsTo(Institution::class);
  }

  function classifications()
  {
    return $this->morphedByMany(
      Classification::class,
      'mappable',
      'class_division_mappings'
    )->orderedByOrder();
  }

  function resultSheetTemplate()
  {
    return $this->belongsTo(
      ResultSheetTemplate::class,
      'result_template',
      'slug'
    );
  }
  function assessments()
  {
    return $this->morphedByMany(
      Assessment::class,
      'mappable',
      'class_division_mappings'
    );
  }
}
