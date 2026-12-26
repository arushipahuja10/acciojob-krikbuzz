import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Lock, Trophy } from 'lucide-react';
import type {
  Ball,
  LeaderboardEntry,
  Match,
  Prediction,
  PredictionBucket,
} from '@krikbuzz/shared';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../auth/AuthContext';

interface PredictionsPanelProps {
  matchId: string;
  match: Match | null;
  balls: Ball[];
  leaderboard: LeaderboardEntry[];
  predictionNotice: string | null;
}

const BUCKETS: { value: PredictionBucket; label: string; hint: string }[] = [
  { value: '0-5', label: '0–5', hint: 'runs' },
  { value: '6-10', label: '6–10', hint: 'runs' },
  { value: '11+', label: '11+', hint: 'runs' },
];

export function PredictionsPanel({
  matchId,
  match,
  balls,
  leaderboard,
  predictionNotice,
}: PredictionsPanelProps) {
  const { user, token, logout } = useAuth();
  const [myPredictions, setMyPredictions] = useState<Prediction[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const currentInnings = match?.currentInnings ?? 1;
  const oversLimit = match?.oversLimit ?? 20;

  const targetOver = useMemo(() => {
    const innBalls = balls.filter((b) => b.innings === currentInnings);
    const maxOverStarted = innBalls.reduce((max, b) => Math.max(max, b.over), 0);
    return maxOverStarted + 1;
  }, [balls, currentInnings]);

  const overAvailable = targetOver <= oversLimit && match?.status !== 'completed';

  const fetchMyPredictions = useCallback(async () => {
    if (!token) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await fetch(`/api/matches/${matchId}/predictions/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyPredictions(data.predictions ?? []);
      }
    } catch {
      // ignore transient error
    }
  }, [matchId, token]);

  useEffect(() => {
    setFeedback(null);
    setMyPredictions([]);
  }, [matchId]);

  useEffect(() => {
    fetchMyPredictions();
  }, [fetchMyPredictions, leaderboard]);

  const existingForTarget = myPredictions.find(
    (p) => p.innings === currentInnings && p.over === targetOver
  );

  async function handlePredict(bucket: PredictionBucket) {
    if (!token || !overAvailable || existingForTarget) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          innings: currentInnings,
          over: targetOver,
          bucket,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        logout();
        throw new Error('Session expired — please sign in again');
      }
      if (!res.ok) {
        throw new Error(data.error ?? 'Could not submit prediction');
      }
      setMyPredictions((prev) => [data.prediction, ...prev]);
      setFeedback({
        type: 'ok',
        text: `Locked ${bucket} for Innings ${currentInnings}, Over ${targetOver}`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Prediction failed',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="px-4 py-2.5 bg-[#faf7ee] dark:bg-[#132f3a] border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Over {targetOver} Predictor
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-ink-muted">
            {overAvailable ? `Inn ${currentInnings} • +10 exact / +3 near` : 'Closed'}
          </span>
        </div>

        <div className="p-4">
          {predictionNotice && (
            <div className="mb-3 rounded bg-shamrock/15 px-3 py-2 text-xs text-moss dark:text-shamrock font-semibold">
              {predictionNotice}
            </div>
          )}

          {!user ? (
            <div className="rounded bg-inset hairline-border p-4 text-center flex items-center justify-center gap-2 text-xs text-ink-muted">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign in to predict the next over.</span>
            </div>
          ) : !overAvailable ? (
            <p className="text-xs text-ink-muted py-2">
              No upcoming overs available in this innings.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {BUCKETS.map((b) => {
                  const selected = existingForTarget?.bucket === b.value;
                  const locked = Boolean(existingForTarget);
                  return (
                    <button
                      key={b.value}
                      type="button"
                      disabled={submitting || locked}
                      onClick={() => handlePredict(b.value)}
                      className={`rounded-md border px-3 py-2.5 text-center transition-colors ${
                        selected
                          ? 'bg-moss text-white border-moss font-bold'
                          : locked
                            ? 'bg-inset border-[var(--border-hairline)] text-ink-muted opacity-55 cursor-not-allowed'
                            : 'bg-inset border-[var(--border-hairline)] hover:border-shamrock text-ink-primary'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold">
                        <span>{b.label}</span>
                        {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      </div>
                      <span
                        className={`block text-[10px] ${
                          selected ? 'text-white/85' : 'text-ink-muted'
                        }`}
                      >
                        {b.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              {feedback && (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    feedback.type === 'ok' ? 'text-shamrock' : 'text-paradise'
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>
          )}

          {user && myPredictions.length > 0 && (
            <div className="mt-3 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap gap-1.5">
              {myPredictions.slice(0, 6).map((p) => (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-mono tabular-nums ${
                    p.status === 'scored'
                      ? (p.pointsAwarded ?? 0) > 0
                        ? 'bg-shamrock/15 text-moss dark:text-shamrock font-bold'
                        : 'bg-inset text-ink-muted'
                      : 'bg-meat-brown/20 text-amber-900 dark:text-meat-brown font-semibold'
                  }`}
                >
                  I{p.innings}·O{p.over}: {p.bucket}{' '}
                  {p.status === 'scored' ? `(+${p.pointsAwarded ?? 0})` : '(pending)'}
                </span>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-4 py-2.5 bg-[#faf7ee] dark:bg-[#132f3a] border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-3.5 w-3.5 text-meat-brown" aria-hidden="true" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Leaderboard
            </h2>
          </div>
          <span className="text-[11px] text-ink-muted">{leaderboard.length} fans</span>
        </div>

        {leaderboard.length === 0 ? (
          <p className="text-xs text-ink-muted p-4 text-center">
            Rankings appear once the first predicted over completes.
          </p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[11px] text-ink-muted border-b border-[var(--border-hairline)]">
                <th className="px-4 py-2 font-semibold">#</th>
                <th className="px-2 py-2 font-semibold">Fan</th>
                <th className="px-2 py-2 text-right font-semibold">Calls</th>
                <th className="px-4 py-2 text-right font-semibold">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
              {leaderboard.slice(0, 10).map((entry) => {
                const isMe = user?.id === entry.userId;
                return (
                  <tr key={entry.userId} className={isMe ? 'bg-meat-brown/10' : ''}>
                    <td className="px-4 py-2 font-mono font-bold text-ink-muted">
                      {entry.rank}
                    </td>
                    <td className="px-2 py-2 font-semibold text-ink-primary">
                      {entry.name} {isMe && <span className="text-shamrock">(You)</span>}
                    </td>
                    <td className="px-2 py-2 text-right text-ink-muted">
                      {entry.predictionsCount}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-moss dark:text-shamrock">
                      {entry.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
