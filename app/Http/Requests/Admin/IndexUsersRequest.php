<?php

namespace App\Http\Requests\Admin;

use App\Data\Admin\IndexUsersData;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexUsersRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'filter' => ['nullable', 'array'],
            'filter.search' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', Rule::in(['name', '-name', 'created_at', '-created_at'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    /**
     * Get the validated data.
     */
    public function toData(): IndexUsersData
    {
        return IndexUsersData::from([
            'filter' => $this->validated('filter') ?? [],
            'sort' => $this->validated('sort'),
            'page' => (int) ($this->validated('page') ?? 1),
        ]);
    }
}
