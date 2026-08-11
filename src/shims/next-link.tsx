import React from 'react';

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
  ...props
}: any) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      !e.defaultPrevented &&
      e.button === 0 && // Left click
      !e.metaKey &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.shiftKey
    ) {
      e.preventDefault();
      window.history.pushState({}, '', href);
      window.dispatchEvent(new Event('app-navigation-change'));
    }
  };

  return (
    <a href={href} className={className} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}

