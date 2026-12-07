<?php

it(
  'configures TinyMCE with a file picker and authenticated image upload',
  function () {
    $partial = file_get_contents(
      dirname(__DIR__, 2) . '/resources/views/common/_tinymce.blade.php'
    );

    expect($partial)
      ->toContain("file_picker_types: 'image'")
      ->toContain('file_picker_callback: function')
      ->toContain('images_upload_url: @json($imageUploadUrl ?? null)')
      ->toContain(
        'images_upload_handler: @if (!empty($imageUploadUrl)) function'
      )
      ->toContain(
        "formData.append('file', blobInfo.blob(), blobInfo.filename())"
      )
      ->toContain("formData.append('_token', token)");
  }
);
