<?php

use App\Casts\TrimDecimal;
use App\Enums\ExamStatus;
use App\Models\Event;
use App\Models\Exam;
use App\Models\ExamCourseable;
use App\Models\ExamQuestionAttempt;
use App\Models\Institution;
use App\Models\Question;
use App\Models\Student;
use App\Models\TheoryQuestion;
use App\Support\ExamHandler;

use function PHPUnit\Framework\assertFalse;
use function PHPUnit\Framework\assertTrue;

beforeEach(function () {
  $this->institution = Institution::factory()->create();
  $this->event = Event::factory()
    ->institution($this->institution)
    ->started()
    ->eventCourseables(2)
    ->create();
  $this->eventCourseables = $this->event->eventCourseables;
  $this->student = Student::factory()
    ->withInstitution($this->institution)
    ->create();

  $this->exam = Exam::factory()
    ->started()
    ->examable($this->student)
    ->event($this->event)
    ->create(['num_of_questions' => 5]);
  $this->examCourseable = ExamCourseable::factory()
    ->exam($this->exam)
    ->courseable($this->eventCourseables->first()->courseable)
    ->create(['num_of_questions' => 5]);
  $this->examHandler = ExamHandler::make($this->exam);
});

it('ensures that exam can start only when conditions are met', function () {
  $notStartedEventExam = Exam::factory()
    ->started()
    ->event(
      Event::factory()
        ->notStarted()
        ->create()
    )
    ->create();
  $startedEventExam = Exam::factory()
    ->started()
    ->event(
      Event::factory()
        ->started()
        ->create()
    )
    ->create();
  $endedEventExam = Exam::factory()
    ->started()
    ->event(
      Event::factory()
        ->ended()
        ->create()
    )
    ->create();

  $startedExam = Exam::factory()
    ->started()
    ->event($this->event)
    ->create();

  $pausedExam = Exam::factory()
    ->paused()
    ->event($this->event)
    ->create();
  $endedExam = Exam::factory()
    ->ended()
    ->event($this->event)
    ->create();

  assertTrue(ExamHandler::make($startedExam)->canRun());
  assertTrue(ExamHandler::make($pausedExam)->canRun());
  assertFalse(ExamHandler::make($endedExam)->canRun());

  assertTrue(ExamHandler::make($startedEventExam)->canRun());
  assertFalse(ExamHandler::make($notStartedEventExam)->canRun());
  assertFalse(ExamHandler::make($endedEventExam)->canRun());
});

it('prevents starting an exam after its event end time', function () {
  $expiredEvent = Event::factory()
    ->institution($this->institution)
    ->started()
    ->create(['expires_at' => now()->subMinute()]);
  $pendingExam = Exam::factory()
    ->event($expiredEvent)
    ->create();

  assertFalse(ExamHandler::make($pendingExam)->canRun());

  expect(fn() => ExamHandler::make($pendingExam)->startExam())->toThrow(
    Symfony\Component\HttpKernel\Exception\HttpException::class
  );
});

it('can end an exam', function () {
  $this->exam->update([
    'status' => ExamStatus::Active,
    'end_time' => now()->addMinutes(10)
  ]);
  $questions = Question::factory(2)
    ->courseable($this->examCourseable->courseable)
    ->create();
  $studentAttempts = $questions
    ->mapWithKeys(fn($item) => [$item->id => $item->answer])
    ->toArray();
  $questions->each(
    fn($question) => ExamQuestionAttempt::query()->create([
      'exam_id' => $this->exam->id,
      'institution_id' => $this->institution->id,
      'questionable_type' => $question->getMorphClass(),
      'questionable_id' => $question->id,
      'answer' => $question->answer,
      'is_answered' => true,
      'answered_at' => now()
    ])
  );
  $this->examHandler->endExam();

  expect($this->exam->status)->toBe(ExamStatus::Ended);
  expect($this->exam->pause_time)->toBeNull();
  expect($this->exam->end_time)->toBeNull();
  expect($this->exam->time_remaining)->toBe(floatval(0));
  expect($this->exam->score)->toBe(floatval(2));
  expect($this->exam->num_of_questions)->toBe(2);
  expect($this->exam->attempts->toArray())->toEqual($studentAttempts);
});

it(
  'includes theory questions in exam question totals without auto scoring them',
  function () {
    $this->exam->update([
      'status' => ExamStatus::Active,
      'end_time' => now()->addMinutes(10)
    ]);
    $questions = Question::factory(2)
      ->courseable($this->examCourseable->courseable)
      ->create();
    $theoryQuestions = TheoryQuestion::factory(3)
      ->courseable($this->examCourseable->courseable)
      ->create();
    $studentAttempts =
      $questions
        ->mapWithKeys(fn($item) => [$item->id => $item->answer])
        ->toArray() +
      $theoryQuestions
        ->mapWithKeys(fn($item) => ["theory-{$item->id}" => 'Essay answer'])
        ->toArray();
    $questions->each(
      fn($question) => ExamQuestionAttempt::query()->create([
        'exam_id' => $this->exam->id,
        'institution_id' => $this->institution->id,
        'questionable_type' => $question->getMorphClass(),
        'questionable_id' => $question->id,
        'answer' => $question->answer,
        'is_answered' => true,
        'answered_at' => now()
      ])
    );
    $theoryQuestions->each(
      fn($question) => ExamQuestionAttempt::query()->create([
        'exam_id' => $this->exam->id,
        'institution_id' => $this->institution->id,
        'questionable_type' => $question->getMorphClass(),
        'questionable_id' => $question->id,
        'answer' => 'Essay answer',
        'is_answered' => true,
        'answered_at' => now()
      ])
    );
    $this->examHandler->endExam();

    expect($this->exam->score)->toBe(floatval(2));
    expect($this->exam->num_of_questions)->toBe(5);
    expect($this->examCourseable->refresh()->num_of_questions)->toBe(2);
    expect($this->examCourseable->theory_num_of_questions)->toBe(3);
    expect($this->examCourseable->theory_score)->toBe(0);
    expect($this->examCourseable->theory_max_score)->toBe(
      trimDecimal($theoryQuestions->sum('marks'))
    );
    expect($this->examCourseable->theory_evaluated)->toBeFalse();
    expect($this->exam->attempts->toArray())->toEqual($studentAttempts);
  }
);

it('can re-evaluate an already ended exam', function () {
  $this->exam->update(['status' => ExamStatus::Ended]);
  $this->examHandler->endExam(true);

  expect($this->exam->status)->toBe(ExamStatus::Ended);
  expect($this->exam->pause_time)->toBeNull();
  expect($this->exam->end_time)->toBeNull();
  expect($this->exam->time_remaining)->toBe(floatval(0));
});
