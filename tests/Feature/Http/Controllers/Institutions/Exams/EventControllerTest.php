<?php

use App\Enums\ExamStatus;
use App\Enums\TermType;
use App\Models\AcademicSession;
use App\Models\ClassDivision;
use App\Models\CourseSession;
use App\Models\Event;
use App\Models\Exam;
use App\Models\Institution;
use App\Models\Student;
use App\Models\User;
use Inertia\Testing\AssertableInertia;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\assertDatabaseHas;
use function Pest\Laravel\assertDatabaseMissing;

beforeEach(function () {
  $this->institution = Institution::factory()->create();
  $this->admin = User::factory()
    ->admin($this->institution)
    ->create();
  $this->nonAdminUser = User::factory()
    ->student($this->institution)
    ->create();
});

it('only allows admins to access the controller', function () {
  actingAs($this->admin)
    ->get(instRoute('events.index', [], $this->institution))
    ->assertStatus(200);
});

it('displays the create event form', function () {
  actingAs($this->admin)
    ->get(instRoute('events.create', [], $this->institution))
    ->assertStatus(200);
});

it('displays the offline cbt setup guide for staff', function () {
  actingAs($this->admin)
    ->get(instRoute('events.offline-cbt.setup-guide', [], $this->institution))
    ->assertInertia(
      fn(AssertableInertia $page) => $page
        ->component('institutions/exams/offline-cbt-setup-guide')
        ->where('videoUrl', 'https://www.youtube.com/watch?v=RpbM29SH9Q0')
        ->where('downloadUrl', route('download-offline-cbt-app'))
    );
});

it('prevents students from viewing the offline cbt setup guide', function () {
  actingAs($this->nonAdminUser)
    ->get(instRoute('events.offline-cbt.setup-guide', [], $this->institution))
    ->assertForbidden();
});

it('deletes an event', function () {
  $event = Event::factory()
    ->institution($this->institution)
    ->create();
  // Create an event (if needed)
  actingAs($this->admin)
    ->delete(
      instRoute(
        'events.destroy',
        [
          'event' => $event
        ],
        $this->institution
      )
    )
    ->assertStatus(200);
  assertDatabaseMissing('events', ['id' => $event->id]);
});

it('ends all unfinished exams for an event and leaves ended exams alone', function () {
  $event = Event::factory()->institution($this->institution)->create();
  $activeExam = Exam::factory()->event($event)->create([
    'status' => ExamStatus::Active
  ]);
  $pendingExam = Exam::factory()->event($event)->create([
    'status' => ExamStatus::Pending
  ]);
  $endedExam = Exam::factory()->event($event)->create([
    'status' => ExamStatus::Ended
  ]);

  actingAs($this->admin)
    ->postJson(
      instRoute('events.end-exams', [$event], $this->institution)
    )
    ->assertOk();

  foreach ([$activeExam, $pendingExam, $endedExam] as $exam) {
    assertDatabaseHas('exams', [
      'id' => $exam->id,
      'status' => ExamStatus::Ended->value
    ]);
  }
});

it('prevents students from ending event exams', function () {
  $event = Event::factory()->institution($this->institution)->create();

  actingAs($this->nonAdminUser)
    ->postJson(
      instRoute('events.end-exams', [$event], $this->institution)
    )
    ->assertForbidden();
});

it('stores a new event', function () {
  $data = Event::factory()
    ->institution($this->institution)
    ->make()
    ->toArray();
  $data = collect($data)
    ->except('code')
    ->toArray();

  actingAs($this->admin)
    ->post(instRoute('events.store', [], $this->institution), $data)
    ->assertStatus(200);
  assertDatabaseHas('events', [...$data, 'duration' => $data['duration'] * 60]);
});

it('stores an optional event end time', function () {
  $data = Event::factory()
    ->institution($this->institution)
    ->make([
      'starts_at' => now()->addHour(),
      'expires_at' => now()->addHours(3)
    ])
    ->toArray();
  $data = collect($data)
    ->except('code')
    ->toArray();

  actingAs($this->admin)
    ->post(instRoute('events.store', [], $this->institution), $data)
    ->assertOk();

  assertDatabaseHas('events', [
    'title' => $data['title'],
    'expires_at' => $data['expires_at']
  ]);
});

it('requires an event end time to be after its start time', function () {
  $data = Event::factory()
    ->institution($this->institution)
    ->make([
      'starts_at' => now()->addHours(2),
      'expires_at' => now()->addHour()
    ])
    ->toArray();

  actingAs($this->admin)
    ->post(
      instRoute('events.store', [], $this->institution),
      collect($data)
        ->except('code')
        ->toArray()
    )
    ->assertSessionHasErrors('expires_at');
});

it('stores a new event and event courseables', function () {
  $event = Event::factory()
    ->institution($this->institution)
    ->make()
    ->toArray();
  $courseSession = CourseSession::factory()
    ->institution($this->institution)
    ->create();

  $data = collect($event)
    ->except('code')
    ->toArray();
  $eventCourseables = [
    [
      'courseable_id' => $courseSession->id,
      'courseable_type' => $courseSession->getMorphClass()
    ]
  ];

  actingAs($this->admin)
    ->post(instRoute('events.store', [], $this->institution), [
      ...$data,
      'event_courseables' => $eventCourseables
    ])
    ->assertStatus(200);
  assertDatabaseHas('events', [...$data, 'duration' => $data['duration'] * 60]);
  assertDatabaseHas('event_courseables', [...$eventCourseables[0]]);
});

it(
  'stores an event academic context, section, and alphanumeric week number',
  function () {
    $academicSession = AcademicSession::factory()->create();
    $classDivision = ClassDivision::factory()
      ->withInstitution($this->institution)
      ->create();
    $data = Event::factory()
      ->institution($this->institution)
      ->make()
      ->toArray();
    $data = [
      ...collect($data)
        ->except('code')
        ->toArray(),
      'academic_session_id' => $academicSession->id,
      'term' => TermType::First->value,
      'class_division_id' => $classDivision->id,
      'week_number' => '1A1B'
    ];

    actingAs($this->admin)
      ->post(instRoute('events.store', [], $this->institution), $data)
      ->assertStatus(200);

    assertDatabaseHas('events', [
      'academic_session_id' => $academicSession->id,
      'term' => TermType::First->value,
      'class_division_id' => $classDivision->id,
      'week_number' => '1A1B'
    ]);
  }
);

it('limits section-specific events to students in that section', function () {
  $student = Student::factory()
    ->withInstitution($this->institution)
    ->create();
  $matchingSection = ClassDivision::factory()
    ->withInstitution($this->institution)
    ->create();
  $otherSection = ClassDivision::factory()
    ->withInstitution($this->institution)
    ->create();
  $matchingSection->classifications()->attach($student->classification_id);

  $matchingEvent = Event::factory()
    ->institution($this->institution)
    ->create([
      'class_division_id' => $matchingSection->id,
      'classification_id' => null,
      'classification_group_id' => null
    ]);
  $otherEvent = Event::factory()
    ->institution($this->institution)
    ->create([
      'class_division_id' => $otherSection->id,
      'classification_id' => null,
      'classification_group_id' => null
    ]);

  $visibleEventIds = Event::query()
    ->whereKey([$matchingEvent->id, $otherEvent->id])
    ->forStudent($student->load('classification'))
    ->pluck('id');

  expect($visibleEventIds)->toHaveCount(1);
  expect($visibleEventIds->first())->toBe($matchingEvent->id);
});

it('updates an event', function () {
  $event = Event::factory()
    ->institution($this->institution)
    ->create();

  $data = Event::factory()
    ->institution($this->institution)
    ->make()
    ->toArray();
  $data = collect($data)
    ->except('code')
    ->toArray();

  actingAs($this->admin)
    ->put(
      instRoute(
        'events.update',
        [
          'event' => $event
        ],
        $this->institution
      ),
      $data
    )
    ->assertStatus(200);
  assertDatabaseHas('events', [...$data, 'duration' => $data['duration'] * 60]);
});

it('downloads the event results as an excel file', function () {
  $event = Event::factory()
    ->institution($this->institution)
    ->create();
  Storage::fake();
  $student = Student::factory()
    ->withInstitution($this->institution)
    ->create();
  $exam = Exam::factory()
    ->examable($student)
    ->examCourseables()
    ->create([
      'event_id' => $event->id,
      'examable_id' => $student->id,
      'examable_type' => $student->getMorphClass(),
      'score' => 80,
      'num_of_questions' => 100
    ]);

  // Act
  actingAs($this->admin)
    ->getJson(instRoute('events.download', [$event], $this->institution))
    ->assertOk()
    ->assertHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    ->assertHeader(
      'Content-Disposition',
      'attachment; filename=' . sanitizeFilename("{$event->title}-exams.xlsx")
    );

  // Check if the file was created in the storage
  $fileName = sanitizeFilename("{$event->title}-exams.xlsx");
  $tempFilePath = storage_path("app/public/{$fileName}");
  expect(file_exists($tempFilePath))->toBeTrue();
  unlink($tempFilePath);
});
