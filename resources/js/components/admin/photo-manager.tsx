import { router, useHttp, usePoll } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Crosshair,
    ImagePlus,
    Star,
    Trash2,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent, MouseEvent } from 'react';
import { toast } from 'sonner';
import AlbumController from '@/actions/App/Http/Controllers/Admin/AlbumController';
import PhotoController from '@/actions/App/Http/Controllers/Admin/PhotoController';
import { ConfirmDelete } from '@/components/admin/confirm-delete';
import { Hint } from '@/components/admin/hint';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type Upload = {
    key: string;
    name: string;
    progress: number;
    message?: string;
    status: 'waiting' | 'uploading' | 'done' | 'failed';
};

export function PhotoManager({
    album,
    photos,
}: {
    album: App.Data.Admin.AlbumData;
    photos: App.Data.Admin.PhotoData[];
}) {
    const [uploads, setUploads] = useState<Upload[]>([]);
    const [isDraggingFiles, setIsDraggingFiles] = useState(false);
    const [draggedId, setDraggedId] = useState<number | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const editing = photos.find((photo) => photo.id === editingId) ?? null;
    const fileInput = useRef<HTMLInputElement>(null);
    const http = useHttp<{ photo: File | null }>({ photo: null });
    const hasPending = photos.some((photo) => !photo.isReady);
    const { start, stop } = usePoll(
        3000,
        { only: ['album', 'photos'] },
        { autoStart: false },
    );

    useEffect(() => {
        if (hasPending) {
            start();
        } else {
            stop();
        }
    }, [hasPending, start, stop]);

    const isUploading = uploads.some(
        (upload) =>
            upload.status === 'uploading' || upload.status === 'waiting',
    );

    const updateUpload = (key: string, changes: Partial<Upload>) =>
        setUploads((current) =>
            current.map((upload) =>
                upload.key === key ? { ...upload, ...changes } : upload,
            ),
        );

    const uploadFiles = async (files: File[]) => {
        const images = files.filter((file) => file.type.startsWith('image/'));
        const rejected = files
            .filter((file) => !file.type.startsWith('image/'))
            .map((file, position) => ({
                key: `${Date.now()}-rejected-${position}-${file.name}`,
                name: file.name,
                progress: 0,
                message: 'Nepodporovaný súbor',
                status: 'failed' as const,
            }));
        const queued = images.map((file, position) => ({
            key: `${Date.now()}-${position}-${file.name}`,
            name: file.name,
            progress: 0,
            status: 'waiting' as const,
        }));

        setUploads((current) => [
            ...current.filter((upload) => upload.status !== 'done'),
            ...rejected,
            ...queued,
        ]);

        let uploadedCount = 0;

        for (const [position, file] of images.entries()) {
            const { key } = queued[position];
            updateUpload(key, { status: 'uploading' });

            http.transform(() => ({ photo: file }));

            try {
                await http.submit(PhotoController.store(album.id), {
                    onProgress: (event) =>
                        updateUpload(key, {
                            progress: Math.round(event.percentage ?? 0),
                        }),
                    onSuccess: () => {
                        uploadedCount++;
                        updateUpload(key, { status: 'done', progress: 100 });
                    },
                    onError: (errors) =>
                        updateUpload(key, {
                            status: 'failed',
                            message: errors.photo,
                        }),
                });
            } catch (error) {
                const data =
                    error instanceof Object && 'response' in error
                        ? (error.response as { data?: string }).data
                        : undefined;
                let message: string | undefined;

                try {
                    message = data ? JSON.parse(data).message : undefined;
                } catch {
                    message = undefined;
                }

                updateUpload(key, { status: 'failed', message });
            }

            router.reload({ only: ['album', 'photos'] });
        }

        if (uploadedCount > 0) {
            // Exception to the flash-only rule: uploads go through useHttp, not an Inertia visit, so no server flash is rendered.
            toast.success(
                uploadedCount === 1
                    ? 'Fotka bola nahraná.'
                    : 'Fotky boli nahrané.',
            );
        }
    };

    const saveOrder = (ids: number[]) =>
        router.patch(
            PhotoController.reorder(album.id),
            { ids },
            { preserveScroll: true },
        );

    const move = (position: number, offset: number) => {
        const ids = photos.map((photo) => photo.id);
        const target = position + offset;

        if (target < 0 || target >= ids.length) {
            return;
        }

        [ids[position], ids[target]] = [ids[target], ids[position]];
        saveOrder(ids);
    };

    const dropOnPhoto = (targetId: number) => {
        if (draggedId === null || draggedId === targetId) {
            return;
        }

        const ids = photos
            .map((photo) => photo.id)
            .filter((id) => id !== draggedId);
        ids.splice(ids.indexOf(targetId), 0, draggedId);
        setDraggedId(null);
        saveOrder(ids);
    };

    const handleFileDrop = (event: DragEvent) => {
        event.preventDefault();
        setIsDraggingFiles(false);

        if (event.dataTransfer.files.length) {
            void uploadFiles(Array.from(event.dataTransfer.files));
        }
    };

    return (
        <section className="@container flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="text-xl font-semibold tracking-tight">
                        Fotky
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {photos.length}{' '}
                        {photos.length === 1
                            ? 'fotka'
                            : photos.length < 5 && photos.length > 0
                              ? 'fotky'
                              : 'fotiek'}
                        . Poradie zmeníte šípkami alebo potiahnutím.
                    </p>
                </div>
            </div>

            <div
                onDragOver={(event) => {
                    if (event.dataTransfer.types.includes('Files')) {
                        event.preventDefault();
                        setIsDraggingFiles(true);
                    }
                }}
                onDragLeave={() => setIsDraggingFiles(false)}
                onDrop={handleFileDrop}
                className={cn(
                    'flex flex-col items-center gap-3 border border-dashed px-4 py-8 text-center transition-colors',
                    isDraggingFiles && 'border-primary bg-accent',
                )}
            >
                <ImagePlus className="size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                    Pretiahnite sem fotky alebo ich vyberte zo zariadenia.
                    <br />
                    JPG, PNG alebo WebP, najviac 25 MB na fotku.
                </p>
                <Button
                    type="button"
                    variant="outline"
                    disabled={isUploading}
                    onClick={() => fileInput.current?.click()}
                >
                    {isUploading ? <Spinner /> : <ImagePlus />}
                    Vybrať fotky
                </Button>
                <input
                    ref={fileInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="sr-only"
                    tabIndex={-1}
                    onChange={(event) => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = '';
                        void uploadFiles(files);
                    }}
                />
            </div>

            {uploads.length > 0 && (
                <ul className="grid gap-2">
                    {uploads.map((upload) => (
                        <li key={upload.key} className="grid gap-1 text-sm">
                            <div className="flex justify-between gap-3">
                                <span className="truncate">{upload.name}</span>
                                <span
                                    aria-live="polite"
                                    className={cn(
                                        'shrink-0 text-muted-foreground',
                                        upload.status === 'failed' &&
                                            'text-destructive',
                                    )}
                                >
                                    {
                                        {
                                            waiting: 'čaká',
                                            uploading: `${upload.progress} %`,
                                            done: 'hotovo',
                                            failed: 'chyba',
                                        }[upload.status]
                                    }
                                </span>
                                {upload.status === 'failed' && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="-my-3 size-11 shrink-0"
                                        aria-label={`Zavrieť chybu: ${upload.name}`}
                                        onClick={() =>
                                            setUploads((current) =>
                                                current.filter(
                                                    (item) =>
                                                        item.key !== upload.key,
                                                ),
                                            )
                                        }
                                    >
                                        <X />
                                    </Button>
                                )}
                            </div>
                            <Progress value={upload.progress} className="h-1" />
                            {upload.status === 'failed' && upload.message && (
                                <p className="text-xs break-words text-destructive">
                                    {upload.message}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {photos.length > 0 && (
                <ul className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @4xl:grid-cols-4 @7xl:grid-cols-5">
                    {photos.map((photo, position) => {
                        const isCover = album.coverPhotoId === photo.id;

                        return (
                            <li
                                key={photo.id}
                                draggable
                                onDragStart={(event) => {
                                    event.dataTransfer.effectAllowed = 'move';
                                    setDraggedId(photo.id);
                                }}
                                onDragEnd={() => setDraggedId(null)}
                                onDragOver={(event) => {
                                    if (draggedId !== null) {
                                        event.preventDefault();
                                    }
                                }}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    dropOnPhoto(photo.id);
                                }}
                                className={cn(
                                    'flex flex-col border bg-card',
                                    draggedId === photo.id && 'opacity-40',
                                )}
                            >
                                <button
                                    type="button"
                                    onClick={() => setEditingId(photo.id)}
                                    className="relative block aspect-square w-full overflow-hidden bg-photo-bg"
                                    aria-label={`Upraviť fotku ${position + 1}`}
                                >
                                    {photo.isReady && photo.thumb ? (
                                        <img
                                            src={photo.thumb}
                                            alt={photo.alt ?? ''}
                                            loading="lazy"
                                            draggable={false}
                                            className="size-full object-cover"
                                            style={{
                                                objectPosition: `${photo.focalX}% ${photo.focalY}%`,
                                            }}
                                        />
                                    ) : (
                                        <span className="flex size-full items-center justify-center text-xs text-muted-foreground">
                                            Spracúva sa…
                                        </span>
                                    )}
                                    {isCover && (
                                        <Badge className="absolute top-2 left-2">
                                            <Star />
                                            Obálka
                                        </Badge>
                                    )}
                                    {!photo.alt && (
                                        <Badge
                                            variant="outline"
                                            className="absolute right-2 bottom-2 bg-card"
                                        >
                                            bez popisu
                                        </Badge>
                                    )}
                                </button>
                                <div className="flex items-center justify-between gap-1 p-1">
                                    <div className="flex">
                                        <Hint label="Posunúť dopredu">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="size-11"
                                                aria-label="Posunúť dopredu"
                                                disabled={position === 0}
                                                onClick={() =>
                                                    move(position, -1)
                                                }
                                            >
                                                <ArrowLeft />
                                            </Button>
                                        </Hint>
                                        <Hint label="Posunúť dozadu">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="size-11"
                                                aria-label="Posunúť dozadu"
                                                disabled={
                                                    position ===
                                                    photos.length - 1
                                                }
                                                onClick={() =>
                                                    move(position, 1)
                                                }
                                            >
                                                <ArrowRight />
                                            </Button>
                                        </Hint>
                                    </div>
                                    <div className="flex">
                                        <Hint
                                            label={
                                                isCover
                                                    ? 'Toto je obálka albumu'
                                                    : 'Nastaviť ako obálku albumu'
                                            }
                                        >
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="size-11"
                                                aria-label="Nastaviť ako obálku albumu"
                                                disabled={isCover}
                                                onClick={() =>
                                                    router.patch(
                                                        AlbumController.cover(
                                                            album.id,
                                                        ),
                                                        { photo_id: photo.id },
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                <Star
                                                    className={cn(
                                                        isCover &&
                                                            'fill-current',
                                                    )}
                                                />
                                            </Button>
                                        </Hint>
                                        <Hint label="Zmazať fotku">
                                            <ConfirmDelete
                                                title="Zmazať fotku?"
                                                description="Fotka sa odstráni z albumu aj z webu. Túto akciu nie je možné vrátiť."
                                                onConfirm={() =>
                                                    router.delete(
                                                        PhotoController.destroy(
                                                            photo.id,
                                                        ),
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-11"
                                                    aria-label="Zmazať fotku"
                                                >
                                                    <Trash2 className="text-destructive" />
                                                </Button>
                                            </ConfirmDelete>
                                        </Hint>
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}

            {editing && (
                <PhotoDialog
                    key={editing.id}
                    photo={editing}
                    onClose={() => setEditingId(null)}
                />
            )}
        </section>
    );
}

/**
 * Alt text and focal point editor. Tap the photo to choose what must stay
 * visible when it is cropped; the two previews show the landscape (desktop
 * carousel) and portrait (cards, mobile) crops.
 */
function PhotoDialog({
    photo,
    onClose,
}: {
    photo: App.Data.Admin.PhotoData;
    onClose: () => void;
}) {
    const [alt, setAlt] = useState(photo.alt ?? '');
    const [focal, setFocal] = useState({ x: photo.focalX, y: photo.focalY });
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const position = `${focal.x}% ${focal.y}%`;

    const pickFocal = (event: MouseEvent<HTMLButtonElement>) => {
        if (event.detail === 0) {
            return;
        }

        const box = event.currentTarget.getBoundingClientRect();
        setFocal({
            x: Math.round(((event.clientX - box.left) / box.width) * 100),
            y: Math.round(((event.clientY - box.top) / box.height) * 100),
        });
    };

    const nudgeFocal = (event: KeyboardEvent<HTMLButtonElement>) => {
        const step = event.shiftKey ? 1 : 5;
        const delta = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
        }[event.key];

        if (!delta) {
            return;
        }

        event.preventDefault();
        setFocal((current) => ({
            x: Math.min(100, Math.max(0, current.x + delta[0])),
            y: Math.min(100, Math.max(0, current.y + delta[1])),
        }));
    };

    const save = () =>
        router.patch(
            PhotoController.update(photo.id),
            { alt, focal_x: focal.x, focal_y: focal.y },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onError: setErrors,
                onSuccess: onClose,
            },
        );

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Upraviť fotku</DialogTitle>
                    <DialogDescription>
                        Ťuknite na miesto, ktoré musí zostať viditeľné pri
                        orezaní.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-5 md:grid-cols-[1fr_200px]">
                    <button
                        type="button"
                        onClick={pickFocal}
                        onKeyDown={nudgeFocal}
                        className="relative w-full cursor-crosshair bg-photo-bg"
                        aria-label={`Ohnisko fotky, posúvajte šípkami. Vodorovne ${focal.x} %, zvisle ${focal.y} %`}
                    >
                        {photo.thumb && (
                            <img
                                src={photo.thumb}
                                alt=""
                                className="block h-auto w-full"
                                draggable={false}
                            />
                        )}
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-primary/60 text-white shadow"
                            style={{ left: `${focal.x}%`, top: `${focal.y}%` }}
                        >
                            <Crosshair className="size-4" />
                        </span>
                    </button>

                    <div className="grid content-start gap-3">
                        <p className="text-sm font-medium">Náhľad orezania</p>
                        <div className="aspect-[2/1] overflow-hidden bg-photo-bg">
                            {photo.thumb && (
                                <img
                                    src={photo.thumb}
                                    alt=""
                                    className="size-full object-cover"
                                    style={{ objectPosition: position }}
                                />
                            )}
                        </div>
                        <div className="aspect-[4/5] w-2/3 overflow-hidden bg-photo-bg">
                            {photo.thumb && (
                                <img
                                    src={photo.thumb}
                                    alt=""
                                    className="size-full object-cover"
                                    style={{ objectPosition: position }}
                                />
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground tabular-nums">
                            Bod: {focal.x} % × {focal.y} %
                        </p>
                    </div>
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="photo-alt">
                        Popis fotky (pre nevidiacich a Google)
                    </Label>
                    <Textarea
                        id="photo-alt"
                        rows={2}
                        value={alt}
                        maxLength={255}
                        placeholder="Nevesta s kyticou lúčnych kvetov a oranžových kál"
                        onChange={(event) => setAlt(event.target.value)}
                    />
                    <InputError message={errors.alt} />
                    <InputError message={errors.focal_x} />
                    <InputError message={errors.focal_y} />
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>
                        Zrušiť
                    </Button>
                    <Button onClick={save} disabled={saving}>
                        {saving && <Spinner />}
                        Uložiť
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
