<?php

namespace App\Support\Media;

use Spatie\ImageOptimizer\OptimizerChain;

class ImageCompressor
{
  public function __construct(private OptimizerChain $optimizerChain)
  {
  }

  public function compress(string $path, ?string $mimeType = null): void
  {
    $mimeType ??= mime_content_type($path) ?: null;

    if ($mimeType === 'image/svg+xml') {
      throw new \InvalidArgumentException('SVG images cannot be compressed.');
    }

    $this->compressRasterImage($path, $mimeType);
    $this->optimizerChain->optimize($path);
  }

  private function compressRasterImage(string $path, ?string $mimeType): void
  {
    if (!function_exists('imagecreatefromstring')) {
      return;
    }

    $contents = file_get_contents($path);
    if ($contents === false) {
      return;
    }

    $image = @imagecreatefromstring($contents);
    if (!$image) {
      return;
    }

    if ($mimeType === 'image/jpeg' && function_exists('exif_read_data')) {
      $exif = @exif_read_data($path);
      $rotation = match ($exif['Orientation'] ?? 1) {
        3 => 180,
        6 => -90,
        8 => 90,
        default => null
      };

      if ($rotation !== null) {
        $rotatedImage = imagerotate($image, $rotation, 0);
        if ($rotatedImage) {
          imagedestroy($image);
          $image = $rotatedImage;
        }
      }
    }

    $temporaryPath = tempnam(dirname($path), 'image-compression-');
    if ($temporaryPath === false) {
      imagedestroy($image);
      return;
    }

    try {
      $compressed = match ($mimeType) {
        'image/jpeg' => imagejpeg($image, $temporaryPath, 85),
        'image/png' => $this->writeCompressedPng($image, $temporaryPath),
        'image/webp' => function_exists('imagewebp')
          ? imagewebp($image, $temporaryPath, 85)
          : false,
        default => false
      };

      if ($compressed && filesize($temporaryPath) < filesize($path)) {
        rename($temporaryPath, $path);
      }
    } finally {
      imagedestroy($image);
      if (file_exists($temporaryPath)) {
        unlink($temporaryPath);
      }
    }
  }

  private function writeCompressedPng(\GdImage $image, string $path): bool
  {
    imagealphablending($image, false);
    imagesavealpha($image, true);

    return imagepng($image, $path, 6);
  }
}
