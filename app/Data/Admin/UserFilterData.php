<?php

namespace App\Data\Admin;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * User list filters.
 */
#[TypeScript]
class UserFilterData extends Data
{
    public function __construct(
        public ?string $search = null,
    ) {}
}
