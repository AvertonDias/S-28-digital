import { useState, useEffect } from 'react';

const NAV_EVENT = 'app-navigation-change';

export function usePathname() {
  const [pathname, setPathname] = useState(window.location.pathname);

  useEffect(() => {
    const handleNavChange = () => {
      setPathname(window.location.pathname);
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
  const push = (href: string) => {
    window.history.pushState({}, '', href);
    window.dispatchEvent(new Event(NAV_EVENT));
  };

  const replace = (href: string) => {
    window.history.replaceState({}, '', href);
    window.dispatchEvent(new Event(NAV_EVENT));
  };

  const back = () => {
    window.history.back();
  };

  const forward = () => {
    window.history.forward();
  };

  const prefetch = () => {};

  return { push, replace, back, forward, prefetch };
}

export function useSearchParams() {
  const [searchParams, setSearchParams] = useState(new URLSearchParams(window.location.search));

  useEffect(() => {
    const handleNavChange = () => {
      setSearchParams(new URLSearchParams(window.location.search));
    };

    window.addEventListener(NAV_EVENT, handleNavChange);
    window.addEventListener('popstate', handleNavChange);

    return () => {
      window.removeEventListener(NAV_EVENT, handleNavChange);
      window.removeEventListener('popstate', handleNavChange);
    };
  }, []);

  return searchParams;
}
