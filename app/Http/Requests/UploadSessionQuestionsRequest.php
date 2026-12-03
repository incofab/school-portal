<?php

namespace App\Http\Requests;

use App\Actions\Questions\ConvertDocumentToQuestions;
use App\Actions\Sheet\ConvertSheetToArray;
use App\Models\Question;
use App\Rules\QuestionDocumentUploadFileRule;
use App\Rules\QuestionUploadFileRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

class UploadSessionQuestionsRequest extends FormRequest
{
  public const MAX_SEGMENT_CHARACTERS = 2500;

  protected function prepareForValidation()
  {
    $this->handleUploadedFile();
  }

  public function withValidator($validator): void
  {
    $validator->after(function ($validator) {
      if ($this->hasFile('file') || $this->hasFile('documents')) {
        return;
      }

      foreach (
        Arr::wrap($this->input('question_segments'))
        as $index => $segment
      ) {
        if (!$this->segmentsExceedCharacterLimit($segment)) {
          continue;
        }

        $validator
          ->errors()
          ->add(
            "question_segments.$index",
            'This segment has exceeded the 2,500-character limit. Click “Add segment” to continue entering the remaining content in another segment.'
          );
      }
    });
  }

  private function segmentsExceedCharacterLimit(?string $segment = null): bool
  {
    $segments =
      $segment === null
        ? Arr::wrap($this->input('question_segments'))
        : [$segment];

    foreach ($segments as $item) {
      if (!is_string($item)) {
        continue;
      }

      $text = html_entity_decode(
        strip_tags($item),
        ENT_QUOTES | ENT_HTML5,
        'UTF-8'
      );
      if (mb_strlen($text) > self::MAX_SEGMENT_CHARACTERS) {
        return true;
      }
    }

    return false;
  }

  private function handleUploadedFile()
  {
    $file = $this->file('file');
    $documents = array_values(
      array_filter(Arr::wrap($this->file('documents')))
    );

    if ($file && $documents) {
      throw ValidationException::withMessages([
        'file' => 'Upload either a spreadsheet or Word documents, not both.'
      ]);
    }

    if (count($documents) > 6) {
      throw ValidationException::withMessages([
        'documents' => 'You can upload a maximum of 6 documents at a time.'
      ]);
    }

    if (!$file && !$documents) {
      return;
    }

    if ($documents) {
      $this->handleDocumentUploads($documents);
      return;
    }

    $extension = strtolower($file->getClientOriginalExtension() ?? '');
    if (
      in_array($extension, ['txt', 'doc', 'docx']) &&
      $file->getSize() > 10240 * 1024
    ) {
      throw ValidationException::withMessages([
        'file' => 'A Word or text document may not be larger than 10 MB.'
      ]);
    }

    if (in_array($extension, ['csv', 'xls', 'xlsx'])) {
      $this->handleExcelUpload($file);
      return;
    }
    if (in_array($extension, ['txt', 'doc', 'docx'])) {
      $this->handleDocumentUpload($file);
    }
  }

  private function handleExcelUpload($file)
  {
    try {
      $columnKeyMapping = [
        'A' => 'question_no',
        'B' => 'question',
        'C' => 'option_a',
        'D' => 'option_b',
        'E' => 'option_c',
        'F' => 'option_d',
        'G' => 'option_e',
        'H' => 'answer'
      ];
      $this->merge([
        'questions' => (new ConvertSheetToArray(
          $this->file,
          $columnKeyMapping
        ))->run()
      ]);
    } catch (\Throwable $th) {
      throw ValidationException::withMessages([
        'file' => 'Invalid file: ' . $th->getMessage()
      ]);
    }
  }

  private function handleDocumentUpload($file)
  {
    try {
      $this->merge([
        'questions' => (new ConvertDocumentToQuestions($file))->run()
      ]);
    } catch (\Throwable $th) {
      throw ValidationException::withMessages([
        'file' => 'Invalid document: ' . $th->getMessage()
      ]);
    }
  }

  private function handleDocumentUploads(array $documents): void
  {
    $questions = [];

    foreach ($documents as $index => $document) {
      if ($document->getSize() > 10240 * 1024) {
        throw ValidationException::withMessages([
          "documents.$index" => 'A document may not be larger than 10 MB.'
        ]);
      }

      try {
        $convertedQuestions = (new ConvertDocumentToQuestions($document))->run();
      } catch (\Throwable $th) {
        throw ValidationException::withMessages([
          "documents.$index" => 'Invalid document: ' . $th->getMessage()
        ]);
      }

      foreach ($convertedQuestions as $question) {
        $question['question_no'] = count($questions) + 1;
        $questions[] = $question;
      }
    }

    $this->merge(['questions' => $questions]);
  }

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
      'file' => ['nullable', 'file', new QuestionUploadFileRule()],
      'documents' => ['nullable', 'array', 'max:6'],
      'documents.*' => [
        'required',
        'file',
        'max:10240',
        new QuestionDocumentUploadFileRule()
      ],
      'question_segments' => ['nullable', 'array', 'max:6'],
      'question_segments.*' => ['nullable', 'string'],
      'questions' => ['required', 'array', 'min:1'],
      ...Question::createRule(null, 'questions.*.')
      // 'questions.*.question' => ['required', 'string'],
      // 'questions.*.question_no' => ['required', 'string'],
      // 'questions.*.option_a' => ['required', Rule::in($options)],
      // 'questions.*.option_b' => ['required', Rule::in($options)],
      // 'questions.*.option_c' => ['required', Rule::in($options)],
      // 'questions.*.option_d' => ['required', Rule::in($options)],
      // 'questions.*.option_e' => ['nullable', Rule::in($options)],
      // 'questions.*.answer' => ['required', Rule::in($options)]
    ];
  }

  public function messages(): array
  {
    return [
      'questions.required' =>
        'Choose a question file or enter at least one question segment.',
      'questions.min' => 'Enter question content in at least one segment.',
      'question_segments.max' =>
        'You can submit a maximum of 6 question segments.'
    ];
  }
}
