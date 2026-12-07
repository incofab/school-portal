<?php

namespace App\Http\Controllers\CCD;

use App\Enums\Media\MediaVisibility;
use App\Enums\S3Folder;
use App\Http\Controllers\Controller;
use App\Models\Institution;
use App\Models\Support\QuestionCourseable;
use App\Support\Media\ImageCompressor;
use App\Support\Media\MediaManager;
use Illuminate\Http\Request;
use Str;

class UploadTinyMceImageController extends Controller
{
  private const MAX_IMAGE_SIZE_KILOBYTES = 500;

  private const IMAGE_TOO_LARGE_MESSAGE = 'This image is above 500 kilobytes. Please go to any image compression website to reduce the size, then try again.';

  private const UNSUPPORTED_IMAGE_MESSAGE = 'SVG images are not supported. Please upload a PNG, JPEG, GIF, BMP, WebP, or AVIF image instead.';

  public function __invoke(
    Institution $institution,
    QuestionCourseable $morphable,
    Request $request
  ) {
    $request->validate(
      [
        'file' => [
          'required',
          'image',
          'mimes:jpg,jpeg,png,bmp,gif,webp,avif',
          'max:' . self::MAX_IMAGE_SIZE_KILOBYTES
        ]
      ],
      [
        'file.image' => self::UNSUPPORTED_IMAGE_MESSAGE,
        'file.mimes' => self::UNSUPPORTED_IMAGE_MESSAGE,
        'file.max' => self::IMAGE_TOO_LARGE_MESSAGE
      ]
    );

    $file = $request->file('file');
    $filename = Str::orderedUuid()->toString() . '.' . $file->clientExtension();
    app(ImageCompressor::class)->compress(
      $file->getPathname(),
      $file->getMimeType()
    );

    $res = app(MediaManager::class)->storeUploadedFile(
      $file,
      $morphable,
      'tinymce_image',
      $institution->folder(S3Folder::CCD),
      $institution,
      currentUser(),
      visibility: MediaVisibility::Public,
      meta: ['requested_filename' => $filename]
    );

    if ($res->isNotSuccessful() || !$res->media) {
      return response()->json(['message' => $res->getMessage()], 500);
    }
    return response()->json(['location' => $res->media->url]);
  }
}
