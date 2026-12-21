<?php

namespace App\Http\Controllers\Institutions;

use App\Actions\SaveInstitutionSetting;
use App\Actions\SaveMultipleInstitutionSettings;
use App\Enums\InstitutionUserType;
use App\Enums\ResultSheetType;
use App\Http\Controllers\Controller;
use App\Models\Institution;
use App\Models\InstitutionSetting;
use App\Models\ResultSheetTemplate;
use App\Support\SettingsHandler;
use Illuminate\Http\Request;

class InstitutionSettingController extends Controller
{
  public function __construct()
  {
    $this->allowedRoles([InstitutionUserType::Admin]);
  }

  public function index(Institution $institution)
  {
    $query = InstitutionSetting::query();

    return inertia('institutions/settings/list-institution-settings', [
      'institutionSettings' => $query->oldest('key')->get()
    ]);
  }

  public function search(Institution $institution)
  {
    return response()->json([
      'result' => InstitutionSetting::query()
        ->when(
          request('search'),
          fn($q, $search) => $q->where('key', 'like', "%$search%")
        )
        ->oldest('key')
        ->get()
    ]);
  }

  public function create(Institution $institution)
  {
    $settingsHandler = SettingsHandler::makeFromRoute();

    return inertia('institutions/settings/create-edit-institution-settings', [
      'settings' => $settingsHandler->all(),
      'resultSheetTemplates' => ResultSheetTemplate::query()
        ->forResultType(ResultSheetType::FullTerm)
        ->availableForTerm($settingsHandler->getCurrentTerm())
        ->orderBy('id')
        ->get()
    ]);
  }

  public function store(Request $request, Institution $institution)
  {
    $data = $request->validate(InstitutionSetting::storeRule());

    SaveInstitutionSetting::run($institution, $data);

    return $this->ok();
  }

  public function storeMultiple(Institution $institution)
  {
    $data = request()->validate([
      'settings' => ['required', 'array', 'min:1'],
      ...InstitutionSetting::storeRule('settings.*.')
    ]);

    SaveMultipleInstitutionSettings::run($institution, $data['settings']);

    return $this->ok();
  }
}
