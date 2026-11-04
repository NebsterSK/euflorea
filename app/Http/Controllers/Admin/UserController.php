<?php

namespace App\Http\Controllers\Admin;

use App\Data\Admin\ListMetaData;
use App\Data\Admin\UserRowData;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexUsersRequest;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Database\Eloquent\Builder;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class UserController extends Controller
{
    /**
     * List the admin accounts (read only; accounts are created by hand).
     */
    public function index(IndexUsersRequest $request, #[CurrentUser] User $currentUser): Response
    {
        $query = $request->toData();

        $users = QueryBuilder::for(User::query())
            ->allowedFilters(
                AllowedFilter::callback('search', fn (Builder $builder, string $value) => $builder->where(
                    fn (Builder $inner) => $inner->whereLike('name', "%{$value}%")->orWhereLike('email', "%{$value}%"),
                )),
            )
            ->allowedSorts(
                AllowedSort::field('name'),
                AllowedSort::field('created_at'),
            )
            ->defaultSort('name')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/users/index', [
            'users' => UserRowData::collect($users->getCollection()->map(fn (User $user) => UserRowData::fromUser($user, $currentUser->id))),
            'meta' => ListMetaData::fromPaginator($users),
            'filters' => $query->filter,
            'sort' => $query->sort,
        ]);
    }
}
