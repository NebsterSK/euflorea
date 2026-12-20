<?php

namespace App\Http\Controllers\Admin;

use App\Data\Admin\InquiryData;
use App\Data\Admin\ListMetaData;
use App\Data\Admin\OptionData;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexInquiriesRequest;
use App\Http\Requests\Admin\ToggleRequest;
use App\Models\Inquiry;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;
use Throwable;

class InquiryController extends Controller
{
    /**
     * List contact form submissions.
     */
    public function index(IndexInquiriesRequest $request): Response
    {
        $query = $request->toData();

        $inquiries = QueryBuilder::for(Inquiry::class)
            ->allowedFilters(
                AllowedFilter::callback('search', function (Builder $builder, mixed $value): void {
                    $search = is_scalar($value) ? (string) $value : '';

                    $builder->where(
                        fn (Builder $inner) => $inner->whereLike('name', "%{$search}%")->orWhereLike('email', "%{$search}%")->orWhereLike('venue', "%{$search}%"),
                    );
                })->delimiter(''),
                AllowedFilter::callback('status', fn (Builder $builder, mixed $value) => $value === 'handled'
                    ? $builder->whereNotNull('handled_at')
                    : $builder->whereNull('handled_at')),
            )
            ->allowedSorts(
                AllowedSort::field('created_at'),
                AllowedSort::field('name'),
                AllowedSort::field('wedding_date'),
            )
            ->defaultSort('-created_at')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/inquiries/index', [
            'inquiries' => InquiryData::collect($inquiries->getCollection()->map(fn (Inquiry $inquiry) => InquiryData::fromInquiry($inquiry))),
            'meta' => ListMetaData::fromPaginator($inquiries),
            'statusOptions' => OptionData::collect([
                new OptionData('open', 'Nevybavené'),
                new OptionData('handled', 'Vybavené'),
            ]),
            'filters' => $query->filter,
            'sort' => $query->sort,
        ]);
    }

    /**
     * Mark the inquiry as handled or open again.
     */
    public function update(ToggleRequest $request, Inquiry $inquiry): RedirectResponse
    {
        $data = $request->toData();

        try {
            $inquiry->update(['handled_at' => $data->value ? now() : null]);
        } catch (Throwable $exception) {
            return $this->failedWrite($exception, 'Zmenu sa nepodarilo uložiť.');
        }

        $this->flashSuccess($data->value ? 'Dopyt je označený ako vybavený.' : 'Dopyt je znova otvorený.');

        return back();
    }
}
