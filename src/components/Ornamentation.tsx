import React from 'react';

/**
 * Subtle geometric corner detail (reserved for flagship hero cards)
 */
export function CornerFlourishes({
  color = 'var(--accent-gold)',
  size = 14,
  opacity = 0.35,
}: {
  color?: string;
  size?: number;
  opacity?: number;
}) {
  return (
    <>
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        className="absolute top-2.5 left-2.5 pointer-events-none select-none"
        style={{ opacity }}
      >
        <path d="M 0 12 A 12 12 0 0 1 12 0" stroke={color} strokeWidth="1" fill="none" />
      </svg>

      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        className="absolute top-2.5 right-2.5 pointer-events-none select-none"
        style={{ opacity }}
      >
        <path d="M 16 12 A 12 12 0 0 0 4 0" stroke={color} strokeWidth="1" fill="none" />
      </svg>

      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        className="absolute bottom-2.5 left-2.5 pointer-events-none select-none"
        style={{ opacity }}
      >
        <path d="M 0 4 A 12 12 0 0 0 12 16" stroke={color} strokeWidth="1" fill="none" />
      </svg>

      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        className="absolute bottom-2.5 right-2.5 pointer-events-none select-none"
        style={{ opacity }}
      >
        <path d="M 16 4 A 12 12 0 0 1 4 16" stroke={color} strokeWidth="1" fill="none" />
      </svg>
    </>
  );
}

/**
 * Clean editorial matte surface card with whisper hairline border
 */
export function OrnamentedCard({
  children,
  className = '',
  onClick,
  hasFlourishes = false,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  hasFlourishes?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`relative rounded-2xl bg-bg-card border border-[var(--border-subtle)] text-text-primary transition-colors duration-200 ${
        onClick ? 'cursor-pointer hover:border-accent-gold/55' : ''
      } ${className}`}
    >
      {hasFlourishes && <CornerFlourishes />}
      {children}
    </div>
  );
}

/**
 * Quiet editorial section divider
 */
export function SectionDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-4 py-6 my-2 select-none ${className}`}>
      <span className="h-px flex-1 max-w-28 bg-accent-gold/20" />
      <span className="text-xs text-accent-gold/70 tracking-widest">◆</span>
      <span className="h-px flex-1 max-w-28 bg-accent-gold/20" />
    </div>
  );
}

/**
 * Calm inset panel for quotes, tafsir, and reflections
 */
export function BorderedSubPanel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-[var(--border-subtle)] bg-bg-inset/80 p-5 text-text-primary ${className}`}
    >
      {children}
    </div>
  );
}
