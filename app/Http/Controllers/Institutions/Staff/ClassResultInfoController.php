<?php

namespace App\Http\Controllers\Institutions\Staff;

use App\Actions\CourseResult\ClassResultInfoAction;
use App\Actions\CourseResult\GenerateAiTermResultComments;
use App\Actions\CourseResult\SaveClassResultComments;
use App\Actions\GenericExport;
use App\Actions\Messages\SendTermResultToGuardians;
use App\Actions\Result\GetViewResultSheetData;
use App\Enums\ResultSheetType;
use App\Enums\TermType;
use App\Enums\InstitutionUserType;
use App\Http\Controllers\Controller;
use App\Models\Classification;
use App\Models\ClassificationGroup;
use App\Models\ClassResultInfo;
use App\Models\Institution;
use App\Models\ResultCommentTemplate;
use App\Models\ResultSheetTemplate;
use App\Models\TermResult;
use App\Rules\ValidateExistsRule;
use App\Support\Audit\AcademicIntegrityActivityLogger;
use App\Support\Audit\ModelAudit;
use App\Support\SettingsHandler;
use App\Support\UITableFilters\ClassResultInfoUITableFilters;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;
use Inertia\Inertia;

class ClassResultInfoController extends Controller
{
  public function __construct()
  {
    $this->allowedRoles([
      InstitutionUserType::Admin,
      InstitutionUserType::Teacher
    ]);
  }

  public function index(Institution $institution, Request $request)
  {
    $query = ClassResultInfo::query()->select('class_result_info.*');
    ClassResultInfoUITableFilters::make($request->all(), $query)->filterQuery();

    return Inertia::render('institutions/courses/list-class-result-info', [
      'classificationGroups' => Classification::query()
        ->orderedByOrder()
        ->get(),
      'classResultInfo' => paginateFromRequest(
        $query
          ->with('academicSession', 'classification')
          ->latest('class_result_info.id')
      )
    ]);
  }

  public function calculate(Institution $institution, Request $request)
  {
    $data = $request->validate([
      'academic_session_id' => ['required', 'exists:academic_sessions,id'],
      'term' => ['required', new Enum(TermType::class)],
      'for_mid_term' => ['required', 'boolean'],
      'force_calculate_term_result' => ['required', 'boolean'],
      'classifications' => ['required', 'array', 'min:1'],
      'classifications.*' => [
        'required',
        new ValidateExistsRule(Classification::class)
      ]
    ]);

    $classificationQuery = Classification::query()
      ->whereIn('id', $data['classifications'])
      ->when(
        !currentInstitutionUser()->isAdmin(),
        fn($query) => $query->where(
          'form_teacher_id',
          currentInstitutionUser()->user_id
        )
      );

    $classifications = $classificationQuery->get();

    abort_unless(
      $classifications->count() === count($data['classifications']),
      403,
      'You can only calculate results for your own classes'
    );

    $classifications->each(function (Classification $classification) use (
      $data
    ) {
      ClassResultInfoAction::make()->calculate(
        classification: $classification,
        academicSessionId: $data['academic_session_id'],
        term: $data['term'],
        forMidTerm: $data['for_mid_term'],
        forceCalculateTermResult: $data['force_calculate_term_result']
      );
    });

    return $this->ok();
  }

  public function reCalculate(
    Institution $institution,
    ClassResultInfo $classResultInfo
  ) {
    $classResultInfo->loadMissing('classification');
    $this->ensureClassOwnership($classResultInfo->classification);
    ClassResultInfoAction::make()->reCalculate($classResultInfo);

    return $this->ok();
  }

  public function updateLock(
    Institution $institution,
    Request $request,
    ClassResultInfo $classResultInfo
  ) {
    $data = $request->validate([
      'is_locked' => ['required', 'boolean']
    ]);

    $classResultInfo->loadMissing('classification');
    $user = currentUser();
    abort_unless(
      currentInstitutionUser()->isAdmin() ||
        $classResultInfo->classification->form_teacher_id === $user->id,
      403,
      'You are not allowed to update this result lock'
    );

    $oldValue = (bool) $classResultInfo->is_locked;
    ModelAudit::withoutAuditingFor(ClassResultInfo::class, function () use (
      $classResultInfo,
      $data
    ) {
      $classResultInfo->update([
        'is_locked' => $data['is_locked']
      ]);
    });
    ClassResultInfo::clearResultLockCache();
    app(AcademicIntegrityActivityLogger::class)->resultLockChanged(
      $classResultInfo->fresh(['classification', 'academicSession']),
      $oldValue,
      (bool) $data['is_locked']
    );

    return $this->ok();
  }

  public function generateAiComments(
    Institution $institution,
    ClassResultInfo $classResultInfo,
    GenerateAiTermResultComments $generateAiTermResultComments
  ) {
    $classResultInfo->loadMissing('classification');
    $user = currentUser();
    abort_unless(
      currentInstitutionUser()->isAdmin() ||
        $classResultInfo->classification->form_teacher_id === $user->id,
      403,
      'You are not allowed to generate comments for this result'
    );

    $updatedCount = $generateAiTermResultComments->run($classResultInfo);

    return $this->ok(['updated_count' => $updatedCount]);
  }

  public function setNextTermResumptionDate(
    Institution $institution,
    Request $request,
    ?ClassificationGroup $classificationGroup = null
  ) {
    $data = $request->validate([
      'next_term_resumption_date' => ['required', 'date'],
      'term' => ['required', new Enum(TermType::class)],
      'academic_session_id' => ['required', 'integer'],
      'for_all_classes' => [
        'nullable',
        'boolean',
        Rule::requiredIf(empty($classificationGroup)),
        function ($attr, $value, $fail) use ($classificationGroup) {
          if (!$value && !$classificationGroup) {
            $fail(
              'You must supply a class group if date is not to be applied to all classes'
            );
          }
        }
      ]
    ]);

    $query = ClassResultInfo::query()
      ->select('class_result_info.*')
      ->when(
        $classificationGroup,
        fn($q) => $q
          ->join(
            'classifications',
            'classifications.id',
            'class_result_info.classification_id'
          )
          ->where(
            'classifications.classification_group_id',
            $classificationGroup->id
          )
      )
      ->where('for_mid_term', false)
      ->where('term', $data['term'])
      ->where('academic_session_id', $data['academic_session_id']);

    if (!currentInstitutionUser()->isAdmin()) {
      $query->whereHas(
        'classification',
        fn($classificationQuery) => $classificationQuery->where(
          'form_teacher_id',
          currentInstitutionUser()->user_id
        )
      );
    }

    abort_if(
      (clone $query)->get()->isEmpty(),
      403,
      'Results have not been recorded for this class in the specified term and session'
    );

    $query->update([
      'next_term_resumption_date' => $data['next_term_resumption_date']
    ]);

    return $this->ok();
  }

  public function downloadClassResult(
    Institution $institution,
    ClassResultInfo $classResultInfo
  ) {
    $classResultInfo->load('classification', 'academicSession');
    $this->ensureClassOwnership($classResultInfo->classification);
    $courseResults = $classResultInfo->courseResultsQuery()->get();

    $students = $classResultInfo
      ->courseResultsQuery()
      ->with('student.user')
      ->groupBy('student_id')
      ->get()
      ->map(fn($item) => $item->student);
    $courses = $classResultInfo
      ->courseResultsQuery()
      ->with('course')
      ->groupBy('course_id')
      ->get()
      ->map(fn($item) => $item->course);

    /** @var array<int, array<int, CourseResult>> $arr */
    $bySubjectsByStudents = [];
    foreach ($courseResults as $courseResult) {
      $bySubjectsByStudents[$courseResult->course_id][
        $courseResult->student_id
      ] = $courseResult;
    }

    $items = [];
    foreach ($students as $key => $student) {
      $courseResult = null;
      $item = [];
      foreach ($courses as $key => $course) {
        $courseResult =
          $bySubjectsByStudents[$course->id][$student->id] ?? null;
        $item[$course->code] = $courseResult?->result ?? '-';
      }
      if ($item) {
        $items[] = [
          'Student Id' => $student->code,
          'Name' => $student->user->full_name,
          ...$item
        ];
      }
    }

    abort_if(empty($items), 404, 'No results found');

    return (new GenericExport(
      $items,
      sanitizeFilename(
        "{$classResultInfo->classification->title}_{$classResultInfo->academicSession->title}-results.xlsx"
      )
    ))->download();
  }

  public function fetchClassResultSheets(
    Request $request,
    Institution $institution
  ) {
    $data = $request->validate([
      'classification' => ['required', 'integer'],
      'academicSession' => ['required', 'integer'],
      'term' => ['required', new Enum(TermType::class)],
      'forMidTerm' => ['nullable', 'boolean']
    ]);

    $classResultInfo = ClassResultInfo::query()
      ->where('classification_id', $data['classification'])
      ->where('academic_session_id', $data['academicSession'])
      ->where('term', $data['term'])
      ->where('for_mid_term', (bool) ($data['forMidTerm'] ?? false))
      ->first();

    abort_unless($classResultInfo, 404, 'Result not found');

    return $this->viewClassResultSheets($institution, $classResultInfo);
  }

  public function viewClassResultSheets(
    Institution $institution,
    ClassResultInfo $classResultInfo
  ) {
    $user = currentUser();
    abort_unless(
      currentInstitutionUser()->isAdmin() ||
        $classResultInfo->classification->form_teacher_id === $user->id,
      403,
      'You are not allowed to view this page'
    );
    $classResultInfo->load('classification', 'academicSession');

    $termResults = $classResultInfo
      ->termResultsQuery()
      ->with('student')
      ->get();

    abort_unless($termResults->count(), 404, 'Result not found');

    $arr = [];
    /** @var TermResult $termResult */
    foreach ($termResults as $key => $termResult) {
      if (!$termResult->isPublished()) {
        continue;
      }
      $viewData = GetViewResultSheetData::run(
        $institution,
        $termResult->student,
        $classResultInfo->classification,
        $classResultInfo->academicSession,
        $classResultInfo->term->value,
        $classResultInfo->for_mid_term
      );
      $viewData['signed_url'] = $termResult->signedUrl();
      $arr[] = $viewData;
    }

    $setting = SettingsHandler::makeFromRoute();
    $term = $classResultInfo->term->value;
    $divisionTemplateSlug = $classResultInfo->classification
      ->classDivisions()
      ->whereHas('resultSheetTemplate', function ($query) use ($term) {
        $query
          ->forResultType(ResultSheetType::FullTerm)
          ->availableForTerm($term);
      })
      ->value('result_template');
    $templateSlug =
      $divisionTemplateSlug ??
      $setting->getResultTemplate($term, (bool) $classResultInfo->for_mid_term);
    $resultTemplate = ResultSheetTemplate::query()
      ->forResultType(ResultSheetType::FullTerm)
      ->availableForTerm($term)
      ->where('slug', $templateSlug)
      ->firstOrFail();

    return inertia('institutions/result-sheets/class-result-sheets', [
      'classification' => $classResultInfo->classification,
      'academicSession' => $classResultInfo->academicSession,
      'term' => $classResultInfo->term,
      'forMidTerm' => $classResultInfo->for_mid_term,
      'results' => $arr,
      'resultTemplate' => $resultTemplate->slug
    ]);
  }

  public function recordEvaluations(
    Institution $institution,
    ClassResultInfo $classResultInfo
  ) {
    $classResultInfo->loadMissing('classification.classificationGroup');
    $classification = $classResultInfo->classification;
    $this->ensureClassOwnership($classification);

    $termResultsQuery = $classResultInfo
      ->termResultsQuery(
        fn($q) => $q->joinStudent()->orderByConfiguredUserName()
      )
      ->with('student.user');
    $termResults = $termResultsQuery->get();

    return inertia('institutions/students/record-class-students-evaluations', [
      'termResults' => $termResults,
      'classification' => $classification,
      'academicSession' => $classResultInfo->academicSession,
      'term' => $classResultInfo->term,
      'forMidTerm' => $classResultInfo->for_mid_term,
      'learningEvaluations' => $institution
        ->learningEvaluations()
        ->with('learningEvaluationDomain')
        ->orderBy('learning_evaluation_domain_id')
        ->get(),
      'resultCommentTemplate' => ResultCommentTemplate::getTemplate(
        $classResultInfo->classification_id,
        $classResultInfo->for_mid_term
      )
    ]);
  }

  public function recordComments(
    Institution $institution,
    ClassResultInfo $classResultInfo
  ) {
    $classResultInfo->loadMissing(
      'classification.classificationGroup',
      'academicSession'
    );
    $this->ensureClassOwnership($classResultInfo->classification);

    $termResults = TermResult::query()
      ->where('institution_id', $classResultInfo->institution_id)
      ->where('classification_id', $classResultInfo->classification_id)
      ->where('academic_session_id', $classResultInfo->academic_session_id)
      ->where('term', $classResultInfo->term)
      ->where('for_mid_term', $classResultInfo->for_mid_term)
      ->with('student.user')
      ->orderBy('student_id')
      ->get();

    return Inertia::render(
      'institutions/courses/record-class-result-comments',
      [
        'classResultInfo' => $classResultInfo,
        'termResults' => $termResults,
        'resultCommentTemplate' => ResultCommentTemplate::getTemplate(
          $classResultInfo->classification_id,
          $classResultInfo->for_mid_term
        )
      ]
    );
  }

  public function saveComments(
    Institution $institution,
    Request $request,
    ClassResultInfo $classResultInfo
  ) {
    $classResultInfo->loadMissing('classification');
    $this->ensureClassOwnership($classResultInfo->classification);

    $data = $request->validate([
      'comments' => ['required', 'array'],
      'comments.*.term_result_id' => ['required', 'integer'],
      'comments.*.teacher_comment' => ['nullable', 'string'],
      'comments.*.principal_comment' => ['nullable', 'string']
    ]);

    (new SaveClassResultComments())->run($classResultInfo, $data['comments']);

    return $this->ok();
  }

  public function sendResults(
    Institution $institution,
    ClassResultInfo $classResultInfo
  ) {
    $classResultInfo->load('classification', 'academicSession');
    $termResults = $classResultInfo
      ->termResultsQuery()
      ->with('student.user', 'student.guardian', 'academicSession')
      ->get();
    $user = currentUser();
    $institutionUser = currentInstitutionUser();
    abort_unless($termResults->count(), 404, 'Result not found');
    abort_unless(
      $institutionUser->isAdmin(),
      403,
      'You are not allowed to send results'
    );
    $res = (new SendTermResultToGuardians($institution, $user))->multiSend(
      $termResults
    );
    if ($res->isSuccessful()) {
      $classResultInfo->increment('whatsapp_message_count');
    }

    return $this->apiRes($res);
  }
}
