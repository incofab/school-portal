<?php

namespace App\Http\Controllers\Institutions\Staff;

use App\Enums\InstitutionUserType;
use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\CourseTeacher;
use App\Models\Institution;
use App\Models\User;
use App\Support\Audit\AcademicActivityLogger;
use App\Support\Audit\ModelAudit;
use App\Support\UITableFilters\CourseTeachersUITableFilters;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class CourseTeachersController extends Controller
{
  public function __construct()
  {
    $this->allowedRoles([InstitutionUserType::Admin])->only([
      'create',
      'store',
      'edit',
      'delete'
    ]);
  }

  public function index(
    Request $request,
    Institution $institution,
    ?User $user = null
  ) {
    $query = ($user
      ? $user->courseTeachers()->getQuery()
      : CourseTeacher::query()
    )->select('course_teachers.*');
    CourseTeachersUITableFilters::make($request->all(), $query)
      ->filterQuery()
      ->orderByConfiguredUserName();

    $query = $query->with('course', 'user', 'classification')->latest('id');

    return Inertia::render('institutions/staff/list-course-teachers', [
      'courseTeachers' => paginateFromRequest($query),
      'user' => $user
    ]);
  }

  public function search(Institution $institution, Request $request)
  {
    $query = CourseTeacher::query()->select('course_teachers.*');
    CourseTeachersUITableFilters::make($request->all(), $query)
      ->filterQuery()
      ->orderByConfiguredUserName();
    $query = $query
      ->with('course', 'user', 'classification')
      ->latest('course_teachers.id');

    return response()->json([
      'result' => paginateFromRequest($query)
    ]);
  }

  public function create(Institution $institution, ?User $user = null)
  {
    return Inertia::render('institutions/staff/register-course-teacher', [
      'courses' => Course::query()
        ->orderedByCourseOrder()
        ->get(),
      'user' => $user
    ]);
  }

  // function edit(CourseTeacher $courseTeacher)
  // {
  //   $courseTeacher->load('course', 'user', 'classification');
  //   return Inertia::render('institutions/staff/register-course-teacher', [
  //     'courses' => Course::all(),
  //     'user' => $courseTeacher->user,
  //     'courseTeacher' => $courseTeacher
  //   ]);
  // }

  public function destroy(
    Institution $institution,
    CourseTeacher $courseTeacher
  ) {
    app(AcademicActivityLogger::class)->courseTeacherRemoved($courseTeacher);
    ModelAudit::withoutAuditingFor(CourseTeacher::class, function () use (
      $courseTeacher
    ) {
      $courseTeacher->delete();
    });

    return $this->ok();
  }

  public function store(Request $request, Institution $institution, User $user)
  {
    $institutionUser = $user
      ->institutionUsers()
      ->where('institution_id', $institution->id)
      ->first();

    abort_unless(
      $institutionUser?->isStaff(),
      403,
      'User must be an staff member'
    );

    $data = $request->validate([
      'classification_ids' => ['required', 'min:1'],
      'classification_ids.*' => [
        'required',
        'integer',
        'exists:classifications,id',
        Rule::exists('classifications', 'id')->where(
          'institution_id',
          $institution->id
        )
      ],
      // 'course_id' => ['required', 'integer', 'exists:courses,id']
      'course_ids' => ['required', 'array', 'min:1'],
      'course_ids.*' => [
        'required',
        'integer',
        Rule::exists('courses', 'id')->where('institution_id', $institution->id)
      ]
    ]);

    $courseIds = $data['course_ids'];
    $classificationIds = $data['classification_ids'];
    foreach ($courseIds as $key => $courseId) {
      foreach ($classificationIds as $key => $classificationId) {
        $courseTeacher = ModelAudit::withoutAuditingFor(
          CourseTeacher::class,
          fn() => $user->courseTeachers()->firstOrCreate([
            'institution_id' => $institution->id,
            'course_id' => $courseId,
            'classification_id' => $classificationId
          ])
        );

        if ($courseTeacher->wasRecentlyCreated) {
          app(AcademicActivityLogger::class)->courseTeacherAssigned(
            $courseTeacher
          );
        }
      }
    }

    return $this->ok();
  }
}
