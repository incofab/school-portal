<?php

namespace App\Http\Controllers\Institutions\Results;

use App\Enums\ResultCommentTemplateType;
use App\Enums\ResultSheetType;
use App\Enums\TermType;
use App\Http\Controllers\Controller;
use App\Models\AcademicSession;
use App\Models\Assessment;
use App\Models\Classification;
use App\Models\ClassificationGroup;
use App\Models\ClassResultInfo;
use App\Models\Course;
use App\Models\CourseResult;
use App\Models\CourseResultInfo;
use App\Models\Institution;
use App\Models\ResultCommentTemplate;
use App\Models\ResultSheetTemplate;
use App\Models\SessionResult;
use App\Models\Student;
use App\Models\TermDetail;
use App\Models\TermResult;
use App\Models\User;
use App\Support\SettingsHandler;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;

class DummyResultSheetController extends Controller
{
  public function __invoke(Institution $institution, Request $request)
  {
    $data = $request->validate([
      'template' => ['required', Rule::exists('result_sheet_templates', 'slug')]
    ]);

    $template = ResultSheetTemplate::query()
      ->where('slug', $data['template'])
      ->firstOrFail();

    $institution->loadMissing('institutionSettings', 'institutionGroup');

    $settingsHandler = SettingsHandler::makeFromInstitution($institution);
    $academicSession = $this->academicSession($settingsHandler);
    $classification = $this->classification($institution);
    if ($template->result_type === ResultSheetType::Session->value) {
      return $this->sessionPreview(
        $institution,
        $template,
        $academicSession,
        $classification
      );
    }

    $term =
      $template->term ??
      $settingsHandler->getCurrentTerm(TermType::First->value);
    $forMidTerm = $template->result_type === ResultSheetType::MidTerm->value;
    $assessments = $this->assessments($term, $forMidTerm, $classification);
    $courses = $this->courses($institution);
    $courseResults = $this->courseResults(
      $institution,
      $classification,
      $academicSession,
      $term,
      $forMidTerm,
      $assessments,
      $courses
    );
    $average = round($courseResults->avg('result'), 2);
    $totalScore = round($courseResults->sum('result'), 2);
    $student = $this->student($classification);
    $termResult = $this->termResult(
      $institution,
      $student,
      $classification,
      $academicSession,
      $term,
      $forMidTerm,
      $totalScore,
      $average
    );
    $classResultInfo = $this->classResultInfo(
      $institution,
      $classification,
      $academicSession,
      $term,
      $forMidTerm,
      $courseResults->count(),
      $average
    );
    $termDetail = $this->termDetail(
      $institution,
      $academicSession,
      $term,
      $forMidTerm
    );
    $studentTitle =
      $classification->classificationGroup?->studentPossessiveTitle() ??
      ClassificationGroup::possessiveTitle(
        ClassificationGroup::singularizeTitle(
          ClassificationGroup::DEFAULT_STUDENT_TITLE
        )
      );

    $viewData = [
      'institution' => $institution,
      'courseResults' => $courseResults,
      'student' => $student,
      'classification' => $classification,
      'academicSession' => $academicSession,
      'term' => $term,
      'termResult' => $termResult,
      'classResultInfo' => $classResultInfo,
      'courseResultInfoData' => $this->courseResultInfoData(
        $institution,
        $classification,
        $academicSession,
        $term,
        $forMidTerm,
        $courseResults
      ),
      'subjectCumulativeAverages' => $this->subjectCumulativeAverages(
        $courseResults
      ),
      'subjectTermTotals' => $this->subjectTermTotals($courseResults),
      'termTotalsByTerm' => $this->termTotalsByTerm($totalScore, $average),
      'resultDetails' => [
        ['label' => "{$studentTitle} Total Score", 'value' => $totalScore],
        [
          'label' => 'Maximum Total Score',
          'value' => $courseResults->count() * 100
        ],
        ['label' => "{$studentTitle} Average Score", 'value' => $average],
        ['label' => 'Class Average Score', 'value' => $average - 3]
      ],
      'assessments' => $assessments,
      'resultCommentTemplate' => ResultCommentTemplate::getTemplate(
        $classification,
        $forMidTerm
      ),
      'termDetail' => $termDetail,
      'showExamResult' => $settingsHandler->shouldDisplayExamResults(
        $termDetail,
        $forMidTerm
      ),
      'learningEvaluations' => $institution
        ->learningEvaluations()
        ->with('learningEvaluationDomain')
        ->orderBy('learning_evaluation_domain_id')
        ->get(),
      'signed_url' => null
    ];

    return inertia($template->inertiaComponent(), $viewData);
  }

  private function sessionPreview(
    Institution $institution,
    ResultSheetTemplate $template,
    AcademicSession $academicSession,
    Classification $classification
  ) {
    $student = $this->student($classification);
    $termResultDetails = [];
    $termTotals = [];

    foreach (TermType::cases() as $termType) {
      $term = $termType->value;
      $assessments = $this->assessments($term, false, $classification);
      $courseResults = $this->courseResults(
        $institution,
        $classification,
        $academicSession,
        $term,
        false,
        $assessments,
        $this->courses($institution)
      );
      $average = round($courseResults->avg('result'), 2);
      $totalScore = round($courseResults->sum('result'), 2);
      $termResult = $this->termResult(
        $institution,
        $student,
        $classification,
        $academicSession,
        $term,
        false,
        $totalScore,
        $average
      );
      $termResultDetails[$term] = [
        'termResult' => $termResult,
        'courseResults' => $courseResults->keyBy('course_id'),
        'courseResultInfo' => $this->courseResultInfoData(
          $institution,
          $classification,
          $academicSession,
          $term,
          false,
          $courseResults
        )
      ];
      $termTotals[] = $totalScore;
    }

    $sessionResult = new SessionResult([
      'id' => 0,
      'institution_id' => $institution->id,
      'student_id' => $student->id,
      'classification_id' => $classification->id,
      'academic_session_id' => $academicSession->id,
      'result' => round(array_sum($termTotals), 2),
      'total_average' => round(array_sum($termTotals) / 3, 2),
      'average' => round(
        array_sum(
          array_map(
            fn(array $detail) => $detail['termResult']->average,
            $termResultDetails
          )
        ) / 3,
        2
      ),
      'position' => 3,
      'grade' => 'B',
      'remark' => 'Very Good'
    ]);
    $sessionResult->setRelation('student', $student);
    $sessionResult->setRelation('classification', $classification);
    $sessionResult->setRelation('academicSession', $academicSession);
    $sessionResult->setAttribute('academic_session', $academicSession);

    return inertia($template->inertiaComponent(), [
      'sessionResult' => $sessionResult,
      'termResultDetails' => $termResultDetails,
      'resultCommentTemplate' => ResultCommentTemplate::getTemplate(
        $classification,
        type: ResultCommentTemplateType::SessionResult
      )
    ]);
  }

  private function academicSession(
    SettingsHandler $settingsHandler
  ): AcademicSession {
    $academicSession = AcademicSession::query()->find(
      $settingsHandler->getCurrentAcademicSession(null)
    );

    return $academicSession ??
      new AcademicSession([
        'id' => 0,
        'title' => '2026/2027',
        'is_active' => true,
        'order_index' => 1
      ]);
  }

  private function classification(Institution $institution): Classification
  {
    $classification = Classification::query()
      ->where('institution_id', $institution->id)
      ->with('classificationGroup')
      ->oldest('id')
      ->first();

    if ($classification) {
      return $classification;
    }

    $classification = new Classification([
      'id' => 0,
      'institution_id' => $institution->id,
      'title' => 'Basic 5',
      'has_equal_subjects' => true
    ]);
    $classification->setRelation(
      'classificationGroup',
      new ClassificationGroup(ClassificationGroup::titleFallbacks())
    );

    return $classification;
  }

  /** @return Collection<int, Assessment> */
  private function assessments(
    string $term,
    bool $forMidTerm,
    Classification $classification
  ): Collection {
    $assessments = Assessment::getAssessments(
      $term,
      $forMidTerm,
      $classification
    );
    if ($assessments->isNotEmpty()) {
      return $assessments->values();
    }

    return collect([
      $this->dummyAssessment(1, 'first_ca', 20),
      $this->dummyAssessment(2, 'second_ca', 20)
    ]);
  }

  private function dummyAssessment(
    int $id,
    string $rawTitle,
    int $max
  ): Assessment {
    $assessment = new Assessment();
    $assessment->setRawAttributes(
      ['id' => $id, 'title' => $rawTitle, 'max' => $max],
      true
    );

    return $assessment;
  }

  /** @return Collection<int, Course> */
  private function courses(Institution $institution): Collection
  {
    $courses = Course::query()
      ->where('institution_id', $institution->id)
      ->orderedByCourseOrder()
      ->limit(14)
      ->get();

    $fallbackTitles = collect([
      'Mathematics',
      'English Language',
      'Basic Science',
      'Social Studies',
      'Civic Education',
      'Computer Studies',
      'Agricultural Science',
      'Creative Arts',
      'Business Studies',
      'Physical Education',
      'French',
      'Literature',
      'Economics',
      'Geography'
    ]);

    $nextId = 100000;
    while ($courses->count() < 10) {
      $title = $fallbackTitles
        ->reject(fn(string $fallback) => $courses->contains('title', $fallback))
        ->first();
      if (!$title) {
        break;
      }

      $course = new Course();
      $course->setRawAttributes(
        [
          'id' => $nextId++,
          'institution_id' => $institution->id,
          'title' => $title,
          'code' => (string) str($title)
            ->upper()
            ->replace(' ', '')
            ->substr(0, 4)
        ],
        true
      );

      $courses->push($course);
    }

    return $courses->take(14)->values();
  }

  private function student(Classification $classification): Student
  {
    $user = new User([
      'id' => 0,
      'first_name' => 'Amina',
      'other_names' => 'Demo',
      'last_name' => 'Bello',
      'gender' => 'female',
      'email' => 'dummy.student@example.test'
    ]);

    $student = new Student([
      'id' => 0,
      'user_id' => 0,
      'classification_id' => $classification->id,
      'code' => 'DEMO/001'
    ]);
    $student->setRelation('user', $user);
    $student->setRelation('classification', $classification);

    return $student;
  }

  private function termResult(
    Institution $institution,
    Student $student,
    Classification $classification,
    AcademicSession $academicSession,
    string $term,
    bool $forMidTerm,
    float $totalScore,
    float $average
  ): TermResult {
    $termResult = new TermResult([
      'id' => 0,
      'institution_id' => $institution->id,
      'student_id' => $student->id,
      'classification_id' => $classification->id,
      'academic_session_id' => $academicSession->id,
      'term' => $term,
      'for_mid_term' => $forMidTerm,
      'total_score' => $totalScore,
      'average' => $average,
      'position' => 3,
      'class_group_position' => 5,
      'teacher_comment' =>
        'A consistent performance with room for steady growth.',
      'principal_comment' => 'A pleasing result. Keep working hard.',
      'height' => '1.42m',
      'weight' => '36kg',
      'attendance_count' => 58,
      'is_activated' => true
    ]);
    $termResult->setRelation('classification', $classification);
    $termResult->setRelation('institution', $institution);
    $termResult->setRelation('student', $student);
    $termResult->setRelation('academicSession', $academicSession);

    return $termResult;
  }

  private function classResultInfo(
    Institution $institution,
    Classification $classification,
    AcademicSession $academicSession,
    string $term,
    bool $forMidTerm,
    int $courseCount,
    float $average
  ): ClassResultInfo {
    return new ClassResultInfo([
      'id' => 0,
      'institution_id' => $institution->id,
      'classification_id' => $classification->id,
      'academic_session_id' => $academicSession->id,
      'term' => $term,
      'for_mid_term' => $forMidTerm,
      'num_of_students' => 32,
      'num_of_courses' => $courseCount,
      'total_score' => $average * $courseCount,
      'average' => round($average - 3, 2),
      'max_score' => 94,
      'min_score' => 42,
      'max_obtainable_score' => $courseCount * 100,
      'next_term_resumption_date' => now()
        ->addWeeks(5)
        ->toDateString()
    ]);
  }

  private function termDetail(
    Institution $institution,
    AcademicSession $academicSession,
    string $term,
    bool $forMidTerm
  ): TermDetail {
    return TermDetail::query()
      ->where('institution_id', $institution->id)
      ->where('academic_session_id', $academicSession->id)
      ->where('term', $term)
      ->where('for_mid_term', $forMidTerm)
      ->first() ??
      new TermDetail([
        'institution_id' => $institution->id,
        'academic_session_id' => $academicSession->id,
        'term' => $term,
        'for_mid_term' => $forMidTerm,
        'start_date' => now()
          ->subWeeks(11)
          ->toDateString(),
        'end_date' => now()->toDateString(),
        'next_term_resumption_date' => now()
          ->addWeeks(5)
          ->toDateString()
      ]);
  }

  /**
   * @param  Collection<int, Assessment>  $assessments
   * @param  Collection<int, Course>  $courses
   * @return Collection<int, CourseResult>
   */
  private function courseResults(
    Institution $institution,
    Classification $classification,
    AcademicSession $academicSession,
    string $term,
    bool $forMidTerm,
    Collection $assessments,
    Collection $courses
  ): Collection {
    return $courses
      ->values()
      ->map(function (Course $course, int $index) use (
        $institution,
        $classification,
        $academicSession,
        $term,
        $forMidTerm,
        $assessments
      ) {
        $assessmentValues = [];
        foreach ($assessments as $assessment) {
          $assessmentValues[$assessment->raw_title] = rand(
            max(1, (int) floor($assessment->max * 0.55)),
            max(1, (int) $assessment->max)
          );
        }

        $assessmentTotal = array_sum($assessmentValues);
        $exam = rand(35, 58);
        $result = min(100, $assessmentTotal + $exam);
        $courseResult = new CourseResult([
          'id' => $index + 1,
          'institution_id' => $institution->id,
          'course_id' => $course->id,
          'classification_id' => $classification->id,
          'academic_session_id' => $academicSession->id,
          'student_id' => 0,
          'term' => $term,
          'for_mid_term' => $forMidTerm,
          'assessment_values' => $assessmentValues,
          'exam' => $exam,
          'result' => $result,
          'grade' => $result >= 70 ? 'A' : ($result >= 60 ? 'B' : 'C'),
          'position' => ($index % 5) + 1
        ]);
        $courseResult->setRelation('course', $course);

        return $courseResult;
      });
  }

  /**
   * @param  Collection<int, CourseResult>  $courseResults
   * @return array<int, CourseResultInfo>
   */
  private function courseResultInfoData(
    Institution $institution,
    Classification $classification,
    AcademicSession $academicSession,
    string $term,
    bool $forMidTerm,
    Collection $courseResults
  ): array {
    $data = [];

    foreach ($courseResults as $courseResult) {
      $data[$courseResult->course_id] = new CourseResultInfo([
        'id' => $courseResult->course_id,
        'institution_id' => $institution->id,
        'course_id' => $courseResult->course_id,
        'classification_id' => $classification->id,
        'academic_session_id' => $academicSession->id,
        'term' => $term,
        'for_mid_term' => $forMidTerm,
        'num_of_students' => 32,
        'total_score' => $courseResult->result * 32,
        'average' => max(35, $courseResult->result - rand(2, 9)),
        'min_score' => max(20, $courseResult->result - rand(18, 35)),
        'max_score' => min(100, $courseResult->result + rand(4, 13)),
        'max_obtainable_score' => 100
      ]);
    }

    return $data;
  }

  /**
   * @param  Collection<int, CourseResult>  $courseResults
   * @return array<int, float>
   */
  private function subjectCumulativeAverages(Collection $courseResults): array
  {
    $data = [];

    foreach ($courseResults as $courseResult) {
      $data[$courseResult->course_id] = round($courseResult->result, 2);
    }

    return $data;
  }

  /**
   * @param  Collection<int, CourseResult>  $courseResults
   * @return array<int, array{first: float, second: float, third: float}>
   */
  private function subjectTermTotals(Collection $courseResults): array
  {
    $data = [];

    foreach ($courseResults as $courseResult) {
      $third = round($courseResult->result, 2);
      $data[$courseResult->course_id] = [
        'first' => max(35, $third - rand(8, 16)),
        'second' => max(35, $third - rand(3, 10)),
        'third' => $third
      ];
    }

    return $data;
  }

  /**
   * @return array<string, array{total_score: float, average: float}>
   */
  private function termTotalsByTerm(float $totalScore, float $average): array
  {
    return [
      TermType::First->value => [
        'total_score' => max(0, $totalScore - rand(30, 60)),
        'average' => max(0, $average - rand(3, 8))
      ],
      TermType::Second->value => [
        'total_score' => max(0, $totalScore - rand(10, 30)),
        'average' => max(0, $average - rand(1, 5))
      ],
      TermType::Third->value => [
        'total_score' => $totalScore,
        'average' => $average
      ]
    ];
  }
}
