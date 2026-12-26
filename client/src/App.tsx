import { useCallback, useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { AppShell, type MatchOption } from './components/layout/AppShell';
import { AskMatchPanel } from './features/ask/AskMatchPanel';
import { useAuth } from './features/auth/AuthContext';
import { FanChatPanel } from './features/chat/FanChatPanel';
import { BallFeed } from './features/feed/BallFeed';
import { InningsSummaryBanner } from './features/feed/InningsSummaryBanner';
import { NewsSidebar } from './features/news/NewsSidebar';
import { PredictionsPanel } from './features/predictions/PredictionsPanel';
import { FullScorecard } from './features/scoreboard/FullScorecard';
import { ScoreboardCard } from './features/scoreboard/ScoreboardCard';
import { VictoryOverlay } from './features/scoreboard/VictoryOverlay';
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
  const [matches, setMatches] = useState<MatchOption[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string>(() => {
    try {
      return localStorage.getItem('krikbuzz_selected_match') || 'demo';
    } catch {
      return 'demo';
    }
  });
  const [matchTab, setMatchTab] = useState<MatchTab>('commentary');
  const [engageTab, setEngageTab] = useState<EngageTab>('predict');
  const [simulatingBall, setSimulatingBall] = useState(false);
  // Collapsible right-hand cricket news card, visible by default
  const [newsOpen, setNewsOpen] = useState(true);

  const handleSelectMatch = useCallback((id: string) => {
    setSelectedMatchId(id);
    try {
      localStorage.setItem('krikbuzz_selected_match', id);
    } catch {
      // ignore
    }
  }, []);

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
    boundaryBurst,
    victory,
    audioCommentaryEnabled,
    cachedAt,
    dismissVictory,
    toggleAudioCommentary,
    toggleSimulatedOffline,
    retry,
  } = useMatchStream(selectedMatchId);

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

    const loadMatches = () => {
      fetch('/api/matches')
        .then((res) => res.json())
        .then((data) => {
          if (!cancelled && Array.isArray(data?.matches)) {
            setMatches(data.matches);
          }
        })
        .catch(() => undefined);
    };

    loadMatches();
    const interval = window.setInterval(loadMatches, 6000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  const handleAdminSimulate = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    setSimulatingBall(true);
    try {
      await fetch(`/api/matches/${selectedMatchId}/simulate`, {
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
  }, [selectedMatchId, token, user?.role]);

  const lastBall = balls[balls.length - 1];

  return (
    <AppShell
      apiHealthy={apiHealthy}
      matches={matches}
      selectedMatchId={selectedMatchId}
      onSelectMatch={handleSelectMatch}
    >
      <div className="flex flex-col lg:flex-row gap-4 items-stretch">
        {/* Main Match Centre — automatically expands when News sidebar is collapsed */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          <ScoreboardCard
            match={match}
            scoreboard={scoreboard}
            lastBall={lastBall}
            boundaryBurst={boundaryBurst}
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
                className="flex items-center justify-between border border-[var(--border-hairline)] border-t-[3px] border-t-shamrock bg-[#f4f7f5] dark:bg-[#0d2d38] rounded-lg px-2 shadow-card"
              >
                <div className="flex items-center">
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
                </div>

                {'speechSynthesis' in window && (
                  <button
                    type="button"
                    onClick={toggleAudioCommentary}
                    aria-pressed={audioCommentaryEnabled}
                    title={
                      audioCommentaryEnabled
                        ? 'Mute live commentary audio'
                        : 'Listen to live commentary audio'
                    }
                    className={`mr-1 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                      audioCommentaryEnabled
                        ? 'bg-shamrock text-white'
                        : 'bg-surface-2 text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {audioCommentaryEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">
                      {audioCommentaryEnabled ? 'Live Audio On' : 'Audio'}
                    </span>
                  </button>
                )}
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
                className="flex border border-[var(--border-hairline)] border-t-[3px] border-t-meat-brown bg-[#faf7ee] dark:bg-[#132f3a] rounded-lg px-2 shadow-card"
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
                          ? 'border-meat-brown text-amber-800 dark:text-meat-brown'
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
                  matchId={selectedMatchId}
                  match={match}
                  balls={balls}
                  leaderboard={leaderboard}
                  predictionNotice={predictionNotice}
                />
              )}
              {engageTab === 'chat' && (
                <FanChatPanel matchId={selectedMatchId} messages={chatMessages} />
              )}
              {engageTab === 'ask' && <AskMatchPanel matchId={selectedMatchId} />}
            </div>
          </div>
        </div>

        {/* Box 3 (Extreme Right): Collapsible Cricket News Card */}
        <NewsSidebar open={newsOpen} onToggle={() => setNewsOpen((prev) => !prev)} />
      </div>

      <VictoryOverlay victory={victory} onClose={dismissVictory} />
    </AppShell>
  );
}

export default App;
