<?php

namespace App\Http\Controllers\Institutions\Staff;

use App\Actions\CourseResult\TransferMultipleCourseResultInfo;
use App\Enums\InstitutionUserType;
use App\Enums\TermType;
use App\Http\Controllers\Controller;
use App\Models\Assessment;
use App\Models\CourseResultInfo;
use App\Models\CourseTeacher;
use App\Models\Institution;
use App\Support\SettingsHandler;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Enum;
use Inertia\Inertia;

class TransferCourseResultInfoMultipleController extends Controller
{
  public function __construct()
  {
    $this->allowedRoles([
      InstitutionUserType::Admin,
      InstitutionUserType::Teacher
    ]);
  }

  public function create(Institution $institution, Request $request)
  {
    $validatedFilters = $request->validate([
      'classification_id' => ['nullable', 'integer'],
      'academic_session_id' => ['nullable', 'integer'],
      'term' => ['nullable', new Enum(TermType::class)],
      'for_mid_term' => ['nullable', 'boolean']
    ]);
    $settings = SettingsHandler::makeFromRoute();
    $filters = [
      'classification_id' => $validatedFilters['classification_id'] ?? null,
      'academic_session_id' => array_key_exists(
        'academic_session_id',
        $request->all()
      )
        ? $validatedFilters['academic_session_id'] ?? null
        : $settings->getCurrentAcademicSession(),
      'term' => array_key_exists('term', $request->all())
        ? $validatedFilters['term'] ?? null
        : $settings->getCurrentTerm(),
      'for_mid_term' => array_key_exists('for_mid_term', $request->all())
        ? (bool) ($validatedFilters['for_mid_term'] ?? false)
        : (bool) $settings->isOnMidTerm()
    ];
    $rows = collect();
    if (
      !empty($filters['classification_id']) &&
      !empty($filters['academic_session_id']) &&
      !empty($filters['term']) &&
      array_key_exists('for_mid_term', $filters)
    ) {
      $query = CourseResultInfo::query()
        ->where('institution_id', $institution->id)
        ->where('classification_id', $filters['classification_id'])
        ->where('academic_session_id', $filters['academic_session_id'])
        ->where('term', $filters['term'])
        ->where('for_mid_term', (bool) $filters['for_mid_term']);

      if (currentInstitutionUser()->isTeacher()) {
        $courseIds = CourseTeacher::query()
          ->where('classification_id', $filters['classification_id'])
          ->where('user_id', currentInstitutionUser()->user_id)
          ->pluck('course_id');
        $query->whereIn('course_id', $courseIds);
      }
      $rows = $query
        ->with('course')
        ->orderBy('course_id')
        ->get();
    }

    if ($request->expectsJson()) {
      return response()->json(['courseResultInfos' => $rows]);
    }

    return Inertia::render(
      'institutions/courses/transfer-course-result-info-multiple',
      [
        'courseResultInfos' => $rows,
        'filters' => $filters,
        'assessments' => Assessment::query()
          ->where('institution_id', $institution->id)
          ->with('classifications')
          ->get()
      ]
    );
  }

  public function store(Institution $institution, Request $request)
  {
    $data = $request->validate([
      'course_result_info_ids' => ['required', 'array', 'min:1'],
      'course_result_info_ids.*' => ['required', 'integer', 'distinct'],
      'term' => ['required', new Enum(TermType::class)],
      'for_mid_term' => ['required', 'boolean'],
      'assessment_map' => ['required', 'array'],
      'assessment_map.*' => ['nullable', 'array'],
      'assessment_map.*.*' => ['nullable']
    ]);

    TransferMultipleCourseResultInfo::run(
      $institution,
      $data['course_result_info_ids'],
      $data['term'],
      (bool) $data['for_mid_term'],
      $data['assessment_map']
    );
    return $this->ok();
  }
}
