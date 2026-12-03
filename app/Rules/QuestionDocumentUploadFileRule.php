<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class QuestionDocumentUploadFileRule implements ValidationRule
{
  public function validate(string $attribute, mixed $value, Closure $fail): void
  {
    $extension = strtolower($value?->getClientOriginalExtension() ?? '');

    if (!in_array($extension, ['doc', 'docx', 'txt'])) {
      $fail('Each document must be a Word document (DOC or DOCX) or a TXT file.');
    }
  }
}
