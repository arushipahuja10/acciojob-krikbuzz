import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { AskMatchPanel } from './features/ask/AskMatchPanel';
import { useAuth } from './features/auth/AuthContext';
import { FanChatPanel } from './features/chat/FanChatPanel';
import { BallFeed } from './features/feed/BallFeed';
import { InningsSummaryBanner } from './features/feed/InningsSummaryBanner';
import { NewsSidebar } from './features/news/NewsSidebar';
import { PredictionsPanel } from './features/predictions/PredictionsPanel';
import { FullScorecard } from './features/scoreboard/FullScorecard';
import { ScoreboardCard } from './features/scoreboard/ScoreboardCard';
import { useMatchStream } from './lib/useMatchStream';

type MatchTab = 'commentary' | 'scorecard';
type EngageTab = 'predict' | 'chat' | 'ask';

const MATCH_TABS: { id: MatchTab; label: string }[] = [
  { id: 'commentary', label: 'Commentary' },
  { id: 'scorecard', label: 'Scorecard' },
];

const ENGAGE_TABS: { id: EngageTab; label: string }[] = [
  { id: 'predict', label: 'Predictions' },
  { id: 'chat', label: 'Fan Chat' },
  { id: 'ask', label: 'Ask Stats' },
];

export function App() {
  const { user, token } = useAuth();
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [matchTab, setMatchTab] = useState<MatchTab>('commentary');
  const [engageTab, setEngageTab] = useState<EngageTab>('predict');
  const [simulatingBall, setSimulatingBall] = useState(false);
  // Collapsible right-hand cricket news card, visible by default
  const [newsOpen, setNewsOpen] = useState(true);

  const {
    match,
    balls,
    scoreboard,
    leaderboard,
    chatMessages,
    inningsSummaries,
    loading,
    error,
    connectionState,
    simulatedOffline,
    caughtUpNotice,
    predictionNotice,
    cachedAt,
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
      <div className="flex flex-col lg:flex-row gap-4 items-stretch">
        {/* Main Match Centre — automatically expands when News sidebar is collapsed */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          <ScoreboardCard
            match={match}
            scoreboard={scoreboard}
            lastBall={lastBall}
            loading={loading}
            connectionState={connectionState}
            simulatedOffline={simulatedOffline}
            caughtUpNotice={caughtUpNotice}
            cachedAt={cachedAt}
            isAdmin={user?.role === 'admin'}
            onToggleOffline={toggleSimulatedOffline}
            onAdminSimulate={handleAdminSimulate}
            simulatingBall={simulatingBall}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Box 1: Match Coverage (Commentary & Scorecard) */}
            <div className="lg:col-span-7 space-y-3">
              <nav
                aria-label="Match coverage tabs"
                className="flex border-b border-[var(--border-hairline)] bg-surface rounded-t-lg px-2 shadow-card"
              >
                {MATCH_TABS.map(({ id, label }) => {
                  const active = matchTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMatchTab(id)}
                      className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors ${
                        active
                          ? 'border-shamrock text-moss dark:text-shamrock'
                          : 'border-transparent text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </nav>

              {matchTab === 'scorecard' ? (
                <FullScorecard match={match} balls={balls} />
              ) : (
                <div className="space-y-3">
                  <InningsSummaryBanner summaries={inningsSummaries} />
                  <BallFeed
                    balls={balls}
                    loading={loading}
                    error={error}
                    onRetry={retry}
                  />
                </div>
              )}
            </div>

            {/* Box 2: Fan Engagement (Predictions, Fan Chat & Ask Stats) */}
            <div className="lg:col-span-5 space-y-3">
              <nav
                aria-label="Fan interaction tabs"
                className="flex border-b border-[var(--border-hairline)] bg-surface rounded-t-lg px-2 shadow-card"
              >
                {ENGAGE_TABS.map(({ id, label }) => {
                  const active = engageTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setEngageTab(id)}
                      className={`flex-1 whitespace-nowrap px-3 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors ${
                        active
                          ? 'border-shamrock text-moss dark:text-shamrock'
                          : 'border-transparent text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </nav>

              {engageTab === 'predict' && (
                <PredictionsPanel
                  matchId="demo"
                  match={match}
                  balls={balls}
                  leaderboard={leaderboard}
                  predictionNotice={predictionNotice}
                />
              )}
              {engageTab === 'chat' && (
                <FanChatPanel matchId="demo" messages={chatMessages} />
              )}
              {engageTab === 'ask' && <AskMatchPanel matchId="demo" />}
            </div>
          </div>
        </div>

        {/* Box 3 (Extreme Right): Collapsible Cricket News Card */}
        <NewsSidebar open={newsOpen} onToggle={() => setNewsOpen((prev) => !prev)} />
      </div>
    </AppShell>
  );
}

export default App;
