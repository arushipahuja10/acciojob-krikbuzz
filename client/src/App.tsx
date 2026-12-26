import { useEffect, useState } from 'react';
import { Activity, MessageSquare, Sparkles, Trophy } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { Badge } from './components/ui/Badge';
import { Card } from './components/ui/Card';
import { Skeleton } from './components/ui/Skeleton';

type NavTab = 'commentary' | 'predict' | 'chat' | 'ask';

const TABS: { id: NavTab; label: string; icon: typeof Activity }[] = [
  { id: 'commentary', label: 'Ball Feed', icon: Activity },
  { id: 'predict', label: 'Predict & Rank', icon: Trophy },
  { id: 'chat', label: 'Fan Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask Match', icon: Sparkles },
];

export function App() {
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('commentary');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setApiHealthy(data?.status === 'ok');
      })
      .catch(() => {
        if (!cancelled) setApiHealthy(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppShell apiHealthy={apiHealthy}>
      <div className="space-y-4">
        {/* Hero Scoreboard Shell (populated with live WebSocket state in Phase 3 & 4) */}
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-r from-moss/35 via-harbor to-harbor px-4 py-3 border-b border-vanilla/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge tone="moss">Demo Match</Badge>
              <span className="text-xs font-medium text-vanilla/85">
                Royal Challengers vs Mumbai Mavericks
              </span>
            </div>
            <span className="font-mono text-xs text-vanilla/70 tabular-nums">
              T20 • 1st Innings
            </span>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-vanilla/70 font-semibold">
                  RCB Batting
                </p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums text-ivory">
                    0/0
                  </span>
                  <span className="font-mono text-base sm:text-lg text-meat-brown tabular-nums font-semibold">
                    (0.0 ov)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs sm:text-sm">
                <div className="rounded-xl bg-maastricht/70 border border-vanilla/10 px-3 py-2">
                  <span className="block text-[10px] uppercase tracking-wider text-vanilla/65">
                    CRR
                  </span>
                  <span className="font-mono font-semibold text-shamrock tabular-nums">0.00</span>
                </div>
                <div className="rounded-xl bg-maastricht/70 border border-vanilla/10 px-3 py-2">
                  <span className="block text-[10px] uppercase tracking-wider text-vanilla/65">
                    Over Bucket
                  </span>
                  <span className="font-mono font-semibold text-meat-brown tabular-nums">
                    Phase 5
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-vanilla/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-vanilla/75">
                <span>This over:</span>
                <div className="flex items-center gap-1.5" aria-label="Current over balls">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-vanilla/15 bg-maastricht/70 font-mono text-xs text-vanilla/50"
                    >
                      ·
                    </span>
                  ))}
                </div>
              </div>
              <span className="text-xs text-vanilla/65">
                Phase 1 Foundation Ready — Ball simulator starts in Phase 3
              </span>
            </div>
          </div>
        </Card>

        {/* Mobile-first segmented navigation */}
        <nav
          aria-label="Match Centre sections"
          className="grid grid-cols-4 gap-1.5 rounded-2xl bg-harbor p-1.5 border border-vanilla/10"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-slate-teal text-meat-brown border border-meat-brown/30 shadow-sm'
                    : 'text-vanilla/75 hover:text-ivory hover:bg-slate-teal/40'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Phase 1 Module Preview Placeholder */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
              {TABS.find((t) => t.id === activeTab)?.label}
            </h2>
            <Badge tone="gold">Phase 1 Shell</Badge>
          </div>
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-11/12" />
            <Skeleton className="h-12 w-4/5" />
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

export default App;
