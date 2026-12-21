<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
  public function up(): void
  {
    Schema::create('result_sheet_templates', function (Blueprint $table) {
      $table->id();
      $table->string('name');
      $table->string('slug')->unique();
      $table->string('term')->nullable();
      $table->string('result_type');
      $table->index(['result_type', 'term']);
      $table->timestamps();
    });
  }

  public function down(): void
  {
    Schema::dropIfExists('result_sheet_templates');
  }
};
