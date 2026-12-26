import { Play, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import type { Ball, InningsScoreboard, Match } from '@krikbuzz/shared';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import type { ConnectionState } from '../../lib/useMatchStream';

interface ScoreboardCardProps {
  match: Match | null;
  scoreboard: InningsScoreboard;
  lastBall: Ball | undefined;
  loading: boolean;
  connectionState: ConnectionState;
  simulatedOffline: boolean;
  caughtUpNotice: string | null;
  isAdmin: boolean;
  onToggleOffline: () => void;
  onAdminSimulate?: () => void;
  simulatingBall?: boolean;
}

function getBallPillStyle(ball: Ball): { label: string; classes: string } {
  if (ball.isWicket) {
    return {
      label: 'W',
      classes: 'bg-paradise text-ivory border-paradise shadow-sm font-bold',
    };
  }
  if (ball.extrasType === 'wide') {
    return {
      label: ball.totalBallRuns > 1 ? `${ball.totalBallRuns}Wd` : 'Wd',
      classes: 'bg-slate-teal/80 text-vanilla border-vanilla/25 text-[10px]',
    };
  }
  if (ball.extrasType === 'no_ball') {
    return {
      label: `${ball.totalBallRuns}Nb`,
      classes: 'bg-slate-teal/80 text-vanilla border-vanilla/25 text-[10px]',
    };
  }
  if (ball.runsOffBat === 6) {
    return {
      label: '6',
      classes: 'bg-meat-brown text-maastricht border-meat-brown font-extrabold shadow-glow',
    };
  }
  if (ball.runsOffBat === 4) {
    return {
      label: '4',
      classes: 'bg-meat-brown/20 text-meat-brown border-meat-brown/50 font-bold',
    };
  }
  if (ball.totalBallRuns === 0) {
    return {
      label: '·',
      classes: 'bg-maastricht/80 text-vanilla/50 border-vanilla/15',
    };
  }
  return {
    label: String(ball.totalBallRuns),
    classes: 'bg-harbor text-ivory border-vanilla/25 font-semibold',
  };
}

export function ScoreboardCard({
  match,
  scoreboard,
  lastBall,
  loading,
  connectionState,
  simulatedOffline,
  caughtUpNotice,
  isAdmin,
  onToggleOffline,
  onAdminSimulate,
  simulatingBall = false,
}: ScoreboardCardProps) {
  if (loading && !match) {
    return (
      <Card className="p-6 space-y-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-12 w-56" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </Card>
    );
  }

  const connectionBadge = (() => {
    switch (connectionState) {
      case 'live':
        return { tone: 'shamrock' as const, label: 'WS Live' };
      case 'replaying':
        return { tone: 'gold' as const, label: 'Catching Up' };
      case 'reconnecting':
        return { tone: 'gold' as const, label: 'Reconnecting' };
      case 'offline':
        return { tone: 'alert' as const, label: 'Offline' };
      default:
        return { tone: 'muted' as const, label: 'Connecting' };
    }
  })();

  const isWicketFlash = Boolean(lastBall?.isWicket);
  const isBoundaryFlash = !isWicketFlash && (lastBall?.runsOffBat === 4 || lastBall?.runsOffBat === 6);

  const runsNeeded =
    scoreboard.target !== undefined ? Math.max(0, scoreboard.target - scoreboard.runs) : null;

  return (
    <Card className="overflow-hidden">
      {/* Top Meta Bar */}
      <div className="bg-gradient-to-r from-moss/40 via-harbor to-harbor px-4 py-3 border-b border-vanilla/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Badge tone="moss">{match?.id === 'demo' ? 'Live Demo' : 'Match'}</Badge>
          <h1 className="truncate text-xs sm:text-sm font-semibold text-vanilla/90">
            {match?.title ?? 'Royal Challengers vs Mumbai Mavericks'}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {caughtUpNotice && (
            <Badge tone="shamrock" className="animate-pulse">
              {caughtUpNotice}
            </Badge>
          )}
          <Badge tone={connectionBadge.tone}>{connectionBadge.label}</Badge>
          <button
            type="button"
            onClick={onToggleOffline}
            title="Toggle network drop to test lossless replay"
            className="inline-flex items-center gap-1 rounded-lg border border-vanilla/15 bg-maastricht/70 px-2 py-1 text-[11px] font-medium text-vanilla/80 hover:border-meat-brown/40 hover:text-ivory transition-colors"
          >
            {simulatedOffline ? (
              <>
                <Wifi className="h-3 w-3 text-shamrock" aria-hidden="true" />
                <span>Reconnect</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3 text-paradise" aria-hidden="true" />
                <span className="hidden sm:inline">Drop Net</span>
              </>
            )}
          </button>

          {isAdmin && onAdminSimulate && (
            <button
              type="button"
              onClick={onAdminSimulate}
              disabled={simulatingBall}
              className="inline-flex items-center gap-1 rounded-lg bg-meat-brown px-2.5 py-1 text-[11px] font-bold text-maastricht hover:bg-meat-brown/90 disabled:opacity-50"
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

      {/* Main Scoreboard */}
      <div className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs uppercase tracking-widest text-vanilla/70 font-semibold">
                {scoreboard.battingTeam} • Innings {scoreboard.innings}
              </p>
              {isWicketFlash && (
                <span
                  role="status"
                  aria-live="assertive"
                  className="rounded-md bg-paradise px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ivory animate-bounce"
                >
                  Wicket!
                </span>
              )}
              {isBoundaryFlash && (
                <span
                  role="status"
                  aria-live="polite"
                  className="rounded-md bg-meat-brown px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-maastricht"
                >
                  {lastBall?.runsOffBat === 6 ? 'Maximum 6!' : 'Four!'}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex items-baseline gap-3">
              <span className="text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums text-ivory">
                {scoreboard.runs}/{scoreboard.wickets}
              </span>
              <span className="font-mono text-base sm:text-lg text-meat-brown tabular-nums font-semibold">
                ({scoreboard.overs} ov)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl bg-maastricht/75 border border-vanilla/10 px-3 py-2">
              <span className="block text-[10px] uppercase tracking-wider text-vanilla/65">
                Run Rate
              </span>
              <span className="font-mono text-sm font-bold text-shamrock tabular-nums">
                {scoreboard.runRate.toFixed(2)}
              </span>
            </div>

            {scoreboard.target !== undefined && runsNeeded !== null ? (
              <div className="rounded-xl bg-maastricht/75 border border-meat-brown/25 px-3 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-vanilla/65">
                  Target {scoreboard.target}
                </span>
                <span className="font-mono text-sm font-bold text-meat-brown tabular-nums">
                  Need {runsNeeded}
                </span>
              </div>
            ) : (
              <div className="rounded-xl bg-maastricht/75 border border-vanilla/10 px-3 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-vanilla/65">
                  Overs Limit
                </span>
                <span className="font-mono text-sm font-bold text-ivory tabular-nums">
                  {match?.oversLimit ?? 20} ov
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Batters & Bowler Strip */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-maastricht/65 border border-vanilla/10 px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-shamrock font-semibold">
                Striker *
              </span>
              <p className="text-xs sm:text-sm font-semibold text-ivory truncate">
                {scoreboard.striker?.name ?? 'Waiting...'}
              </p>
            </div>
            {scoreboard.striker && (
              <div className="text-right font-mono tabular-nums">
                <span className="text-sm font-bold text-ivory">
                  {scoreboard.striker.runs}
                </span>
                <span className="text-xs text-vanilla/65">
                  ({scoreboard.striker.balls})
                </span>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-maastricht/65 border border-vanilla/10 px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-vanilla/60 font-semibold">
                Non-Striker
              </span>
              <p className="text-xs sm:text-sm font-semibold text-ivory/90 truncate">
                {scoreboard.nonStriker?.name ?? 'Waiting...'}
              </p>
            </div>
            {scoreboard.nonStriker && (
              <div className="text-right font-mono tabular-nums">
                <span className="text-sm font-bold text-ivory/90">
                  {scoreboard.nonStriker.runs}
                </span>
                <span className="text-xs text-vanilla/65">
                  ({scoreboard.nonStriker.balls})
                </span>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-maastricht/65 border border-vanilla/10 px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-meat-brown/85 font-semibold">
                Bowler
              </span>
              <p className="text-xs sm:text-sm font-semibold text-ivory truncate">
                {scoreboard.currentBowler?.name ?? 'Waiting...'}
              </p>
            </div>
            {scoreboard.currentBowler && (
              <div className="text-right font-mono tabular-nums">
                <span className="text-sm font-bold text-ivory">
                  {scoreboard.currentBowler.wickets}-{scoreboard.currentBowler.runsConceded}
                </span>
                <span className="block text-[10px] text-vanilla/65">
                  {scoreboard.currentBowler.overs} ov
                </span>
              </div>
            )}
          </div>
        </div>

        {/* This Over Strip */}
        <div className="mt-4 pt-4 border-t border-vanilla/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-vanilla/70">This over:</span>
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Deliveries in current over">
              {scoreboard.currentOverBalls.length === 0 ? (
                <span className="text-xs text-vanilla/45">New over starting...</span>
              ) : (
                scoreboard.currentOverBalls.map((b) => {
                  const pill = getBallPillStyle(b);
                  return (
                    <span
                      key={b.seq}
                      className={`flex h-7 min-w-7 px-1.5 items-center justify-center rounded-full border font-mono text-xs tabular-nums transition-transform ${pill.classes}`}
                    >
                      {pill.label}
                    </span>
                  );
                })
              )}
            </div>
          </div>

          {lastBall && (
            <span className="font-mono text-[11px] text-vanilla/55 tabular-nums">
              seq #{lastBall.seq}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
