<?php

namespace App\Data\Admin;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * Admin overview.
 */
#[TypeScript]
class DashboardData extends Data
{
    public function __construct(
        public DashboardStatsData $stats,
        public ?int $carouselAlbumId,
    ) {}
}
