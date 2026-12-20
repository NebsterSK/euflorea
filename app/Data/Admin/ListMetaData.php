<?php

namespace App\Data\Admin;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * Pagination meta for admin lists.
 */
#[TypeScript]
class ListMetaData extends Data
{
    public function __construct(
        public int $currentPage,
        public int $lastPage,
        public int $total,
        public ?int $from,
        public ?int $to,
    ) {}

    /**
     * Build the meta from a paginator.
     *
     * @template TValue
     *
     * @param  LengthAwarePaginator<int, TValue>  $paginator
     */
    public static function fromPaginator(LengthAwarePaginator $paginator): self
    {
        return new self(
            $paginator->currentPage(),
            $paginator->lastPage(),
            $paginator->total(),
            $paginator->firstItem(),
            $paginator->lastItem(),
        );
    }
}
