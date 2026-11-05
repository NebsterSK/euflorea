import { useEffect, useState } from 'react';

/**
 * True once the window is scrolled past `offset` pixels. Re-renders only
 * when that flips, not on every scroll event.
 */
export function useIsScrolled(offset = 8): boolean {
    const [isScrolled, setIsScrolled] = useState(false);

    useEffect(() => {
        const update = () => setIsScrolled(window.scrollY > offset);

        update();
        window.addEventListener('scroll', update, { passive: true });

        return () => window.removeEventListener('scroll', update);
    }, [offset]);

    return isScrolled;
}
