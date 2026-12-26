import { AlertCircle, Radio } from 'lucide-react';
import type { Ball } from '@krikbuzz/shared';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';

interface BallFeedProps {
  balls: Ball[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

function describeBallFallback(ball: Ball): string {
  if (ball.isWicket) {
    return `WICKET! ${ball.batsman} is out (${ball.wicketType ?? 'out'}) off ${ball.bowler}.`;
  }
  if (ball.extrasType === 'wide') {
    return `Wide ball bowled by ${ball.bowler}, ${ball.totalBallRuns} extra run.`;
  }
  if (ball.extrasType === 'no_ball') {
    return `No-ball from ${ball.bowler}! ${ball.runsOffBat} off the bat.`;
  }
  if (ball.runsOffBat === 6) {
    return `SIX! ${ball.batsman} launches ${ball.bowler} cleanly over the ropes.`;
  }
  if (ball.runsOffBat === 4) {
    return `FOUR! Crisp boundary by ${ball.batsman} off ${ball.bowler}.`;
  }
  if (ball.totalBallRuns === 0) {
    return `Dot ball. Tight delivery from ${ball.bowler} to ${ball.batsman}.`;
  }
  return `${ball.batsman} takes ${ball.totalBallRuns} run${ball.totalBallRuns > 1 ? 's' : ''} off ${ball.bowler}.`;
}

function outcomeBadge(ball: Ball): { label: string; classes: string } {
  if (ball.isWicket) {
    return { label: 'W', classes: 'bg-paradise text-ivory border-paradise' };
  }
  if (ball.runsOffBat === 6) {
    return { label: '6', classes: 'bg-meat-brown text-maastricht border-meat-brown' };
  }
  if (ball.runsOffBat === 4) {
    return { label: '4', classes: 'bg-meat-brown/20 text-meat-brown border-meat-brown/50' };
  }
  if (ball.extrasType === 'wide') {
    return { label: 'Wd', classes: 'bg-slate-teal text-vanilla border-vanilla/25' };
  }
  if (ball.extrasType === 'no_ball') {
    return { label: 'Nb', classes: 'bg-slate-teal text-vanilla border-vanilla/25' };
  }
  return {
    label: String(ball.totalBallRuns),
    classes: 'bg-maastricht text-ivory/85 border-vanilla/20',
  };
}

export function BallFeed({ balls, loading, error, onRetry }: BallFeedProps) {
  if (error) {
    return (
      <Card className="p-6 text-center space-y-3">
        <AlertCircle className="h-8 w-8 text-paradise mx-auto" aria-hidden="true" />
        <p className="text-sm font-medium text-ivory">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-xl bg-meat-brown px-4 py-2 text-xs font-bold text-maastricht hover:bg-meat-brown/90"
        >
          Retry connection
        </button>
      </Card>
    );
  }

  if (loading && balls.length === 0) {
    return (
      <Card className="p-5 space-y-3">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-11/12" />
      </Card>
    );
  }

  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
            Ball-by-Ball Commentary
          </h2>
          <Badge tone="shamrock">{balls.length} balls</Badge>
        </div>
      </div>

      {ordered.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <Radio className="h-7 w-7 text-shamrock mx-auto animate-pulse" aria-hidden="true" />
          <p className="text-sm font-medium text-ivory">Waiting for the next delivery...</p>
          <p className="text-xs text-vanilla/60">
            Live balls stream automatically every 2.5 seconds.
          </p>
        </div>
      ) : (
        <ul
          aria-live="polite"
          aria-label="Live ball by ball updates"
          className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1"
        >
          {ordered.slice(0, 60).map((ball) => {
            const badge = outcomeBadge(ball);
            const overLabel = `${ball.over - 1}.${ball.ballInOver}`;
            return (
              <li
                key={ball.seq}
                className={`rounded-xl border p-3.5 transition-colors ${
                  ball.isWicket
                    ? 'bg-paradise/10 border-paradise/35'
                    : ball.runsOffBat >= 4
                      ? 'bg-meat-brown/5 border-meat-brown/25'
                      : 'bg-maastricht/55 border-vanilla/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                    <span className="font-mono text-[11px] font-semibold text-vanilla/75 tabular-nums">
                      {overLabel}
                    </span>
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs font-bold tabular-nums ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <p className="text-xs font-semibold text-vanilla/85">
                        {ball.bowler} to {ball.batsman}
                      </p>
                      <span className="font-mono text-[10px] text-vanilla/45 tabular-nums">
                        #{ball.seq}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-ivory leading-relaxed">
                      {ball.commentary ?? describeBallFallback(ball)}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
