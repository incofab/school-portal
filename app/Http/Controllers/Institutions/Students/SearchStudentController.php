<?php

namespace App\Http\Controllers\Institutions\Students;

use App\Enums\InstitutionUserType;
use App\Http\Controllers\Controller;
use App\Models\Institution;
use App\Models\Student;
use App\Support\UITableFilters\StudentUITableFilters;
use Illuminate\Http\Request;

class SearchStudentController extends Controller
{
  public function __invoke(Institution $institution, Request $request)
  {
    $institutionUser = currentInstitutionUser();
    abort_if(
      in_array($institutionUser->type, [
        InstitutionUserType::Alumni,
        InstitutionUserType::Student
      ]),
      403
    );

    $query = Student::query()->select('students.*');
    $filters = StudentUITableFilters::make($request->all(), $query);
    $filters->filterQuery()->orderByConfiguredUserName();

    return response()->json([
      'result' => paginateFromRequest(
        $filters
          ->getQuery()
          ->with('user', 'classification')
          ->latest('students.id')
      )
    ]);
  }
}
