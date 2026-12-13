import React from 'react';

interface BrandMarkProps {
  variant?: 'auto' | 'dark' | 'light' | 'black' | 'white';
  size?: number;
  className?: string;
}

export default function BrandMark({
  variant = 'auto',
  size = 36,
  className = '',
}: BrandMarkProps) {
  if (variant === 'auto') {
    return (
      <>
        <img
          src="/brand/cubiq-symbol-light.svg"
          alt="CUBIQ Logo"
          width={size}
          height={size}
          className={`block dark:hidden object-contain shrink-0 ${className}`.trim()}
        />
        <img
          src="/brand/cubiq-symbol-dark.svg"
          alt="CUBIQ Logo"
          width={size}
          height={size}
          className={`hidden dark:block object-contain shrink-0 ${className}`.trim()}
        />
      </>
    );
  }

  const srcMap: Record<Exclude<NonNullable<BrandMarkProps['variant']>, 'auto'>, string> = {
    dark: '/brand/cubiq-symbol-dark.svg',
    light: '/brand/cubiq-symbol-light.svg',
    black: '/brand/cubiq-symbol-black.svg',
    white: '/brand/cubiq-symbol-white.svg',
  };

  return (
    <img
      src={srcMap[variant]}
      alt="CUBIQ Logo"
      width={size}
      height={size}
      className={`object-contain shrink-0 ${className}`.trim()}
    />
  );
}
