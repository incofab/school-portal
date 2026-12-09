<?php

namespace App\Http\Controllers\Institutions\Classifications;

use App\Actions\CourseResult\DownloadClassStudentsSheet;
use App\Enums\InstitutionUserType;
use App\Http\Controllers\Controller;
use App\Models\Classification;
use App\Models\Institution;
use App\Models\Student;
use App\Support\UITableFilters\StudentUITableFilters;
use Illuminate\Http\Request;
use Storage;

class DownloadClassStudentsController extends Controller
{
  public function __construct()
  {
    $this->allowedRoles([
      InstitutionUserType::Admin,
      InstitutionUserType::Teacher
    ]);
  }

  public function __invoke(
    Institution $institution,
    Classification $classification,
    Request $request
  ) {
    $query = Student::query()->select('students.*');
    $filters = StudentUITableFilters::make(
      [...$request->all(), 'classification' => $classification->id],
      $query
    );
    $filters->filterQuery()->orderByConfiguredUserName();

    $students = $filters
      ->getQuery()
      ->with('user')
      ->oldest('students.id')
      ->get();

    $excelWriter = DownloadClassStudentsSheet::run($students);

    $filename = "{$classification->title}-students.xlsx";
    $filename = str_replace(['/', ' '], ['_', '-'], $filename);
    // $path = 'result-record-sheet.xlsx';
    $excelWriter->save(storage_path("app/$filename"));

    return Storage::download($filename, $filename);
  }
}
