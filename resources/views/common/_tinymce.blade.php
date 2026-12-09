{{-- <script src="https://cdnjs.cloudflare.com/ajax/libs/tinymce/7.9.1/tinymce.min.js" integrity="sha512-09JpfVm/UE1F4k8kcVUooRJAxVMSfw/NIslGlWE/FGXb2uRO1Nt4BXAJ3LxPqNbO3Hccdu46qaBPp9wVpWAVhA==" crossorigin="anonymous" referrerpolicy="no-referrer"></script> --}}
{{-- <script src="{{asset('lib/tinymce6/tinymce.min.js')}}" referrerpolicy="origin"></script> --}}
<script src="{{asset('lib/tinymce8.9/tinymce.min.js')}}" referrerpolicy="origin"></script>

<script type="text/javascript">

function initTinymce(selector, options) {
	var maxImageSizeBytes = 500 * 1024;
	var oversizedImageMessage = 'This image is above 500 kilobytes. Please go to any image compression website to reduce the size, then try again.';
	var unsupportedSvgMessage = 'SVG images are not supported. Please upload a PNG, JPEG, GIF, BMP, WebP, or AVIF image instead.';

	tinymce.init({
		selector: selector || '.useEditor',
    license_key: 'gpl', 
		valid_elements : '*[*]',
		browser_spellcheck : true,
    plugins: 'image table code charmap lists',

    charmap_append: [
        [0x2600, 'sun'],
        [0x20A6, 'naira'],
        [0x2601, 'cloud']
    ],

    external_plugins: {
      // tiny_mce_wiris: 'https://cdn.jsdelivr.net/npm/@wiris/mathtype-tinymce7@8.13.2/plugin.min.js',
      // tiny_mce_wiris: '/lib/@wiris/mathtype-tinymce6/plugin.min.js',
      nativemathml: "{{ asset('lib/nativemathml/plugin.js') }}?v=11",
    },
    nativemathml_default_type: 'math',
    nativemathml_autoformat: true,
    nativemathml_auto_close_fences: true,
    nativemathml_reserved_functions: 'sin,cos,tan,log,ln,exp,lim,max,min',

    draggable_modal: true,

    toolbar: 'bullist | numlist | nativemathml | superscript | subscript | underline | strikethrough | table | undo redo | link image | code | bold,italic,underline,strikethrough,|,justifyleft,justifycenter,justifyright,justifyfull',

    // enable title field in the Image dialog
    image_title: true, 
    
    // enable automatic uploads of images represented by blob or data URIs
    automatic_uploads: true,

    // URL of our upload handler (for more details check: https://www.tinymce.com/docs/configure/file-image-upload/#images_upload_url)
    images_upload_url: @json($imageUploadUrl ?? null),
    // here we add custom filepicker only to Image dialog
    file_picker_types: 'image', 
    file_picker_callback: function (callback, value, meta) {
      if (meta.filetype !== 'image') {
        return;
      }

      var input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/jpeg,image/png,image/gif,image/bmp,image/webp,image/avif';

      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        if (!file) {
          return;
        }
        if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
          window.alert(unsupportedSvgMessage);
          return;
        }
        if (file.size > maxImageSizeBytes) {
          window.alert(oversizedImageMessage);
          return;
        }

        var reader = new FileReader();
        reader.addEventListener('load', function () {
          var result = reader.result;
          if (typeof result !== 'string') {
            return;
          }

          var blobCache = tinymce.activeEditor.editorUpload.blobCache;
          var id = 'blobid' + Date.now();
          var base64 = result.split(',')[1];
          var blobInfo = blobCache.create(id, file, base64);
          blobCache.add(blobInfo);

          callback(blobInfo.blobUri(), { title: file.name });
        });
        reader.readAsDataURL(file);
      });

      input.click();
    },

    images_upload_handler: @if (!empty($imageUploadUrl)) function (blobInfo, progress) {
      return new Promise(function (resolve, reject) {
        var blob = blobInfo.blob();
        if (blob.type === 'image/svg+xml' || /\.svg$/i.test(blobInfo.filename())) {
          reject({ message: unsupportedSvgMessage, remove: true });
          return;
        }

        if (blob.size > maxImageSizeBytes) {
          reject({ message: oversizedImageMessage, remove: true });
          return;
        }

        var xhr = new XMLHttpRequest();
        xhr.withCredentials = true;
        xhr.open('POST', @json($imageUploadUrl));
        xhr.setRequestHeader('Accept', 'application/json');

        var csrfToken = document.querySelector('meta[name="csrf-token"]');
        var formToken = document.querySelector('input[name="_token"]');
        var token = csrfToken ? csrfToken.content : (formToken ? formToken.value : '');
        if (token && csrfToken) {
          xhr.setRequestHeader('X-CSRF-TOKEN', token);
        }

        xhr.upload.onprogress = function (event) {
          if (event.lengthComputable) {
            progress((event.loaded / event.total) * 100);
          }
        };

        xhr.onload = function () {
          var response;
          try {
            response = JSON.parse(xhr.responseText);
          } catch (error) {
            reject(xhr.status < 200 || xhr.status >= 300 ? 'HTTP Error: ' + xhr.status : 'Invalid upload response');
            return;
          }

          if (xhr.status < 200 || xhr.status >= 300) {
            var validationMessage = response.errors && response.errors.file && response.errors.file[0];
            var uploadError = validationMessage || response.message || 'HTTP Error: ' + xhr.status;
            reject({
              message: uploadError,
              remove: uploadError === oversizedImageMessage || uploadError === unsupportedSvgMessage
            });
            return;
          }

          if (!response || typeof response.location !== 'string') {
            reject('Invalid upload response');
            return;
          }

          resolve(response.location);
        };

        xhr.onerror = function () {
          reject('Image upload failed');
        };

        var formData = new FormData();
        formData.append('file', blobInfo.blob(), blobInfo.filename());
        if (token) {
          formData.append('_token', token);
        }
        xhr.send(formData);
      });
    } @else null @endif,

    ...(options || {}),

	});
	
	tinyMCE.triggerSave();
}

$(function() {
	@if (($autoInit ?? true))
		initTinymce();
	@endif
});
/*
$('form[name="record-question"]').on('submit', function (e) {
  e.preventDefault();
  if (!confirm('Are you sure?')) return false;
  tinyMCE.triggerSave();

  $(this)
    .find('input, select, textarea')
    .each(function (index, element) {
      if (element.name) {
        element.value = (element.value + '').replaceAll(
          ' xmlns="http://www.w3.org/1998/Math/MathML"',
          ''
        );
      }
    });

  var ans = $(this).find('input[name="answer"]:checked').val();
  $(this).find('input[name="answer"]').val(ans);
  this.submit();
  return false;
});
*/
</script>
