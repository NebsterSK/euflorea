<?php

namespace App\Data\Admin;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * User list query: filters, sort and page.
 */
#[TypeScript]
class IndexUsersData extends Data
{
    public function __construct(
        public UserFilterData $filter,
        public ?string $sort,
        public int $page = 1,
    ) {}
}
