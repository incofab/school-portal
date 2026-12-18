<?php

namespace App\Http\Controllers\Managers\Institutions;

use App\Http\Controllers\Controller;
use App\Models\Institution;
use App\Models\InstitutionGroup;
use App\Models\User;
use App\Models\AcademicSession;
use App\Support\ResultPublications\PublishedResultPeriods;
use Inertia\Inertia;

class ListInstitutionsController extends Controller
{
  public function __invoke(?InstitutionGroup $institutionGroup = null)
  {
    $query = $this->getQuery(currentUser())->when(
      $institutionGroup,
      fn($q) => $q->where('institution_groups.id', $institutionGroup->id)
    );

    $stats = Institution::selectRaw(
      "
      SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) as suspended_count,
      SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_count,
      COUNT(id) as total
    "
    )->first();
    $institutions = paginateFromRequest(
      $query
        ->withCount('classifications')
        ->with([
          'institutionGroup.priceLists',
          'institutionSettings',
          'latestResultPublication'
        ])
        ->orderByRaw(
          "institutions.status IS NOT NULL, FIELD(institutions.status, 'active', 'suspended')"
        )
        ->latest('institutions.id')
    );
    $publicationPeriods = app(PublishedResultPeriods::class)->forInstitutions(
      $institutions->getCollection()
    );
    $institutions
      ->getCollection()
      ->each(function (Institution $institution) use ($publicationPeriods) {
        $institution->setAttribute(
          'publication_periods',
          $publicationPeriods[$institution->id] ?? []
        );
      });

    return Inertia::render('managers/institutions/list-institutions', [
      'institutions' => $institutions,
      'stats' => $stats,
      'academicSessions' => AcademicSession::query()
        ->orderBy('order_index')
        ->orderBy('id')
        ->get(['id', 'title', 'order_index', 'is_active', 'current_term'])
    ]);
  }

  private function getQuery(User $user)
  {
    $query = Institution::query()->select('institutions.*');
    if (!$user->isAdmin()) {
      $query
        ->join(
          'institution_groups',
          'institution_groups.id',
          'institutions.institution_group_id'
        )
        ->where('institution_groups.partner_user_id', $user->id);
    }
    return $query;
  }
}
