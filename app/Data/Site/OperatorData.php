<?php

namespace App\Data\Site;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * Site operator details shown on the privacy page.
 */
#[TypeScript]
class OperatorData extends Data
{
    public function __construct(
        public ?string $name = null,
        public ?string $address = null,
        public ?string $company_id = null,
        public ?string $email = null,
    ) {}
}
