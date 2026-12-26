import { useState } from 'react';
import { Bell, BellOff, Play, RefreshCw, Sparkles, Wifi, WifiOff } from 'lucide-react';
import type { Ball, InningsScoreboard, Match } from '@krikbuzz/shared';
import { Card } from '../../components/ui/Card';
import { ConfettiBurst } from '../../components/ui/ConfettiBurst';
import { Skeleton } from '../../components/ui/Skeleton';
import { TeamFlag } from '../../components/ui/TeamFlag';
import type { ConnectionState } from '../../lib/useMatchStream';
import {
  getSavedWicketAlertsEnabled,
  isNotificationSupported,
  toggleWicketAlerts,
} from '../../lib/wicketAlerts';

interface ScoreboardCardProps {
  match: Match | null;
  scoreboard: InningsScoreboard;
  lastBall: Ball | undefined;
  boundaryBurst: { key: number; type: 'four' | 'six' } | null;
  loading: boolean;
  connectionState: ConnectionState;
  simulatedOffline: boolean;
  caughtUpNotice: string | null;
  cachedAt?: string | null;
  isAdmin: boolean;
  onToggleOffline: () => void;
  onAdminSimulate?: () => void;
  simulatingBall?: boolean;
}

function getBallPillStyle(ball: Ball): { label: string; classes: string } {
  if (ball.isWicket) {
    return { label: 'W', classes: 'bg-paradise text-white font-bold' };
  }
  if (ball.extrasType === 'wide') {
    return {
      label: ball.totalBallRuns > 1 ? `${ball.totalBallRuns}wd` : 'wd',
      classes: 'bg-surface-2 text-ink-secondary text-[10px] font-semibold',
    };
  }
  if (ball.extrasType === 'no_ball') {
    return {
      label: `${ball.totalBallRuns}nb`,
      classes: 'bg-surface-2 text-ink-secondary text-[10px] font-semibold',
    };
  }
  if (ball.runsOffBat === 6) {
    return { label: '6', classes: 'bg-meat-brown text-maastricht font-extrabold' };
  }
  if (ball.runsOffBat === 4) {
    return { label: '4', classes: 'bg-shamrock text-white font-bold' };
  }
  if (ball.totalBallRuns === 0) {
    return {
      label: '•',
      classes: 'bg-inset text-ink-muted hairline-border',
    };
  }
  return {
    label: String(ball.totalBallRuns),
    classes: 'bg-surface-2 text-ink-primary font-semibold',
  };
}

export function ScoreboardCard({
  match,
  scoreboard,
  lastBall,
  boundaryBurst,
  loading,
  connectionState,
  simulatedOffline,
  caughtUpNotice,
  cachedAt,
  isAdmin,
  onToggleOffline,
  onAdminSimulate,
  simulatingBall = false,
}: ScoreboardCardProps) {
  const [alertsEnabled, setAlertsEnabled] = useState(getSavedWicketAlertsEnabled);
  const [alertError, setAlertError] = useState<string | null>(null);

  async function handleToggleAlerts() {
    setAlertError(null);
    const res = await toggleWicketAlerts(alertsEnabled);
    setAlertsEnabled(res.enabled);
    if (res.error) setAlertError(res.error);
  }

  if (loading && !match) {
    return (
      <Card className="p-5 space-y-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }

  const statusText = (() => {
    switch (connectionState) {
      case 'live':
        return { dot: 'bg-shamrock', label: 'Live' };
      case 'replaying':
        return { dot: 'bg-meat-brown', label: 'Syncing' };
      case 'reconnecting':
        return { dot: 'bg-meat-brown', label: 'Reconnecting' };
      case 'offline':
        return { dot: 'bg-paradise', label: 'Offline' };
      default:
        return { dot: 'bg-ink-muted', label: 'Connecting' };
    }
  })();

  const isWicketFlash = Boolean(lastBall?.isWicket);
  const isBoundaryFlash =
    !isWicketFlash && (lastBall?.runsOffBat === 4 || lastBall?.runsOffBat === 6);
  const runsNeeded =
    scoreboard.target !== undefined ? Math.max(0, scoreboard.target - scoreboard.runs) : null;

  const batters = [scoreboard.striker, scoreboard.nonStriker].filter(Boolean);

  return (
    <Card className="relative overflow-hidden border-t-[3px] border-t-moss">
      <ConfettiBurst
        triggerKey={boundaryBurst?.key ?? null}
        intensity={boundaryBurst?.type ?? 'four'}
      />
      {/* Editorial Match Header Strip */}
      <div className="bg-[#eaf0ec] dark:bg-[#0e3240] px-4 py-2.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1 shrink-0">
            <TeamFlag teamShort={match?.teamAShort ?? 'RCB'} size="sm" />
            <span className="text-[10px] font-bold text-ink-muted">vs</span>
            <TeamFlag teamShort={match?.teamBShort ?? 'MMV'} size="sm" />
          </div>
          <h1 className="truncate text-xs sm:text-sm font-bold text-ink-primary">
            {match?.title ?? 'Royal Challengers vs Mumbai Mavericks'}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 text-[11px]">
          {caughtUpNotice && (
            <span className="rounded bg-shamrock/15 px-2 py-0.5 font-semibold text-moss dark:text-shamrock">
              {caughtUpNotice}
            </span>
          )}

          <span className="inline-flex items-center gap-1.5 font-medium text-ink-muted">
            <span className={`h-2 w-2 rounded-full ${statusText.dot}`} aria-hidden="true" />
            {statusText.label}
            {connectionState === 'offline' && cachedAt && (
              <span className="hidden sm:inline font-mono text-[10px]">
                (cached{' '}
                {new Date(cachedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                )
              </span>
            )}
          </span>

          {isNotificationSupported() && (
            <button
              type="button"
              onClick={handleToggleAlerts}
              aria-pressed={alertsEnabled}
              title={
                alertsEnabled
                  ? 'Wicket push alerts enabled (click to disable)'
                  : 'Enable push notifications for wickets'
              }
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                alertsEnabled
                  ? 'bg-paradise text-white'
                  : 'bg-surface-2 text-ink-secondary hover:opacity-85'
              }`}
            >
              {alertsEnabled ? (
                <Bell className="h-3 w-3" aria-hidden="true" />
              ) : (
                <BellOff className="h-3 w-3" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Wickets</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleOffline}
            title="Test disconnect & lossless replay"
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-ink-secondary bg-surface-2 hover:opacity-85 transition-opacity"
          >
            {simulatedOffline ? (
              <>
                <Wifi className="h-3 w-3 text-shamrock" aria-hidden="true" />
                <span>Reconnect</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3 text-paradise" aria-hidden="true" />
                <span className="hidden sm:inline">Test Offline</span>
              </>
            )}
          </button>

          {isAdmin && onAdminSimulate && (
            <button
              type="button"
              onClick={onAdminSimulate}
              disabled={simulatingBall}
              className="inline-flex items-center gap-1 rounded bg-moss px-2.5 py-1 text-[11px] font-bold text-white hover:bg-shamrock disabled:opacity-50 transition-colors"
            >
              {simulatingBall ? (
                <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-3 w-3" aria-hidden="true" />
              )}
              <span>Bowl</span>
            </button>
          )}
        </div>
      </div>

      {/* Primary Score Section */}
      <div className="p-4 sm:p-5">
        {alertError && (
          <p role="alert" className="mb-3 rounded bg-paradise/10 px-3 py-1.5 text-xs text-paradise">
            {alertError}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <TeamFlag teamShort={scoreboard.battingTeam} size="md" />

            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-ink-primary">
                  {scoreboard.runs}/{scoreboard.wickets}
                </span>
                <span className="font-mono text-sm sm:text-base font-semibold text-ink-muted tabular-nums">
                  ({scoreboard.overs} ov)
                </span>
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                <span className="font-mono tabular-nums">
                  CRR: <strong className="text-ink-primary">{scoreboard.runRate.toFixed(2)}</strong>
                </span>
                <span>Innings {scoreboard.innings} of 2</span>
                {scoreboard.target !== undefined && runsNeeded !== null && (
                  <span className="font-semibold text-crimson dark:text-meat-brown">
                    Target {scoreboard.target} • Need {runsNeeded}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Live Event Pill */}
          <div>
            {isWicketFlash && (
              <span
                role="status"
                aria-live="assertive"
                className="inline-block rounded bg-paradise px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white"
              >
                Wicket!
              </span>
            )}
            {isBoundaryFlash && (
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-extrabold uppercase tracking-wider shadow-sm animate-bounce ${
                  lastBall?.runsOffBat === 6
                    ? 'bg-meat-brown text-maastricht'
                    : 'bg-shamrock text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {lastBall?.runsOffBat === 6 ? 'Maximum 6!' : 'Boundary 4!'}
              </span>
            )}
          </div>
        </div>

        {/* Cricbuzz-style Batter & Bowler Tables */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3 pt-4 border-t border-[var(--border-hairline)]">
          {/* Batters Table */}
          <div className="md:col-span-7 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[11px] text-ink-muted border-b border-[var(--border-hairline)]">
                  <th className="pb-1.5 font-semibold">Batter</th>
                  <th className="pb-1.5 text-right font-semibold">R</th>
                  <th className="pb-1.5 text-right font-semibold">B</th>
                  <th className="pb-1.5 text-right font-semibold">4s</th>
                  <th className="pb-1.5 text-right font-semibold">6s</th>
                  <th className="pb-1.5 text-right font-semibold">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
                {batters.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-2 text-ink-muted">
                      Waiting for opening pair...
                    </td>
                  </tr>
                ) : (
                  batters.map((bat, idx) => (
                    <tr key={bat!.name}>
                      <td className="py-1.5 font-semibold text-ink-primary">
                        {bat!.name}
                        {idx === 0 && <span className="text-crimson dark:text-meat-brown ml-0.5">*</span>}
                      </td>
                      <td className="py-1.5 text-right font-bold text-ink-primary">
                        {bat!.runs}
                      </td>
                      <td className="py-1.5 text-right text-ink-muted">{bat!.balls}</td>
                      <td className="py-1.5 text-right text-ink-muted">{bat!.fours}</td>
                      <td className="py-1.5 text-right text-ink-muted">{bat!.sixes}</td>
                      <td className="py-1.5 text-right font-mono text-ink-muted">
                        {bat!.strikeRate.toFixed(1)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Bowler Table */}
          <div className="md:col-span-5 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[11px] text-ink-muted border-b border-[var(--border-hairline)]">
                  <th className="pb-1.5 font-semibold">Bowler</th>
                  <th className="pb-1.5 text-right font-semibold">O</th>
                  <th className="pb-1.5 text-right font-semibold">R</th>
                  <th className="pb-1.5 text-right font-semibold">W</th>
                  <th className="pb-1.5 text-right font-semibold">ECO</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {!scoreboard.currentBowler ? (
                  <tr>
                    <td colSpan={5} className="py-2 text-ink-muted">
                      Waiting for bowler...
                    </td>
                  </tr>
                ) : (
                  <tr>
                    <td className="py-1.5 font-semibold text-ink-primary">
                      {scoreboard.currentBowler.name}
                    </td>
                    <td className="py-1.5 text-right font-mono text-ink-muted">
                      {scoreboard.currentBowler.overs}
                    </td>
                    <td className="py-1.5 text-right text-ink-muted">
                      {scoreboard.currentBowler.runsConceded}
                    </td>
                    <td className="py-1.5 text-right font-bold text-ink-primary">
                      {scoreboard.currentBowler.wickets}
                    </td>
                    <td className="py-1.5 text-right font-mono text-ink-muted">
                      {scoreboard.currentBowler.economy.toFixed(2)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent / This Over Bar */}
        <div className="mt-3 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-ink-muted">This over:</span>
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Deliveries in current over">
            {scoreboard.currentOverBalls.length === 0 ? (
              <span className="text-xs text-ink-muted">New over starting...</span>
            ) : (
              scoreboard.currentOverBalls.map((b) => {
                const pill = getBallPillStyle(b);
                return (
                  <span
                    key={b.seq}
                    className={`flex h-6 min-w-6 px-1.5 items-center justify-center rounded-full font-mono text-[11px] tabular-nums ${pill.classes}`}
                  >
                    {pill.label}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
