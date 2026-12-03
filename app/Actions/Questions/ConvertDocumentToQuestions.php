<?php

namespace App\Actions\Questions;

use Illuminate\Http\UploadedFile;

class ConvertDocumentToQuestions
{
  public function __construct(private UploadedFile $file)
  {
  }

  public function run(): array
  {
    $content = (new ExtractDocumentContent($this->file))->run();
    if ($content === '') {
      throw new \RuntimeException('The document has no readable content');
    }

    $maxDocumentCharacters = (int) config(
      'ai.question_import.max_document_characters',
      8000
    );
    if (mb_strlen($content) > $maxDocumentCharacters) {
      throw new \RuntimeException(
        "This document contains more than {$maxDocumentCharacters} characters. Split it and upload each part as a separate document."
      );
    }

    return (new ConvertTextToQuestions())->run($content, [
      'timeout' => 85,
      'max_turn_seconds' => 85,
      'retry_attempts' => 0,
      'max_tokens' => (int) config(
        'ai.question_import.max_output_tokens',
        8192
      )
    ]);
  }
}
