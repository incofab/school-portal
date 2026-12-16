<?php

namespace App\Http\Requests;

use App\Enums\TermType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Enum;

class CreateOrUpdateAcademicSessionRequest extends FormRequest
{
  /**
   * Determine if the user is authorized to make this request.
   */
  public function authorize(): bool
  {
    return true;
  }

  /**
   * Get the validation rules that apply to the request.
   *
   * @return array<string, \Illuminate\Contracts\Validation\Rule|array|string>
   */
  public function rules(): array
  {
    return [
      'title' => [
        'required',
        'string',
        'unique:academic_sessions,title,' . $this->academic_session?->id
      ],
      'order_index' => ['required', 'integer', 'min:0', 'max:255'],
      'is_active' => ['sometimes', 'boolean'],
      'current_term' => ['sometimes', 'nullable', new Enum(TermType::class)]
    ];
  }
}
