<?php

namespace Database\Seeders;

use App\Enums\ResultSheetType;
use App\Models\ResultSheetTemplate;
use Illuminate\Database\Seeder;

class ResultSheetTemplateSeeder extends Seeder
{
  public function run(): void
  {
    foreach (range(1, 8) as $number) {
      ResultSheetTemplate::query()->updateOrCreate(
        ['slug' => "template-{$number}"],
        [
          'name' => "Result Template {$number}",
          'term' => null,
          'result_type' => ResultSheetType::FullTerm->value
        ]
      );
    }

    ResultSheetTemplate::query()->updateOrCreate(
      ['slug' => 'template-9'],
      [
        'name' => 'Session Result Template',
        'term' => null,
        'result_type' => ResultSheetType::Session->value
      ]
    );
  }
}
