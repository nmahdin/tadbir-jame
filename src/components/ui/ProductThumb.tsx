import React from 'react';
import { Boxes } from 'lucide-react';
import { ProgressiveImage } from './ProgressiveImage';

interface ProductThumbProps {
  src?: string;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-11 h-11 rounded-xl',
  lg: 'w-20 h-20 rounded-2xl',
};

export function ProductThumb({ src, alt, size = 'md', className = '' }: ProductThumbProps) {
  return (
    <ProgressiveImage
      src={src}
      alt={alt}
      containerClassName={`${SIZE_MAP[size]} border border-[var(--tadbir-border)] shrink-0 ${className}`}
      className="hover:scale-[1.04]"
      fallbackIcon={<Boxes className={size === 'lg' ? 'w-7 h-7 text-[var(--tadbir-text-secondary)]' : 'w-4 h-4 text-[var(--tadbir-text-secondary)]'} />}
    />
  );
}
