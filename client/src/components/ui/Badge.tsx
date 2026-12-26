import type { ReactNode } from 'react';

type BadgeTone = 'live' | 'gold' | 'shamrock' | 'moss' | 'aqua' | 'crimson' | 'muted' | 'alert';

const toneClasses: Record<BadgeTone, string> = {
  live: 'bg-paradise text-white border-transparent',
  alert: 'bg-paradise/15 text-paradise border-paradise/30',
  crimson: 'bg-crimson text-white border-transparent',
  gold: 'bg-meat-brown text-maastricht border-transparent',
  shamrock: 'bg-shamrock text-white border-transparent',
  aqua: 'bg-surface-2 text-ink-secondary border-transparent',
  moss: 'bg-moss text-white border-transparent',
  muted: 'bg-surface-2 text-ink-muted border-transparent',
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  pulse?: boolean;
  className?: string;
}

export function Badge({ tone = 'muted', children, pulse = false, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase border ${toneClasses[tone]} ${className}`}
    >
      {pulse && (
        <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
      )}
      {children}
    </span>
  );
}
