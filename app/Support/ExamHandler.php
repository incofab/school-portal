<?php

namespace App\Support;

use App\Enums\EventStatus;
use App\Enums\ExamStatus;
use App\Models\Exam;
use App\Models\ExamCourseable;
use App\Support\Audit\AcademicIntegrityActivityLogger;
use App\Support\Audit\ModelAudit;
use DB;

class ExamHandler
{
  public function __construct(private Exam $exam)
  {
  }

  public static function make(Exam $exam)
  {
    return new self($exam);
  }

  public function canRun(bool $canAbort = true)
  {
    if (!$this->isEventActive()) {
      return false;
    }
    if ($this->isPending()) {
      return true;
    }
    if ($this->isPaused()) {
      return true;
    }
    if ($this->isEnded()) {
      return false;
    }

    // Getting her means its active
    if ($this->hasSomeTimeRemaining()) {
      return true;
    }
    if ($canAbort) {
      $this->endAndAbort('Time Elapsed');
    }

    return false;
  }

  public function startExam()
  {
    if (!$this->canRun()) {
      abort(401, 'Exam cannot be started');

      return;
    }

    if ($this->isStarted()) {
      return $this;
    }

    $duration = $this->isPaused()
      ? $this->exam->time_remaining
      : $this->exam->event->getDurationInSeconds(); // gets the duration in seconds

    ModelAudit::withoutAuditingFor(Exam::class, function () use ($duration) {
      $this->exam
        ->fill([
          'start_time' => $this->exam->start_time ?? now(), // Maintain original start_time
          'pause_time' => null,
          'end_time' => now()->addSeconds(floatval($duration)),
          'time_remaining' => null,
          'status' => ExamStatus::Active
        ])
        ->save();
    });

    app(AcademicIntegrityActivityLogger::class)->examStarted($this->exam);

    return $this;
  }

  public function pauseExam()
  {
    if ($this->isEnded() || $this->isPaused()) {
      return;
    }

    if (!$this->hasSomeTimeRemaining()) {
      $this->endAndAbort('Time has elapsed');

      return;
    }

    $timeRemaining = now()->diffInSeconds($this->exam->end_time, true);

    $this->exam
      ->fill([
        'pause_time' => now(),
        'end_time' => null,
        'time_remaining' => $timeRemaining,
        'status' => ExamStatus::Paused
      ])
      ->save();
  }

  public function endExam(bool $reEvaluate = false)
  {
    if ($this->isEnded() && !$reEvaluate) {
      return;
    }
    $this->exam->examCourseables;
    $totalScore = 0;
    $totalTheoryScore = 0;
    $totalTheoryMaxScore = 0;
    $totalNumOfQuestions = 0;
    DB::beginTransaction();
    /** @var ExamCourseable $examCourseable */
    foreach ($this->exam->examCourseables as $key => $examCourseable) {
      $questions = $examCourseable->courseable->questions()->get();
      $theoryQuestions = $examCourseable->courseable->theoryQuestions()->get();
      $objectiveAttempts = $this->exam
        ->questionAttempts()
        ->where(
          'questionable_type',
          (new \App\Models\Question())->getMorphClass()
        )
        ->whereIn('questionable_id', $questions->pluck('id'))
        ->pluck('answer', 'questionable_id');
      $score = $questions->reduce(
        fn($carry, $question) => $carry +
          ($objectiveAttempts->get($question->id) === $question->answer
            ? 1
            : 0),
        0
      );
      $numOfQuestions = $questions->count();
      $theoryNumOfQuestions = $theoryQuestions->count();
      $theoryMaxScore = $theoryQuestions->sum('marks');
      $theoryScore =
        $theoryNumOfQuestions > 0 && $examCourseable->theory_evaluated
          ? $examCourseable->theory_score
          : 0;

      ModelAudit::withoutAuditingFor(ExamCourseable::class, function () use (
        $examCourseable,
        $score,
        $numOfQuestions,
        $theoryScore,
        $theoryMaxScore,
        $theoryNumOfQuestions
      ) {
        $examCourseable
          ->fill([
            'score' => $score,
            'num_of_questions' => $numOfQuestions,
            'theory_score' => $theoryScore,
            'theory_max_score' => $theoryMaxScore,
            'theory_num_of_questions' => $theoryNumOfQuestions,
            'theory_evaluated' =>
              $theoryNumOfQuestions === 0
                ? true
                : $examCourseable->theory_evaluated
          ])
          ->save();
      });
      $totalScore += $score;
      $totalTheoryScore += $theoryScore;
      $totalTheoryMaxScore += $theoryMaxScore;
      $totalNumOfQuestions += $numOfQuestions + $theoryNumOfQuestions;
    }

    $this->exam->load('examCourseables');
    ModelAudit::withoutAuditingFor(Exam::class, function () use (
      $totalScore,
      $totalTheoryScore,
      $totalTheoryMaxScore,
      $totalNumOfQuestions
    ) {
      $this->exam
        ->fill([
          'pause_time' => null,
          'end_time' => null,
          'time_remaining' => 0,
          'status' => ExamStatus::Ended,
          'submitted_at' => $this->exam->submitted_at ?? now(),
          'last_activity_at' => now(),
          'score' => $totalScore,
          'theory_score' => $totalTheoryScore,
          'theory_max_score' => $totalTheoryMaxScore,
          'num_of_questions' => $totalNumOfQuestions,
          'theory_evaluated' => !$this->exam->examCourseables->contains(
            fn(
              ExamCourseable $courseable
            ) => $courseable->theory_num_of_questions > 0 &&
              !$courseable->theory_evaluated
          ),
          'attempts' => $this->exam
            ->questionAttempts()
            ->get(['questionable_type', 'questionable_id', 'answer'])
            ->mapWithKeys(
              fn($attempt) => [
                $attempt->questionable_type ===
                (new \App\Models\TheoryQuestion())->getMorphClass()
                  ? 'theory-' . $attempt->questionable_id
                  : $attempt->questionable_id => $attempt->answer
              ]
            )
            ->toArray()
        ])
        ->save();
    });
    // $examAttemptFileHandler->deleteExamFile();
    DB::commit();

    app(AcademicIntegrityActivityLogger::class)->examSubmitted(
      $this->exam,
      $reEvaluate
    );
  }

  public function endAndAbort($reason = null)
  {
    $this->endExam();
    abort(401, $reason ?? 'Exam has ended');
  }

  public function hasSomeTimeRemaining()
  {
    $timeRemaining = $this->getTimeRemaining();

    return $timeRemaining > 5;
  }

  public function getTimeRemaining()
  {
    return now()->diffInSeconds($this->exam->end_time, false);
  }

  public function isPending()
  {
    return $this->exam->status === ExamStatus::Pending;
  }

  public function isPaused()
  {
    return $this->exam->status === ExamStatus::Paused;
  }

  public function isStarted()
  {
    return $this->exam->status === ExamStatus::Active;
  }

  public function isEnded()
  {
    return $this->exam->status === ExamStatus::Ended;
  }

  public function isEventActive()
  {
    $event = $this->exam->event;
    if ($event->status === EventStatus::Ended) {
      return false;
    }
    if (!$event->starts_at) {
      return !$event->expires_at || $event->expires_at->isFuture();
    }

    return $event->starts_at->lessThanOrEqualTo(now()) &&
      (!$event->expires_at || $event->expires_at->isFuture());
  }
}
