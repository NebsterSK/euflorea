<?php

namespace App\Data\Admin;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * Admin overview counts.
 */
#[TypeScript]
class DashboardStatsData extends Data
{
    public function __construct(
        public int $albums,
        public int $published,
        public int $photos,
        public int $openInquiries,
    ) {}
}
