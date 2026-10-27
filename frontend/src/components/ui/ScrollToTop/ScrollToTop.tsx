import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ScrollToTop = () => {
    const { pathname, search, hash } = useLocation();
    useEffect(() => {
        const previous = window.history.scrollRestoration;
        window.history.scrollRestoration = 'manual';
        return () => { window.history.scrollRestoration = previous; };
    }, []);
    useLayoutEffect(() => {
        if (!hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, [pathname, search, hash]);
    return null;
};

export default ScrollToTop;
