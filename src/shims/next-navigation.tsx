import { useState, useEffect, useCallback, useMemo } from 'react';

const NAV_EVENT = 'app-navigation-change';

function getCurrentPathname() {
  return typeof window !== 'undefined' ? window.location.pathname : '/';
}

function getCurrentSearch() {
  return typeof window !== 'undefined' ? window.location.search : '';
}

export function usePathname() {
  const [pathname, setPathname] = useState(getCurrentPathname);

  useEffect(() => {
    const handleNavChange = () => {
      const next = getCurrentPathname();
      setPathname((prev) => (prev === next ? prev : next));
    };

    window.addEventListener(NAV_EVENT, handleNavChange);
    window.addEventListener('popstate', handleNavChange);

    return () => {
      window.removeEventListener(NAV_EVENT, handleNavChange);
      window.removeEventListener('popstate', handleNavChange);
    };
  }, []);

  return pathname;
}

export function useRouter() {
  const push = useCallback((href: string) => {
    if (typeof window === 'undefined') return;
    const current = window.location.pathname + window.location.search;
    if (current === href) return;
    const prevPath = window.location.pathname;
    window.history.pushState({}, '', href);
    window.dispatchEvent(new Event(NAV_EVENT));
    if (prevPath !== window.location.pathname) {
      window.scrollTo(0, 0);
    }
  }, []);

  const replace = useCallback((href: string) => {
    if (typeof window === 'undefined') return;
    const current = window.location.pathname + window.location.search;
    if (current === href) return;
    const prevPath = window.location.pathname;
    window.history.replaceState({}, '', href);
    window.dispatchEvent(new Event(NAV_EVENT));
    if (prevPath !== window.location.pathname) {
      window.scrollTo(0, 0);
    }
  }, []);

  const back = useCallback(() => {
    if (typeof window !== 'undefined') window.history.back();
  }, []);

  const forward = useCallback(() => {
    if (typeof window !== 'undefined') window.history.forward();
  }, []);

  const prefetch = useCallback(() => {}, []);

  return useMemo(
    () => ({ push, replace, back, forward, prefetch }),
    [push, replace, back, forward, prefetch]
  );
}

export function useSearchParams() {
  const [search, setSearch] = useState(getCurrentSearch);

  useEffect(() => {
    const handleNavChange = () => {
      const next = getCurrentSearch();
      setSearch((prev) => (prev === next ? prev : next));
    };

    window.addEventListener(NAV_EVENT, handleNavChange);
    window.addEventListener('popstate', handleNavChange);

    return () => {
      window.removeEventListener(NAV_EVENT, handleNavChange);
      window.removeEventListener('popstate', handleNavChange);
    };
  }, []);

  return useMemo(() => new URLSearchParams(search), [search]);
}

