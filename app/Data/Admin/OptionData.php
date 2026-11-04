<?php

namespace App\Data\Admin;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * A select option.
 */
#[TypeScript]
class OptionData extends Data
{
    public function __construct(
        public string $value,
        public string $label,
    ) {}
}
