<?php

namespace App\Http\Controllers\Institutions\Staff;

use App\Actions\CourseResult\TransferCourseResultInfo;
use App\Enums\InstitutionUserType;
use App\Enums\TermType;
use App\Http\Controllers\Controller;
use App\Models\Assessment;
use App\Models\CourseResultInfo;
use App\Models\CourseTeacher;
use App\Models\Institution;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Enum;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class TransferCourseResultInfoController extends Controller
{
  public function __construct()
  {
    $this->allowedRoles([
      InstitutionUserType::Admin,
      InstitutionUserType::Teacher
    ]);
  }

  public function create(
    Institution $institution,
    CourseResultInfo $courseResultInfo,
    Request $request
  ) {
    abort_unless($courseResultInfo->institution_id === $institution->id, 404);
    $courseTeacher = $this->authorizeTransfer($courseResultInfo);

    $targetTerm = $request->get('targetTerm');
    $targetForMidTerm = $request->boolean('targetForMidTerm', false);
    $targetTerm = $targetTerm ?? ($courseResultInfo->term?->value ?? null);

    $sourceTerm = $courseResultInfo->term?->value ?? $courseResultInfo->term;
    $sourceForMidTerm = (bool) $courseResultInfo->for_mid_term;
    $sourceAssessments = Assessment::getAssessments(
      $sourceTerm,
      $sourceForMidTerm,
      $courseResultInfo->classification_id
    );

    $assessments = Assessment::query()
      ->where('institution_id', $institution->id)
      ->with('classifications')
      ->get();

    return Inertia::render('institutions/courses/transfer-course-result-info', [
      'courseResultInfo' => $courseResultInfo->load(
        'course',
        'classification',
        'academicSession'
      ),
      'sourceAssessments' => $sourceAssessments,
      'assessments' => $assessments,
      'targetTerm' => $targetTerm,
      'targetForMidTerm' => $targetForMidTerm
    ]);
  }

  public function store(
    Institution $institution,
    CourseResultInfo $courseResultInfo,
    Request $request
  ) {
    $courseTeacher = $this->authorizeTransfer($courseResultInfo);

    $data = $request->validate([
      'term' => ['required', new Enum(TermType::class)],
      'for_mid_term' => ['required', 'boolean'],
      'assessment_map' => ['required', 'array'],
      'assessment_map.*' => ['nullable', 'array'],
      'assessment_map.*.*' => ['nullable']
    ]);

    TransferCourseResultInfo::run(
      $courseResultInfo,
      $data['term'],
      (bool) $data['for_mid_term'],
      $data['assessment_map'],
      $courseTeacher
    );

    return $this->ok();
  }

  private function authorizeTransfer(
    CourseResultInfo $courseResultInfo
  ): CourseTeacher|null {
    $currentInstitutionUser = currentInstitutionUser();
    if ($currentInstitutionUser->isAdmin()) {
      return null;
    }
    $courseTeacher = CourseTeacher::query()
      ->where('course_id', $courseResultInfo->course_id)
      ->where('classification_id', $courseResultInfo->classification_id)
      ->where('user_id', $currentInstitutionUser->user_id)
      ->first();

    abort_unless(
      $currentInstitutionUser->isTeacher() && $courseTeacher,
      403,
      'You can only transfer results for your course'
    );
    return $courseTeacher;
  }
}
