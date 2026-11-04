import { Head } from '@inertiajs/react';
import { Users, X } from 'lucide-react';
import {
    Pagination,
    SortableHeader,
    useListQuery,
} from '@/components/admin/list-controls';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index } from '@/routes/admin/users';

export default function UsersIndex({
    users,
    meta,
    filters,
    sort,
}: {
    users: App.Data.Admin.UserRowData[];
    meta: App.Data.Admin.ListMetaData;
    filters: App.Data.Admin.UserFilterData;
    sort: string | null;
}) {
    const list = useListQuery(index.url(), { ...filters }, sort);

    return (
        <>
            <Head title="Používatelia" />

            <div className="flex flex-col gap-6 p-4 lg:p-6">
                <Heading
                    title="Používatelia"
                    description="Účty s prístupom do administrácie. Nové účty pridáva správca webu."
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Input
                        type="search"
                        value={list.search}
                        onChange={(event) => list.setSearch(event.target.value)}
                        placeholder="Meno alebo e-mail"
                        aria-label="Hľadať"
                        className="sm:max-w-xs"
                    />
                    {list.isFiltered && (
                        <Button
                            variant="ghost"
                            onClick={list.clear}
                            disabled={list.loading}
                        >
                            <X />
                            Zrušiť filtre
                        </Button>
                    )}
                </div>

                {users.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 border border-dashed py-16 text-center">
                        <Users className="size-8 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                            Hľadaniu nezodpovedá žiadny používateľ.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto border">
                        <table
                            className={cn(
                                'w-full min-w-96 text-sm',
                                list.loading && 'opacity-50',
                            )}
                        >
                            <thead className="border-b bg-muted/50 text-left">
                                <tr>
                                    <th className="px-4 py-1 font-medium">
                                        <SortableHeader
                                            label="Meno"
                                            column="name"
                                            sort={sort ?? 'name'}
                                            onSort={(value) =>
                                                list.setSort(value ?? 'name')
                                            }
                                            disabled={list.loading}
                                        />
                                    </th>
                                    <th className="px-4 py-1 font-medium">
                                        E-mail
                                    </th>
                                    <th className="px-4 py-1 font-medium">
                                        <SortableHeader
                                            label="Vytvorený"
                                            column="created_at"
                                            sort={sort}
                                            onSort={list.setSort}
                                            disabled={list.loading}
                                        />
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((user) => (
                                    <tr
                                        key={user.id}
                                        className="border-b last:border-b-0"
                                    >
                                        <td className="px-4 py-3 font-medium">
                                            {user.name}
                                            {user.isCurrent && (
                                                <Badge
                                                    variant="secondary"
                                                    className="ml-2"
                                                >
                                                    Vy
                                                </Badge>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 break-all">
                                            {user.email}
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">
                                            {user.createdAt}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <Pagination
                    meta={meta}
                    onPage={list.setPage}
                    disabled={list.loading}
                />
            </div>
        </>
    );
}

UsersIndex.layout = {
    breadcrumbs: [
        { title: 'Prehľad', href: dashboard() },
        { title: 'Používatelia', href: index() },
    ],
};
