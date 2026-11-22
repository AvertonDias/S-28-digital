import React from 'react';
import { prefetchRoute } from '@/route-loaders';

export default function Link({
  href,
  children,
  className,
  prefetch,
  replace,
  scroll,
  shallow,
  passHref,
  locale,
  onClick,
  onMouseEnter,
  onTouchStart,
  onFocus,
  ...props
}: any) {
  const isInternal = typeof href === 'string' && href.startsWith('/') && !props.target;

  const handlePrefetch = () => {
    if (isInternal && prefetch !== false) {
      prefetchRoute(href);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (typeof onClick === 'function') {
      onClick(e);
    }
    if (
      isInternal &&
      !e.defaultPrevented &&
      e.button === 0 && // Left click
      !e.metaKey &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.shiftKey
    ) {
      e.preventDefault();
      const current = window.location.pathname + window.location.search;
      if (current === href) return;
      const prevPath = window.location.pathname;
      if (replace) {
        window.history.replaceState({}, '', href);
      } else {
        window.history.pushState({}, '', href);
      }
      window.dispatchEvent(new Event('app-navigation-change'));
      if (scroll !== false && prevPath !== window.location.pathname) {
        window.scrollTo(0, 0);
      }
    }
  };

  return (
    <a
      href={href}
      className={className}
      onClick={handleClick}
      onMouseEnter={(e) => {
        handlePrefetch();
        if (typeof onMouseEnter === 'function') onMouseEnter(e);
      }}
      onTouchStart={(e) => {
        handlePrefetch();
        if (typeof onTouchStart === 'function') onTouchStart(e);
      }}
      onFocus={(e) => {
        handlePrefetch();
        if (typeof onFocus === 'function') onFocus(e);
      }}
      {...props}
    >
      {children}
    </a>
  );
}
