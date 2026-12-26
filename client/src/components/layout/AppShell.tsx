import type { ReactNode } from 'react';
import { Radio, UserCircle2 } from 'lucide-react';
import { Badge } from '../ui/Badge';

interface AppShellProps {
  children: ReactNode;
  apiHealthy: boolean | null;
}

export function AppShell({ children, apiHealthy }: AppShellProps) {
  return (
    <div className="min-h-screen bg-maastricht text-ivory flex flex-col">
      {/* Subtle top stadium ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,_rgba(55,92,72,0.28),_transparent_70%)]"
      />

      <header className="sticky top-0 z-30 border-b border-vanilla/10 bg-maastricht/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-moss to-shamrock/60 border border-vanilla/20 shadow-sm">
              <Radio className="h-4 w-4 text-ivory" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-ivory">
                  Krikbuzz<span className="text-meat-brown">Live</span>
                </span>
                <Badge tone="live" pulse>
                  Live
                </Badge>
              </div>
              <p className="text-[11px] text-vanilla/70 hidden sm:block">
                Real-time match centre &amp; AI desk
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge tone={apiHealthy ? 'shamrock' : apiHealthy === false ? 'alert' : 'muted'}>
              {apiHealthy === null ? 'API Checking' : apiHealthy ? 'API Online' : 'API Offline'}
            </Badge>
            <button
              type="button"
              disabled
              title="Auth arrives in Phase 2"
              className="inline-flex items-center gap-1.5 rounded-xl border border-vanilla/15 bg-harbor px-3 py-1.5 text-xs font-medium text-vanilla/80 opacity-80 cursor-not-allowed"
            >
              <UserCircle2 className="h-4 w-4 text-meat-brown" aria-hidden="true" />
              <span className="hidden sm:inline">Sign in</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6">
        {children}
      </main>
    </div>
  );
}
