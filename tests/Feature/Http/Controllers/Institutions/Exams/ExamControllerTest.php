<?php

use App\Enums\ExamStatus;
use App\Models\Event;
use App\Models\EventCourseable;
use App\Models\Exam;
use App\Models\Institution;
use App\Models\Student;
use App\Models\User;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\assertDatabaseHas;
use function Pest\Laravel\assertDatabaseMissing;

beforeEach(function () {
  $this->institution = Institution::factory()->create();
  $this->event = Event::factory()
    ->institution($this->institution)
    ->create();
  $this->admin = User::factory()
    ->admin($this->institution)
    ->create();
  $this->student = Student::factory()
    ->withInstitution($this->institution)
    ->create()->user;
});

it('only allows admins to access the controller', function () {
  // Attempt to access the controller as a non-admin
  actingAs($this->student)
    ->getJson(instRoute('exams.index', [$this->event], $this->institution))
    ->assertStatus(403);

  // Attempt to access the controller as an admin
  actingAs($this->admin)
    ->getJson(instRoute('exams.index', [$this->event], $this->institution))
    ->assertStatus(200);
});

it('displays the create exam form', function () {
  actingAs($this->student)
    ->getJson(instRoute('exams.create', [$this->event], $this->institution))
    ->assertStatus(400);

  EventCourseable::factory()
    ->count($this->event->num_of_subjects)
    ->event($this->event)
    ->create();

  $res = actingAs($this->student)->getJson(
    instRoute('exams.create', [$this->event], $this->institution)
  );
  if ($this->event->eventCourseables->count() == 1) {
    $res->assertRedirect();
  } else {
    $res->assertOk();
  }
});

it('deletes an exam', function () {
  $exam = Exam::factory()
    ->event($this->event)
    ->create();
  // Create an event (if needed)
  actingAs($this->admin)
    ->deleteJson(instRoute('exams.destroy', [$exam], $this->institution))
    ->assertStatus(200);
  assertDatabaseMissing('exams', ['id' => $exam->id]);
});

it('ends an individual unfinished exam through the normal scoring flow', function () {
  $exam = Exam::factory()->event($this->event)->create([
    'status' => ExamStatus::Active
  ]);

  actingAs($this->admin)
    ->postJson(
      instRoute('exams.end', [$this->event, $exam], $this->institution)
    )
    ->assertOk();

  assertDatabaseHas('exams', [
    'id' => $exam->id,
    'status' => ExamStatus::Ended->value
  ]);
});

it('does not allow ending an exam through a different event', function () {
  $exam = Exam::factory()->event($this->event)->create();
  $otherEvent = Event::factory()->institution($this->institution)->create();

  actingAs($this->admin)
    ->postJson(
      instRoute('exams.end', [$otherEvent, $exam], $this->institution)
    )
    ->assertNotFound();
});

it('stores a new exam and exam courseables', function () {
  $eventCourseables = EventCourseable::factory()
    ->count($this->event->num_of_subjects)
    ->event($this->event)
    ->create();
    
  $data = Exam::factory()
    ->event($this->event)
    ->make()
    ->toArray();

  actingAs($this->student)
    ->postJson(instRoute('exams.store', [$this->event], $this->institution), [
      ...$data,
      'courseables' => $eventCourseables
        ->map(
          fn($item) => [
            'courseable_id' => $item->courseable->id,
            'courseable_type' => $item->courseable->getMorphClass()
          ]
        )
        ->toArray()
    ])
    ->assertStatus(200);

  $exam = Exam::where([
    'examable_id' => $data['examable_id'],
    'examable_type' => $data['examable_type']
  ])->first();

  assertDatabaseHas(
    'exams',
    collect($data)
      ->only('event_id', 'examable_id', 'examable_type')
      ->toArray()
  );

  $eventCourseables->map(
    fn($item) => assertDatabaseHas('exam_courseables', [
      'exam_id' => $exam->id,
      'courseable_type' => $item->courseable->getMorphClass(),
      'courseable_id' => $item->courseable->id
    ])
  );
});
