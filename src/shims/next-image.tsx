import React from 'react';

export default function Image({
  src,
  alt,
  className,
  unoptimized,
  priority,
  fill,
  quality,
  layout,
  objectFit,
  objectPosition,
  ...props
}: any) {
  return <img src={src} alt={alt} className={className} {...props} />;
}

