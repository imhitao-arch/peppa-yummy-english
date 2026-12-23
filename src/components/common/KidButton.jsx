import React from 'react';
import { audioManager } from '../../utils/audioManager';

const VARIANTS = {
  pink: 'bg-peppa-pink border-peppa-pink-dark text-white',
  sky: 'bg-peppa-sky border-peppa-sky-dark text-white',
  butter: 'bg-peppa-butter border-peppa-butter-dark text-peppa-cocoa',
  mint: 'bg-peppa-mint border-peppa-mint-dark text-peppa-cocoa',
  berry: 'bg-peppa-berry border-peppa-berry-dark text-white',
  white: 'bg-white border-amber-200 text-peppa-cocoa',
};

/**
 * 面向 5 岁儿童的 3D 大触控圆角按钮（默认最小高度 56px，带清脆点击音效）
 */
export function KidButton({
  children,
  onClick,
  variant = 'pink',
  size = 'md',
  className = '',
  disabled = false,
  silent = false,
  type = 'button',
  ...rest
}) {
  const sizeClass =
    size === 'lg'
      ? 'min-h-[64px] px-7 py-3.5 text-xl rounded-[26px]'
      : size === 'sm'
      ? 'min-h-[44px] px-4 py-2 text-sm rounded-2xl'
      : 'min-h-[54px] px-5 py-2.5 text-base rounded-[22px]';

  const handleClick = (event) => {
    if (disabled) return;
    if (!silent) audioManager.playPop();
    onClick?.(event);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`toy-press inline-flex items-center justify-center gap-2 border-b-[5px] font-bold shadow-md transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 ${
        VARIANTS[variant] || VARIANTS.pink
      } ${sizeClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
