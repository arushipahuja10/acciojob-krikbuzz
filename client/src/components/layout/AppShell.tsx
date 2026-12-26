import { useState, type ReactNode } from 'react';
import { LogOut, Radio, UserCircle2 } from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { AuthModal } from '../../features/auth/AuthModal';
import { Badge } from '../ui/Badge';

interface AppShellProps {
  children: ReactNode;
  apiHealthy: boolean | null;
}

export function AppShell({ children, apiHealthy }: AppShellProps) {
  const { user, logout } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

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

            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-vanilla/15 bg-harbor px-3 py-1.5 text-xs">
                  <span className="font-semibold text-ivory">{user.name}</span>
                  <Badge tone={user.role === 'admin' ? 'gold' : 'moss'}>
                    {user.role}
                  </Badge>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Log out"
                  className="inline-flex items-center gap-1 rounded-xl border border-vanilla/15 bg-harbor px-2.5 py-1.5 text-xs font-medium text-vanilla/85 hover:bg-slate-teal hover:text-ivory transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-meat-brown/35 bg-harbor px-3 py-1.5 text-xs font-semibold text-meat-brown hover:bg-slate-teal transition-colors"
              >
                <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6">
        {children}
      </main>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
