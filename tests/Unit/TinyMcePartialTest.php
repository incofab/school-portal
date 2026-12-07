<?php

it(
  'configures TinyMCE with a file picker and authenticated image upload',
  function () {
    $partial = file_get_contents(
      dirname(__DIR__, 2) . '/resources/views/common/_tinymce.blade.php'
    );
    $controller = file_get_contents(
      dirname(__DIR__, 2) .
        '/app/Http/Controllers/CCD/UploadTinyMceImageController.php'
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
      ->toContain("formData.append('_token', token)")
      ->toContain('window.alert(oversizedImageMessage)')
      ->toContain('SVG images are not supported.')
      ->toContain("blob.type === 'image/svg+xml'")
      ->toContain('window.alert(unsupportedSvgMessage)')
      ->toContain('reject({ message: oversizedImageMessage, remove: true })')
      ->toContain("xhr.setRequestHeader('Accept', 'application/json')");

    expect($controller)
      ->toContain('MAX_IMAGE_SIZE_KILOBYTES = 500')
      ->toContain("'image'")
      ->toContain("'max:' . self::MAX_IMAGE_SIZE_KILOBYTES")
      ->toContain('This image is above 500 kilobytes.')
      ->toContain('app(ImageCompressor::class)->compress(')
      ->toContain('mimes:jpg,jpeg,png,bmp,gif,webp,avif');
  }
);

it(
  'reduces raster JPEGs without replacing them with larger output',
  function () {
    if (!function_exists('imagecreatetruecolor')) {
      $this->markTestSkipped(
        'GD is required to test raster image compression.'
      );
    }

    $image = imagecreatetruecolor(300, 300);
    $path = tempnam(sys_get_temp_dir(), 'tinymce-compression-test-');

    try {
      mt_srand(42);
      for ($y = 0; $y < 300; $y++) {
        for ($x = 0; $x < 300; $x++) {
          $color = imagecolorallocate(
            $image,
            mt_rand(0, 255),
            mt_rand(0, 255),
            mt_rand(0, 255)
          );
          imagesetpixel($image, $x, $y, $color);
        }
      }

      imagejpeg($image, $path, 100);
      $originalSize = filesize($path);
      $compressor = new App\Support\Media\ImageCompressor(
        new Spatie\ImageOptimizer\OptimizerChain()
      );
      $compressor->compress($path, 'image/jpeg');

      expect(filesize($path))->toBeLessThan($originalSize);
    } finally {
      imagedestroy($image);
      if (file_exists($path)) {
        unlink($path);
      }
    }
  }
);

it('rejects SVG files before attempting image compression', function () {
  $compressor = new App\Support\Media\ImageCompressor(
    new Spatie\ImageOptimizer\OptimizerChain()
  );
  $path = tempnam(sys_get_temp_dir(), 'tinymce-svg-test-');

  try {
    file_put_contents($path, '<svg xmlns="http://www.w3.org/2000/svg"></svg>');

    expect(fn() => $compressor->compress($path, 'image/svg+xml'))->toThrow(
      InvalidArgumentException::class,
      'SVG images cannot be compressed.'
    );
  } finally {
    if (file_exists($path)) {
      unlink($path);
    }
  }
});
