import { Form } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { show as galleryShow } from '@/routes/gallery';
import type { RouteFormDefinition } from '@/wayfinder';

/**
 * Slovak-safe slug: strips diacritics, lowercases, joins words with dashes.
 */
export function slugify(value: string): string {
    return slugifyDraft(value).replace(/-+$/, '');
}

/**
 * Lenient slug for live typing: keeps a trailing dash so separators can be typed.
 */
function slugifyDraft(value: string): string {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+/, '');
}

export function AlbumForm({
    action,
    album,
    typeOptions,
    submitLabel,
}: {
    action: RouteFormDefinition<'post'>;
    album?: App.Data.Admin.AlbumData;
    typeOptions: App.Data.Admin.OptionData[];
    submitLabel: string;
}) {
    const [title, setTitle] = useState(album?.title ?? '');
    const [slug, setSlug] = useState(album?.slug ?? '');
    const [slugTouched, setSlugTouched] = useState(Boolean(album));

    return (
        <Form {...action} options={{ preserveScroll: true }}>
            {({ processing, errors }) => (
                <fieldset
                    disabled={processing}
                    className="@container grid gap-6"
                >
                    <div className="grid gap-6 @xl:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="title">Názov</Label>
                            <Input
                                id="title"
                                name="title"
                                required
                                value={title}
                                placeholder="Anna a Jakub"
                                onChange={(event) => {
                                    setTitle(event.target.value);

                                    if (!slugTouched) {
                                        setSlug(slugify(event.target.value));
                                    }
                                }}
                            />
                            <InputError message={errors.title} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="slug">Adresa (slug)</Label>
                            <Input
                                id="slug"
                                name="slug"
                                value={slug}
                                placeholder="anna-a-jakub"
                                onChange={(event) => {
                                    setSlugTouched(true);
                                    setSlug(slugifyDraft(event.target.value));
                                }}
                                onBlur={() => setSlug(slugify(slug))}
                            />
                            <p className="text-xs text-muted-foreground">
                                {typeof window === 'undefined'
                                    ? ''
                                    : window.location.host}
                                {galleryShow.url('x').slice(0, -1)}
                                {slug || '…'}
                            </p>
                            <InputError message={errors.slug} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="type">Typ</Label>
                            <Select
                                name="type"
                                defaultValue={album?.type ?? 'wedding'}
                            >
                                <SelectTrigger id="type">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {typeOptions.map((option) => (
                                        <SelectItem
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.type} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="wedding_date">
                                Dátum (nepovinné)
                            </Label>
                            <Input
                                id="wedding_date"
                                name="wedding_date"
                                type="date"
                                defaultValue={album?.weddingDate ?? ''}
                            />
                            <InputError message={errors.wedding_date} />
                        </div>

                        <div className="grid gap-2 @xl:col-span-2">
                            <Label htmlFor="location">Miesto (nepovinné)</Label>
                            <Input
                                id="location"
                                name="location"
                                defaultValue={album?.location ?? ''}
                                placeholder="Kaštieľ Mojmírovce"
                            />
                            <InputError message={errors.location} />
                        </div>

                        <div className="grid gap-2 @xl:col-span-2">
                            <Label htmlFor="description">
                                Krátky popis (nepovinné)
                            </Label>
                            <Textarea
                                id="description"
                                name="description"
                                rows={3}
                                defaultValue={album?.description ?? ''}
                            />
                            <InputError message={errors.description} />
                        </div>
                    </div>

                    <div className="grid gap-4 border p-4">
                        <label className="flex items-start gap-3">
                            <Switch
                                name="is_published"
                                defaultChecked={album?.isPublished ?? false}
                                className="mt-0.5"
                            />
                            <span className="grid gap-1 text-sm">
                                <span className="font-medium">
                                    Zverejnený v galérii
                                </span>
                                <span className="text-muted-foreground">
                                    Kým nie je zverejnený, na webe ho nikto
                                    neuvidí.
                                </span>
                            </span>
                        </label>
                        <label className="flex items-start gap-3">
                            <Switch
                                name="is_homepage_carousel"
                                defaultChecked={
                                    album?.isHomepageCarousel ?? false
                                }
                                className="mt-0.5"
                            />
                            <span className="grid gap-1 text-sm">
                                <span className="font-medium">
                                    Karusel na úvodnej stránke
                                </span>
                                <span className="text-muted-foreground">
                                    Fotky tohto albumu sa striedajú na úvode.
                                    Môže to byť len jeden album a v galérii sa
                                    nezobrazí.
                                </span>
                            </span>
                        </label>
                    </div>

                    <div>
                        <Button type="submit">
                            {processing && <Spinner />}
                            {submitLabel}
                        </Button>
                    </div>
                </fieldset>
            )}
        </Form>
    );
}
