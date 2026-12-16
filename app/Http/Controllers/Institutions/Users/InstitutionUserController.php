<?php

namespace App\Http\Controllers\Institutions\Users;

use App\Actions\RecordStaff;
use App\Actions\Users\DownloadStaffRecordingSheet;
use App\Actions\Users\InsertStaffFromRecordingSheet;
use App\Enums\InstitutionUserType;
use App\Http\Controllers\Controller;
use App\Http\Requests\CreateStaffRequest;
use App\Models\Classification;
use App\Models\Institution;
use App\Models\InstitutionUser;
use App\Models\User;
use App\Rules\ExcelRule;
use App\Services\Institutions\InstitutionRoleService;
use App\Support\Audit\ModelAudit;
use App\Support\Audit\SecurityActivityLogger;
use App\Support\SettingsHandler;
use App\Support\UITableFilters\InstitutionUserUITableFilters;
use App\Support\UITableFilters\StudentUITableFilters;
use Illuminate\Http\Request;
use Storage;

class InstitutionUserController extends Controller
{
  public function create(
    Institution $institution,
    InstitutionRoleService $roleService
  ) {
    abort_unless(currentUser()->isInstitutionAdmin(), 403);

    return inertia('institutions/users/create-edit-user', [
      'roles' => $roleService->forStaff($institution)
    ]);
  }

  public function store(Institution $institution, CreateStaffRequest $request)
  {
    abort_unless(currentUser()->isInstitutionAdmin(), 403);
    $data = $request->validated();
    $user = ModelAudit::withoutAuditingFor(
      [User::class, InstitutionUser::class],
      fn() => RecordStaff::make($institution, $data)->create()
    );

    $assignedRole =
      $user
        ->institutionUsers()
        ->where('institution_id', $institution->id)
        ->first()
        ?->roles()
        ->value('name') ?? '';

    app(SecurityActivityLogger::class)->userCreated(
      currentUser(),
      $user,
      $institution,
      $assignedRole
    );

    return $this->ok();
  }

  public function downloadTemplate(Institution $institution)
  {
    $excelWriter = DownloadStaffRecordingSheet::run();
    $filename = 'staff-recording-template.xlsx';
    $excelWriter->save(storage_path("app/$filename"));

    return Storage::download($filename);
  }

  public function uploadStaff(Request $request, Institution $institution)
  {
    abort_unless(currentUser()->isInstitutionAdmin(), 403);
    $request->validate([
      'file' => ['required', 'file', new ExcelRule($request->file('file'))],
      'role' => [
        'required',
        'integer',
        app(InstitutionRoleService::class)->staffRoleRule($institution)
      ]
    ]);
    InsertStaffFromRecordingSheet::run(
      $institution,
      $request->file,
      $request->role
    );

    return $this->ok();
  }

  public function idCards(
    Institution $institution,
    ?Classification $classification = null
  ) {
    abort_unless(currentUser()->isInstitutionStaff(), 403);
    $currentAcademicSessionId = SettingsHandler::makeFromRoute()->getCurrentAcademicSession();
    if (!empty($classification)) {
      // Returns Students
      $studentsQuery = $classification
        ->students()
        ->getQuery()
        ->select('students.*');
      $studentFilters = StudentUITableFilters::make([], $studentsQuery);
      $persons = $studentFilters
        ->filterQuery()
        ->orderByConfiguredUserName()
        ->getQuery()
        ->with([
          'user',
          'activeDesignationAssignments' => fn($query) => $query
            ->where('academic_session_id', $currentAcademicSessionId)
            ->with('designation')
        ])
        ->get();
    } else {
      // Returns Staff
      $staffQuery = InstitutionUser::whereIn(
        'type',
        array_map(fn($type) => $type->value, InstitutionUserType::staffTypes())
      )
        ->select('institution_users.*')
        ->with([
          'user',
          'activeDesignationAssignments' => fn($query) => $query
            ->where('academic_session_id', $currentAcademicSessionId)
            ->with('designation')
        ]);
      $staffFilters = InstitutionUserUITableFilters::make([], $staffQuery);
      $persons = $staffFilters
        ->orderByConfiguredUserName()
        ->getQuery()
        ->get();
    }

    return inertia('institutions/students/staff-id-cards', [
      'persons' => $persons
    ]);
  }
}
