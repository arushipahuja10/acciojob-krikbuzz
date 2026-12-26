import { useEffect, useRef } from 'react';
import { AlertCircle, Radio } from 'lucide-react';
import type { Ball } from '@krikbuzz/shared';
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
    return `${ball.bowler} to ${ball.batsman}, OUT! (${ball.wicketType ?? 'out'})`;
  }
  if (ball.extrasType === 'wide') {
    return `${ball.bowler} to ${ball.batsman}, wide, ${ball.totalBallRuns} run`;
  }
  if (ball.extrasType === 'no_ball') {
    return `${ball.bowler} to ${ball.batsman}, no ball, ${ball.totalBallRuns} runs`;
  }
  if (ball.runsOffBat === 6) {
    return `${ball.bowler} to ${ball.batsman}, SIX!`;
  }
  if (ball.runsOffBat === 4) {
    return `${ball.bowler} to ${ball.batsman}, FOUR!`;
  }
  if (ball.totalBallRuns === 0) {
    return `${ball.bowler} to ${ball.batsman}, no run.`;
  }
  return `${ball.bowler} to ${ball.batsman}, ${ball.totalBallRuns} run${ball.totalBallRuns > 1 ? 's' : ''}.`;
}

function outcomeBadge(ball: Ball): { label: string; classes: string } {
  if (ball.isWicket) {
    return { label: 'W', classes: 'bg-paradise text-white' };
  }
  if (ball.runsOffBat === 6) {
    return { label: '6', classes: 'bg-meat-brown text-maastricht' };
  }
  if (ball.runsOffBat === 4) {
    return { label: '4', classes: 'bg-shamrock text-white' };
  }
  if (ball.extrasType === 'wide') {
    return { label: 'wd', classes: 'bg-surface-2 text-ink-secondary text-[10px]' };
  }
  if (ball.extrasType === 'no_ball') {
    return { label: 'nb', classes: 'bg-surface-2 text-ink-secondary text-[10px]' };
  }
  return {
    label: String(ball.totalBallRuns),
    classes: 'bg-inset text-ink-muted hairline-border',
  };
}

export function BallFeed({ balls, loading, error, onRetry }: BallFeedProps) {
  const seenSeqsRef = useRef<Set<number>>(new Set());
  const topSeq = balls.length > 0 ? balls[balls.length - 1].seq : 0;

  useEffect(() => {
    if (balls.length === 0) {
      seenSeqsRef.current.clear();
      return;
    }
    const timer = window.setTimeout(() => {
      for (const b of balls) {
        seenSeqsRef.current.add(b.seq);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [balls, topSeq]);

  if (error) {
    return (
      <Card className="p-6 text-center space-y-3">
        <AlertCircle className="h-7 w-7 text-paradise mx-auto" aria-hidden="true" />
        <p className="text-sm font-semibold text-ink-primary">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-moss px-4 py-2 text-xs font-bold text-white hover:bg-shamrock"
        >
          Retry
        </button>
      </Card>
    );
  }

  if (loading && balls.length === 0) {
    return (
      <Card className="p-4 space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-11/12" />
      </Card>
    );
  }

  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <Card className="overflow-hidden">
      <div className="px-4 py-2.5 bg-[#f2f6f3] dark:bg-[#0d2e39] border-b border-[var(--border-hairline)] flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Commentary
        </h2>
        <span className="text-[11px] font-mono text-ink-muted tabular-nums">
          {balls.length} deliveries
        </span>
      </div>

      {ordered.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <Radio className="h-6 w-6 text-shamrock mx-auto animate-pulse" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink-primary">Waiting for first ball...</p>
          <p className="text-xs text-ink-muted">Live deliveries stream every 2.5s.</p>
        </div>
      ) : (
        <ul
          aria-live="polite"
          aria-label="Ball by ball commentary"
          className="divide-y divide-[var(--border-hairline)] max-h-[560px] overflow-y-auto scroll-smooth"
        >
          {ordered.slice(0, 60).map((ball) => {
            const badge = outcomeBadge(ball);
            const overLabel = `${ball.over - 1}.${ball.ballInOver}`;
            const isFresh =
              seenSeqsRef.current.size > 0 && !seenSeqsRef.current.has(ball.seq);
            return (
              <li
                key={ball.seq}
                className={`px-4 py-3 flex items-start gap-3.5 transition-colors duration-300 ${
                  isFresh ? 'ball-enter' : ''
                } ${ball.isWicket ? 'bg-paradise/[0.06]' : ''}`}
              >
                <div className="flex items-center gap-2.5 shrink-0 pt-0.5">
                  <span className="w-8 font-mono text-xs font-bold text-ink-primary tabular-nums">
                    {overLabel}
                  </span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold tabular-nums transition-transform duration-300 ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="min-w-0 flex-1 text-sm leading-snug text-ink-primary">
                  <span className="font-semibold text-ink-secondary">
                    {ball.bowler} to {ball.batsman}
                  </span>
                  <span className="text-ink-muted"> — </span>
                  <span
                    key={ball.commentary ? 'ai' : 'base'}
                    className="commentary-fade inline"
                  >
                    {ball.commentary ?? describeBallFallback(ball)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
