import React, { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface ProgressiveImageProps {
  src?: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  fallbackIcon?: React.ReactNode;
}

/**
 * Lazy-loaded image with smooth blur-to-sharp progressive reveal and zero-broken-image fallback.
 */
export function ProgressiveImage({
  src,
  alt,
  className = '',
  containerClassName = '',
  fallbackIcon,
}: ProgressiveImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    // Keep brief progressive reveal even for cached images, then settle cleanly
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      const raf = window.requestAnimationFrame(() => setLoaded(true));
      return () => window.cancelAnimationFrame(raf);
    }
    setLoaded(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative overflow-hidden bg-[#EDF1F9] dark:bg-[#16213A] text-[var(--tadbir-text-muted)] dark:text-slate-400 flex items-center justify-center ${containerClassName}`}
      >
        {fallbackIcon ?? <ImageOff className="w-5 h-5 opacity-75" />}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#EDF1F9] dark:bg-[#16213A] ${containerClassName}`}
    >
      {/* Subtle animated shimmer underneath until image finishes decoding */}
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 woodsy-skeleton pointer-events-none"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-[filter,transform,opacity] duration-500 ease-out will-change-[filter,transform,opacity] ${
          loaded
            ? 'blur-0 scale-100 opacity-100'
            : 'blur-[12px] scale-[1.06] opacity-75'
        } ${className}`}
      />
    </div>
  );
}
