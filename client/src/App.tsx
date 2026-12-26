import { useCallback, useEffect, useState } from 'react';
import { Activity, MessageSquare, Sparkles, Trophy } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { Badge } from './components/ui/Badge';
import { Card } from './components/ui/Card';
import { useAuth } from './features/auth/AuthContext';
import { BallFeed } from './features/feed/BallFeed';
import { ScoreboardCard } from './features/scoreboard/ScoreboardCard';
import { useMatchStream } from './lib/useMatchStream';

type NavTab = 'commentary' | 'predict' | 'chat' | 'ask';

const TABS: { id: NavTab; label: string; icon: typeof Activity }[] = [
  { id: 'commentary', label: 'Ball Feed', icon: Activity },
  { id: 'predict', label: 'Predict & Rank', icon: Trophy },
  { id: 'chat', label: 'Fan Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask Match', icon: Sparkles },
];

export function App() {
  const { user, token } = useAuth();
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('commentary');
  const [simulatingBall, setSimulatingBall] = useState(false);

  const {
    match,
    balls,
    scoreboard,
    loading,
    error,
    connectionState,
    simulatedOffline,
    caughtUpNotice,
    toggleSimulatedOffline,
    retry,
  } = useMatchStream('demo');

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

  const handleAdminSimulate = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    setSimulatingBall(true);
    try {
      await fetch('/api/matches/demo/simulate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
    } finally {
      setSimulatingBall(false);
    }
  }, [token, user?.role]);

  const lastBall = balls[balls.length - 1];

  return (
    <AppShell apiHealthy={apiHealthy}>
      <div className="space-y-4">
        <ScoreboardCard
          match={match}
          scoreboard={scoreboard}
          lastBall={lastBall}
          loading={loading}
          connectionState={connectionState}
          simulatedOffline={simulatedOffline}
          caughtUpNotice={caughtUpNotice}
          isAdmin={user?.role === 'admin'}
          onToggleOffline={toggleSimulatedOffline}
          onAdminSimulate={handleAdminSimulate}
          simulatingBall={simulatingBall}
        />

        {/* Mobile-first segmented tabs */}
        <nav
          aria-label="Match Centre sections"
          className="grid grid-cols-4 gap-1.5 rounded-2xl bg-harbor p-1.5 border border-vanilla/10 lg:hidden"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition-colors ${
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

        {/* Desktop 2-column split / Mobile single-tab view */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className={`lg:col-span-7 ${activeTab === 'commentary' ? 'block' : 'hidden lg:block'}`}>
            <BallFeed
              balls={balls}
              loading={loading}
              error={error}
              onRetry={retry}
            />
          </div>

          <div className={`lg:col-span-5 space-y-4 ${activeTab === 'commentary' ? 'hidden lg:block' : 'block'}`}>
            {/* Desktop rail tabs */}
            <nav
              aria-label="Interactive match tools"
              className="hidden lg:grid grid-cols-3 gap-1.5 rounded-2xl bg-harbor p-1.5 border border-vanilla/10"
            >
              {TABS.filter((t) => t.id !== 'commentary').map(({ id, label, icon: Icon }) => {
                const active = activeTab === id || (activeTab === 'commentary' && id === 'predict');
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveTab(id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-slate-teal text-meat-brown border border-meat-brown/30 shadow-sm'
                        : 'text-vanilla/75 hover:text-ivory hover:bg-slate-teal/40'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            {(activeTab === 'predict' || activeTab === 'commentary') && (
              <Card className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
                    Over Predictions &amp; Leaderboard
                  </h2>
                  <Badge tone="gold">Phase 5</Badge>
                </div>
                <p className="text-xs text-vanilla/70 leading-relaxed">
                  Predict runs (`0-5`, `6-10`, `11+`) for the upcoming over and earn live leaderboard points. Arriving next in Phase 5.
                </p>
              </Card>
            )}

            {activeTab === 'chat' && (
              <Card className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
                    Live Fan Chat
                  </h2>
                  <Badge tone="shamrock">Phase 6</Badge>
                </div>
                <p className="text-xs text-vanilla/70 leading-relaxed">
                  Real-time moderated stadium chat (5 msgs / 10s rate limit + AI toxicity shield). Arriving in Phase 6.
                </p>
              </Card>
            )}

            {activeTab === 'ask' && (
              <Card className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
                    Ask the Match
                  </h2>
                  <Badge tone="moss">Phase 7</Badge>
                </div>
                <p className="text-xs text-vanilla/70 leading-relaxed">
                  Ask stats questions grounded strictly on live PostgreSQL match data. Arriving in Phase 7.
                </p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default App;
