/**
 * Scroll-triggered, time-played reveals for the `reveal`, `reveal-pop` and
 * `draw-in` utilities (styles and the full story in `resources/css/app.css`).
 *
 * Scrubbing the animation by scroll position made it finish within one wheel
 * notch; here scroll only decides *when* it starts, and it then plays at its
 * own pace. Elements are picked up as they enter the DOM (page visits,
 * infinite scroll), so call sites only add the class.
 */

const selector = '.reveal, .reveal-pop, .draw-in';

/** Gap between reveals that start together, so a row comes in one by one. */
const staggerMs = 120;

/** Longest a reveal waits in the queue, so a fast scroll never lags behind. */
const maxDelayMs = 900;

let nextStartAt = 0;

function show(element: HTMLElement | SVGElement, animate: boolean): void {
    if (animate) {
        const now = performance.now();
        const delay = Math.min(Math.max(0, nextStartAt - now), maxDelayMs);

        nextStartAt = now + delay + staggerMs;
        element.style.setProperty('--reveal-delay', `${Math.round(delay)}ms`);
    }

    // A data attribute, not a class: React rewrites `className` on re-render.
    element.dataset.revealed = animate ? 'animate' : 'instant';
}

/** Top-to-bottom, then left-to-right, treating near-equal tops as one row. */
function byReadingOrder(
    first: DOMRectReadOnly,
    second: DOMRectReadOnly,
): number {
    const rowGap = Math.round(first.top / 60) - Math.round(second.top / 60);

    return rowGap || first.left - second.left;
}

let started = false;

export function startScrollReveal(): void {
    if (started) {
        return;
    }

    started = true;

    if (!document.documentElement.classList.contains('reveal-ready')) {
        return;
    }

    /** Watched and not yet shown. */
    const pending = new Set<Element>();
    const measured = new WeakSet<Element>();

    const reveal = (
        found: { element: Element; rect: DOMRectReadOnly; animate: boolean }[],
    ) => {
        found
            .sort((first, second) => byReadingOrder(first.rect, second.rect))
            .forEach(({ element, animate }) => {
                pending.delete(element);
                observer.unobserve(element);
                show(element as HTMLElement | SVGElement, animate);
            });
    };

    const observer = new IntersectionObserver(
        (entries) => {
            const found = [];

            for (const entry of entries) {
                const isFirstLook = !measured.has(entry.target);
                measured.add(entry.target);

                // On screen when it appeared (load, page visit): no motion.
                if (
                    isFirstLook &&
                    entry.boundingClientRect.top < window.innerHeight
                ) {
                    found.push({
                        element: entry.target,
                        rect: entry.boundingClientRect,
                        animate: false,
                    });
                } else if (entry.isIntersecting) {
                    found.push({
                        element: entry.target,
                        rect: entry.boundingClientRect,
                        animate: true,
                    });
                }
            }

            reveal(found);
        },
        { rootMargin: '0px 0px -20% 0px' },
    );

    /**
     * Once scrolling settles, catch what the observer cannot: elements jumped
     * past between two frames (End key, scrollbar drag) are shown as is, and
     * at the very bottom of the page anything on screen plays, because it can
     * never rise to the trigger line.
     */
    let settleTimer = 0;
    const settle = () => {
        const isAtBottom =
            window.scrollY + window.innerHeight >=
            document.documentElement.scrollHeight - 2;
        const found = [];

        for (const element of pending) {
            if (!measured.has(element)) {
                continue;
            }

            const rect = element.getBoundingClientRect();

            if (rect.bottom < 0) {
                found.push({ element, rect, animate: false });
            } else if (isAtBottom && rect.top < window.innerHeight) {
                found.push({ element, rect, animate: true });
            }
        }

        reveal(found);
    };

    window.addEventListener(
        'scroll',
        () => {
            window.clearTimeout(settleTimer);
            settleTimer = window.setTimeout(settle, 150);
        },
        { passive: true },
    );

    /**
     * Keyboard focus can land inside an element still below the trigger line,
     * so show it at once rather than leave a focused control invisible.
     */
    document.addEventListener('focusin', (event) => {
        const found = [];

        for (const element of pending) {
            if (element.contains(event.target as Node)) {
                found.push({
                    element,
                    rect: element.getBoundingClientRect(),
                    animate: false,
                });
            }
        }

        reveal(found);
    });

    const eachMatch = (node: Node, callback: (element: Element) => void) => {
        if (!(node instanceof Element)) {
            return;
        }

        if (node.matches(selector)) {
            callback(node);
        }

        node.querySelectorAll(selector).forEach(callback);
    };

    const watch = (element: Element) => {
        if (!(element as HTMLElement).dataset.revealed) {
            pending.add(element);
            observer.observe(element);
        }
    };

    const forget = (element: Element) => {
        pending.delete(element);
        observer.unobserve(element);
    };

    new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            mutation.addedNodes.forEach((node) => eachMatch(node, watch));
            mutation.removedNodes.forEach((node) => eachMatch(node, forget));
        }
    }).observe(document.body, { childList: true, subtree: true });

    document.querySelectorAll(selector).forEach(watch);
}
