import React from 'react';

interface BrandMarkProps {
  className?: string;
  variant?: 'forest' | 'cream' | 'obsidian' | 'light';
}

const LOGO_SRC = '/assets/aistudio/WhatsApp_Image_2026-12-14_at_6.45.22_PM_36eeca80.jpeg';

/**
 * IDEA BRIDGE brand mark using the official supplied logo artwork.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-9 h-9',
  variant = 'light',
}) => {
  const isDark = variant === 'cream' || variant === 'obsidian';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl overflow-hidden bg-white p-0.5 shrink-0 ${
        isDark
          ? 'border border-[#2DD4BF]/35 shadow-xs'
          : 'border border-[#CBD5E1] shadow-xs'
      } ${className}`}
    >
      <img
        src={LOGO_SRC}
        alt="IDEA BRIDGE Logo"
        className="w-full h-full object-contain"
      />
    </span>
  );
};
