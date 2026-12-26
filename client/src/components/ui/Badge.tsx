import type { ReactNode } from 'react';

type BadgeTone = 'live' | 'gold' | 'shamrock' | 'moss' | 'muted' | 'alert';

const toneClasses: Record<BadgeTone, string> = {
  live: 'bg-paradise/15 text-paradise border-paradise/35',
  alert: 'bg-paradise/20 text-paradise border-paradise/45',
  gold: 'bg-meat-brown/15 text-meat-brown border-meat-brown/35',
  shamrock: 'bg-shamrock/15 text-shamrock border-shamrock/35',
  moss: 'bg-moss/40 text-vanilla border-vanilla/20',
  muted: 'bg-slate-teal/70 text-vanilla/85 border-vanilla/15',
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${toneClasses[tone]} ${className}`}
    >
      {pulse && (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-paradise opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-paradise" />
        </span>
      )}
      {children}
    </span>
  );
}
