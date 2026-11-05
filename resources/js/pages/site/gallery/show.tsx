import { Link } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Lightbox } from '@/components/gallery/lightbox';
import { CtaSection } from '@/components/site/cta-section';
import { Eyebrow } from '@/components/site/paper';
import { useGalleryColumns } from '@/hooks/use-gallery-columns';
import {
    isInViewport,
    startAlbumMorph,
    turnPageForward,
    withViewTransition,
} from '@/lib/view-transitions';
import { index, show } from '@/routes/gallery';

type PlacedPhoto = {
    photo: App.Data.Site.AlbumPageData['photos'][number];
    position: number;
};

/**
 * Fill the columns row by row: each photo goes to the currently shortest
 * column, so the first photos form the top row in album order.
 */
function distributeIntoColumns(
    photos: App.Data.Site.AlbumPageData['photos'],
    columnCount: number,
): PlacedPhoto[][] {
    const columns: PlacedPhoto[][] = Array.from(
        { length: columnCount },
        () => [],
    );
    const columnHeights: number[] = Array(columnCount).fill(0);

    photos.forEach((photo, position) => {
        const shortestColumn = columnHeights.indexOf(
            Math.min(...columnHeights),
        );

        columns[shortestColumn].push({ photo, position });
        columnHeights[shortestColumn] +=
            photo.width > 0 ? photo.height / photo.width : 1;
    });

    return columns;
}

export default function GalleryShow({
    album,
    next,
}: {
    album: App.Data.Site.AlbumPageData;
    next: App.Data.Site.AlbumLinkData | null;
}) {
    const [openIndex, setOpenIndex] = useState<number | null>(null);
    const triggers = useRef<(HTMLButtonElement | null)[]>([]);
    const lastOpened = useRef(0);
    const shown = useRef(0);

    /**
     * Only the photo itself moves in a lightbox transition: every other
     * named part of the page (header, album title, first print) is turned
     * off by `data-lightbox-transition`, or it would paint above the viewer.
     */
    const startLightboxTransition = (origin: HTMLElement | null) => {
        document.documentElement.setAttribute('data-lightbox-transition', '');
        origin?.setAttribute('data-lightbox-origin', '');
    };
    const endLightboxTransition = () => {
        document.documentElement.removeAttribute('data-lightbox-transition');
        document
            .querySelectorAll('[data-lightbox-origin]')
            .forEach((element) =>
                element.removeAttribute('data-lightbox-origin'),
            );
    };

    /**
     * Open the lightbox with the tapped print lifting off its mat into the
     * full-screen view (view transition, `lightbox-photo` in app.css).
     */
    const openPhoto = (position: number) => {
        const trigger = triggers.current[position];

        lastOpened.current = position;
        shown.current = position;
        startLightboxTransition(trigger);
        withViewTransition(() => {
            trigger?.removeAttribute('data-lightbox-origin');
            flushSync(() => setOpenIndex(position));
        }, endLightboxTransition);
    };

    /** Close it with the photo flying back to its print, when that's on screen. */
    const closePhoto = () => {
        const trigger = triggers.current[shown.current];

        if (!trigger || !isInViewport(trigger)) {
            setOpenIndex(null);

            return;
        }

        startLightboxTransition(null);
        withViewTransition(() => {
            flushSync(() => setOpenIndex(null));
            trigger.setAttribute('data-lightbox-origin', '');
        }, endLightboxTransition);
    };
    const photoColumns = distributeIntoColumns(
        album.photos,
        useGalleryColumns(),
    );

    return (
        <>
            <header className="mx-auto flex max-w-page flex-col gap-4 px-6 pt-12 pb-10 lg:px-10 lg:pt-20 lg:pb-14">
                <Link
                    href={index()}
                    onClick={() => startAlbumMorph(album.slug)}
                    className="mb-4 self-start py-2 font-serif text-[21px] leading-[1.3] text-plum italic underline decoration-1 underline-offset-6 transition-colors hover:text-plum-hover lg:text-[22px]"
                >
                    ← Všetky svadby
                </Link>
                <Eyebrow>{album.typeLabel}</Eyebrow>
                <h1 className="font-serif text-[44px] leading-[1.02] text-balance text-plum [view-transition-name:album-title] lg:text-[clamp(44px,5vw,72px)]">
                    {album.title}
                </h1>
                {album.meta && (
                    <p className="text-eyebrow text-rose-text uppercase md:text-xs">
                        {album.meta}
                    </p>
                )}
                {album.description && (
                    <p className="mt-2 max-w-[60ch] text-lead text-text lg:text-lead-lg">
                        {album.description}
                    </p>
                )}
            </header>

            <div className="mx-auto max-w-page px-4 lg:px-10">
                {album.photos.length === 0 ? (
                    <p className="text-copy text-text">
                        Fotky práve pripravujeme.
                    </p>
                ) : (
                    <div className="flex items-start gap-4 lg:gap-6">
                        {photoColumns.map((column, columnIndex) => (
                            <ul
                                key={columnIndex}
                                className="flex min-w-0 flex-1 flex-col gap-4 lg:gap-6"
                            >
                                {column.map(({ photo, position }) => (
                                    <li key={photo.id}>
                                        <button
                                            ref={(element) => {
                                                triggers.current[position] =
                                                    element;
                                            }}
                                            type="button"
                                            onClick={() => openPhoto(position)}
                                            style={
                                                position === 0
                                                    ? {
                                                          viewTransitionName:
                                                              'album-print',
                                                      }
                                                    : undefined
                                            }
                                            aria-label={`Zväčšiť fotku ${position + 1} z ${album.photos.length}${photo.alt ? `: ${photo.alt}` : ''}`}
                                            className="block w-full reveal bg-paper-card p-1.5 shadow-card-sm transition-[translate,box-shadow] duration-500 ease-soft hover:-translate-y-0.5 hover:shadow-card lg:p-2"
                                        >
                                            <img
                                                src={photo.src}
                                                srcSet={photo.srcset}
                                                sizes="(min-width: 1320px) 400px, (min-width: 1024px) 31vw, (min-width: 768px) 46vw, 92vw"
                                                width={photo.width}
                                                height={photo.height}
                                                alt={photo.alt}
                                                loading={
                                                    position < 3
                                                        ? 'eager'
                                                        : 'lazy'
                                                }
                                                decoding="async"
                                                className="block h-auto w-full bg-photo-bg"
                                            />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ))}
                    </div>
                )}

                {next && (
                    <nav
                        aria-label="Ďalší album"
                        className="mt-12 flex flex-col items-end gap-2 border-t border-rule pt-8 lg:mt-16"
                    >
                        <span className="text-eyebrow text-rose-text uppercase md:text-xs">
                            Ďalší album
                        </span>
                        <Link
                            href={show(next.slug)}
                            onClick={turnPageForward}
                            className="py-1 font-serif text-[28px] leading-tight text-plum italic underline decoration-1 underline-offset-6 transition-colors hover:text-plum-hover lg:text-4xl"
                        >
                            {next.title} →
                        </Link>
                    </nav>
                )}
            </div>

            <CtaSection />

            {openIndex !== null && (
                <Lightbox
                    key={openIndex}
                    photos={album.photos}
                    startIndex={openIndex}
                    title={album.title}
                    open
                    onOpenChange={(open) => !open && closePhoto()}
                    onCurrentChange={(index) => {
                        shown.current = index;
                    }}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        triggers.current[lastOpened.current]?.focus();
                    }}
                />
            )}
        </>
    );
}
