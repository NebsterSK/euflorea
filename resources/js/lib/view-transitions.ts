import type { VisitOptions } from '@inertiajs/core';

/**
 * Page transitions for the public site (View Transitions API through
 * Inertia's `viewTransition` visit option; styles in `app.css`). Browsers
 * without the API and visitors who prefer reduced motion just swap pages.
 */

/** Album whose gallery card and album page morph into each other. */
let morphingAlbum: string | null = null;

/**
 * Remember the album a visit morphs from/to, so the page being rendered can
 * name its matching card or print (see `AlbumCard`, `GalleryShow`).
 */
export function startAlbumMorph(slug: string): void {
    morphingAlbum = slug;
}

export function isMorphingAlbum(slug: string): boolean {
    return morphingAlbum === slug;
}

/**
 * Give `element` an inline `view-transition-name`, taking it away from any
 * other element that still holds it inline (e.g. the card a previous morph
 * landed on). Two elements with one name would cancel the transition.
 */
export function claimTransitionName(
    element: HTMLElement | null,
    name: string,
): void {
    document
        .querySelectorAll<HTMLElement>(`[style*="${name}"]`)
        .forEach((holder) => {
            if (holder !== element) {
                holder.style.removeProperty('view-transition-name');
            }
        });
    element?.style.setProperty('view-transition-name', name);
}

/**
 * Turn the page sideways for the next visit ("Ďalší album"): the album
 * slides out to the left and the next one comes in from the right.
 */
export function turnPageForward(): void {
    document.documentElement.setAttribute('data-page-turn', 'forward');
}

const sitePath = /^\/($|galeria(\/|$)|kontakt$|ochrana-osobnych-udajov$)/;

function isSitePath(path: string): boolean {
    return sitePath.test(path);
}

/**
 * The header keeps still during a page change, but only when it is on
 * screen: a header scrolled out of view would otherwise slide in from above.
 */
function pinHeaderIfVisible(): void {
    const header = document.querySelector<HTMLElement>('[data-site-header]');
    const isVisible =
        header !== null && header.getBoundingClientRect().bottom > 0;

    document.documentElement.toggleAttribute('data-pin-header', isVisible);
}

/**
 * `defaults.visitOptions` for `createInertiaApp`: plain GET visits between
 * public pages animate; partial reloads, form posts, the admin and visits
 * that already chose their own transition are left alone.
 */
export function siteVisitOptions(
    href: string,
    options: VisitOptions,
): Partial<VisitOptions> {
    const target = new URL(href, window.location.origin);
    const isPlainVisit =
        (options.method ?? 'get') === 'get' &&
        !options.only?.length &&
        !options.preserveState;

    if (
        options.viewTransition ||
        !isPlainVisit ||
        !isSitePath(window.location.pathname) ||
        !isSitePath(target.pathname) ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return {};
    }

    pinHeaderIfVisible();
    document.documentElement.setAttribute('data-page-visit', '');

    return {
        viewTransition: (transition) => {
            // A skipped transition rejects `finished`; the cleanup runs anyway.
            void transition.finished
                .catch(() => undefined)
                .finally(() => {
                    morphingAlbum = null;
                    document.documentElement.removeAttribute('data-page-visit');
                    document.documentElement.removeAttribute('data-page-turn');
                });
        },
    };
}

/**
 * Run a React state update inside a view transition (for in-page changes
 * such as opening the lightbox). Falls back to a plain update without the
 * API or with reduced motion. `update` must flush synchronously
 * (`flushSync`) so the new state is in the DOM when it returns.
 */
export function withViewTransition(
    update: () => void,
    onFinished?: () => void,
): void {
    if (
        !document.startViewTransition ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        update();
        onFinished?.();

        return;
    }

    // An in-page change: never the page lift, even if a cancelled visit left
    // its marker behind.
    document.documentElement.removeAttribute('data-page-visit');

    // No awaiting a frame here: rendering is paused until the callback ends.
    const transition = document.startViewTransition(update);

    void transition.ready.catch(() => undefined);
    void transition.finished
        .catch(() => undefined)
        .finally(() => onFinished?.());
}

export function isInViewport(element: Element): boolean {
    const rect = element.getBoundingClientRect();

    return rect.bottom > 0 && rect.top < window.innerHeight;
}
