import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Lightbulb, LogOut, Moon, Sun, User, X } from 'lucide-react';
import type { InningsScoreboard, Match } from '@krikbuzz/shared';
import { useAuth } from '../../features/auth/AuthContext';
import { AuthModal } from '../../features/auth/AuthModal';
import {
  getNextFactIndex,
  INDIAN_CRICKET_FACTS,
} from '../../features/facts/indianCricketFacts';
import { useTheme } from '../../features/theme/ThemeContext';

export type MatchOption = Match & { scoreboard?: InningsScoreboard };

interface AppShellProps {
  children: ReactNode;
  apiHealthy: boolean | null;
  matches: MatchOption[];
  selectedMatchId: string;
  onSelectMatch: (matchId: string) => void;
}

export function AppShell({
  children,
  matches,
  selectedMatchId,
  onSelectMatch,
}: AppShellProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [authOpen, setAuthOpen] = useState(false);
  const [factState, setFactState] = useState<{ index: number; key: number } | null>(null);

  useEffect(() => {
    if (!factState) return;
    const timer = window.setTimeout(() => {
      setFactState(null);
    }, 20_000);
    return () => window.clearTimeout(timer);
  }, [factState]);

  function handleFactMeUp() {
    setFactState((prev) => ({
      index: getNextFactIndex(prev?.index ?? null),
      key: Date.now(),
    }));
  }

  return (
    <div className="min-h-screen bg-canvas text-ink-primary flex flex-col">
      {/* Classic Cricbuzz-style authoritative solid top navigation bar */}
      <header className="sticky top-0 z-30 bg-maastricht text-white border-b border-white/10">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 h-14 sm:px-6 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Krikbuzz Live"
              className="h-9 w-9 rounded-full bg-white p-0.5 object-contain shrink-0"
            />
            <div className="flex items-center gap-2.5">
              <span className="text-lg font-extrabold tracking-tight text-white">
                krikbuzz
              </span>
              <span className="hidden xs:inline-flex sm:inline-flex items-center gap-1.5 rounded bg-paradise px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                Live
              </span>
            </div>

            {/* Live Match Switcher Dropdown */}
            {matches.length > 0 && (
              <div className="relative ml-1 sm:ml-3 max-w-[165px] sm:max-w-xs">
                <label htmlFor="match-switcher" className="sr-only">
                  Select live match
                </label>
                <select
                  id="match-switcher"
                  value={selectedMatchId}
                  onChange={(e) => onSelectMatch(e.target.value)}
                  className="w-full appearance-none rounded-md bg-white/10 hover:bg-white/15 border border-white/15 pl-2.5 pr-7 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-meat-brown cursor-pointer truncate"
                >
                  {matches.map((m) => {
                    const sb = m.scoreboard;
                    const scoreLabel = sb
                      ? ` • ${sb.battingTeam} ${sb.runs}/${sb.wickets} (${sb.overs})`
                      : '';
                    return (
                      <option
                        key={m.id}
                        value={m.id}
                        className="bg-maastricht text-white"
                      >
                        {m.teamAShort} vs {m.teamBShort}
                        {scoreLabel}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/75"
                  aria-hidden="true"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Fact button */}
            <button
              type="button"
              onClick={handleFactMeUp}
              className="inline-flex items-center gap-1.5 rounded-md bg-meat-brown px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-maastricht hover:opacity-90 transition-opacity"
              title="Show an Indian cricket fact (20s)"
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fact</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-meat-brown" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-white" aria-hidden="true" />
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs">
                  <span className="font-semibold text-white">{user.name}</span>
                  {user.role === 'admin' && (
                    <span className="rounded bg-meat-brown px-1.5 py-0.2 text-[10px] font-bold uppercase text-maastricht">
                      Admin
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Log out"
                  className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-shamrock px-3 py-1.5 text-xs font-bold text-white hover:bg-moss transition-colors"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>

        {/* Indian Cricket Fact Strip (auto-dismisses after 20s) */}
        {factState !== null && (
          <div className="bg-moss text-white border-t border-white/10">
            <div className="mx-auto max-w-[1440px] px-4 py-2 sm:px-6 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded bg-meat-brown px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-maastricht shrink-0">
                  Fact
                </span>
                <p className="leading-snug">{INDIAN_CRICKET_FACTS[factState.index]}</p>
              </div>
              <button
                type="button"
                onClick={() => setFactState(null)}
                aria-label="Dismiss cricket fact"
                className="rounded p-1 text-white/80 hover:text-white hover:bg-white/10 shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-4 sm:px-6 sm:py-5">
        {children}
      </main>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
