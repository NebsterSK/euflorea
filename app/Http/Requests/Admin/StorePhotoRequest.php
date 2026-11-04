<?php

namespace App\Http\Requests\Admin;

use App\Actions\Albums\AddPhotoToAlbum;
use App\Data\Admin\PhotoUploadData;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;

class StorePhotoRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'photo' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:25600',
                function (string $attribute, mixed $value, Closure $fail): void {
                    $size = $value instanceof UploadedFile ? @getimagesize($value->getRealPath()) : false;

                    if ($size !== false && $size[0] * $size[1] > AddPhotoToAlbum::MaxSourcePixels) {
                        $fail('Fotka je príliš veľká, maximum je 64 megapixelov.');
                    }
                },
            ],
        ];
    }

    /**
     * Get the validated data.
     */
    public function toData(): PhotoUploadData
    {
        return PhotoUploadData::from(['photo' => $this->file('photo')]);
    }
}
