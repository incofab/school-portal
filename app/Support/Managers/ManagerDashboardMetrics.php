<?php

namespace App\Support\Managers;

use App\Enums\WithdrawalStatus;
use App\Models\Commission;
use App\Models\Institution;
use App\Models\InstitutionGroup;
use App\Models\Partner;
use App\Models\User;
use App\Models\Withdrawal;

class ManagerDashboardMetrics
{
  /** @return array<string, int|float>|null */
  public function for(User $user): ?array
  {
    if (!$user->isAdmin() && !$user->isPartner()) {
      return null;
    }

    $isAdmin = $user->isAdmin();
    $partnerUserIds = $user->partner
      ? $user->partner
        ->partnerUsers()
        ->pluck('user_id')
        ->push($user->id)
        ->unique()
      : collect([$user->id]);
    $institutionGroups = InstitutionGroup::query()->when(
      !$isAdmin,
      fn($query) => $query->whereIn('partner_user_id', $partnerUserIds)
    );
    $institutions = Institution::query()->when(
      !$isAdmin,
      fn($query) => $query->whereHas(
        'institutionGroup',
        fn($query) => $query->whereIn('partner_user_id', $partnerUserIds)
      )
    );
    $partnerIds = $isAdmin
      ? Partner::query()->pluck('id')
      : collect([$user->partner?->id])
        ->filter()
        ->values();

    $pendingWithdrawals = Withdrawal::query()->where(
      'status',
      WithdrawalStatus::Pending->value
    );
    if (!$isAdmin) {
      $institutionGroupIds = (clone $institutionGroups)->pluck('id');
      $pendingWithdrawals->where(function ($query) use (
        $partnerIds,
        $institutionGroupIds
      ) {
        $query
          ->where(function ($query) use ($partnerIds) {
            $query
              ->where('withdrawable_type', (new Partner())->getMorphClass())
              ->whereIn('withdrawable_id', $partnerIds);
          })
          ->orWhere(function ($query) use ($institutionGroupIds) {
            $query
              ->where(
                'withdrawable_type',
                (new InstitutionGroup())->getMorphClass()
              )
              ->whereIn('withdrawable_id', $institutionGroupIds);
          });
      });
    }

    return [
      'creditBalance' => (float) (clone $institutionGroups)->sum(
        'credit_wallet'
      ),
      'totalCommissions' => (float) Commission::query()
        ->whereIn('partner_id', $partnerIds)
        ->sum('amount'),
      'commissionPayoutBalance' => (float) Partner::query()
        ->whereIn('id', $partnerIds)
        ->sum('wallet'),
      'pendingWithdrawals' => (float) $pendingWithdrawals->sum('amount'),
      'loansOwing' => (float) (clone $institutionGroups)
        ->where('debt_wallet', '>', 0)
        ->sum('debt_wallet'),
      'activeSchoolsCount' => (clone $institutions)
        ->where('status', 'active')
        ->count(),
      'institutionsCount' => $institutions->count(),
      'institutionGroupsCount' => $institutionGroups->count()
    ];
  }
}
