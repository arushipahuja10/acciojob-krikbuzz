import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Lock, Trophy } from 'lucide-react';
import type {
  Ball,
  LeaderboardEntry,
  Match,
  Prediction,
  PredictionBucket,
} from '@krikbuzz/shared';
import { Badge } from '../../components/ui/Badge';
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
  { value: '0-5', label: '0 – 5 runs', hint: 'Tight over' },
  { value: '6-10', label: '6 – 10 runs', hint: 'Balanced' },
  { value: '11+', label: '11+ runs', hint: 'Big hitting' },
];

export function PredictionsPanel({
  matchId,
  match,
  balls,
  leaderboard,
  predictionNotice,
}: PredictionsPanelProps) {
  const { user, token } = useAuth();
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
      {/* Over Predictor Card */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
              Next Over Predictor
            </h2>
            <p className="text-[11px] text-vanilla/65 mt-0.5">
              10 pts exact bucket • 3 pts adjacent bucket
            </p>
          </div>
          {overAvailable ? (
            <Badge tone="gold">
              Inn {currentInnings} • Over {targetOver} Open
            </Badge>
          ) : (
            <Badge tone="muted">Closed</Badge>
          )}
        </div>

        {predictionNotice && (
          <div className="mb-3 rounded-xl bg-shamrock/15 border border-shamrock/35 px-3 py-2 text-xs text-shamrock font-medium">
            {predictionNotice}
          </div>
        )}

        {!user ? (
          <div className="rounded-xl bg-maastricht/65 border border-vanilla/10 p-4 text-center">
            <Lock className="h-5 w-5 text-meat-brown mx-auto mb-1.5" aria-hidden="true" />
            <p className="text-xs text-ivory font-medium">
              Sign in to lock your over prediction and climb the leaderboard.
            </p>
          </div>
        ) : !overAvailable ? (
          <p className="text-xs text-vanilla/70 py-2">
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
                    className={`rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? 'bg-meat-brown/20 border-meat-brown text-ivory shadow-glow'
                        : locked
                          ? 'bg-maastricht/40 border-vanilla/10 text-vanilla/45 cursor-not-allowed'
                          : 'bg-maastricht/75 border-vanilla/15 hover:border-meat-brown/60 hover:bg-slate-teal/50 text-ivory'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-meat-brown">
                        {b.label}
                      </span>
                      {selected && (
                        <CheckCircle2 className="h-4 w-4 text-shamrock" aria-hidden="true" />
                      )}
                    </div>
                    <span className="block text-[11px] text-vanilla/65 mt-1">{b.hint}</span>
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

        {/* Recent user predictions */}
        {user && myPredictions.length > 0 && (
          <div className="mt-4 pt-3 border-t border-vanilla/10">
            <p className="text-[11px] uppercase tracking-wider text-vanilla/60 font-semibold mb-2">
              Your Predictions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {myPredictions.slice(0, 6).map((p) => (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-mono tabular-nums ${
                    p.status === 'scored'
                      ? (p.pointsAwarded ?? 0) > 0
                        ? 'bg-shamrock/15 border-shamrock/35 text-shamrock'
                        : 'bg-maastricht/70 border-vanilla/15 text-vanilla/60'
                      : 'bg-meat-brown/10 border-meat-brown/30 text-meat-brown'
                  }`}
                >
                  <span>
                    I{p.innings}·O{p.over}: {p.bucket}
                  </span>
                  <span className="font-bold">
                    {p.status === 'scored' ? `+${p.pointsAwarded ?? 0}` : '…'}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Live Leaderboard Card */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-meat-brown" aria-hidden="true" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-vanilla">
              Live Leaderboard
            </h2>
          </div>
          <Badge tone="moss">{leaderboard.length} fans</Badge>
        </div>

        {leaderboard.length === 0 ? (
          <p className="text-xs text-vanilla/65 py-4 text-center">
            Leaderboard updates as soon as the first predicted over completes.
          </p>
        ) : (
          <ul className="space-y-2">
            {leaderboard.slice(0, 10).map((entry) => {
              const isMe = user?.id === entry.userId;
              return (
                <li
                  key={entry.userId}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                    isMe
                      ? 'bg-meat-brown/10 border-meat-brown/40'
                      : 'bg-maastricht/60 border-vanilla/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold ${
                        entry.rank === 1
                          ? 'bg-meat-brown text-maastricht'
                          : entry.rank <= 3
                            ? 'bg-slate-teal text-meat-brown'
                            : 'bg-harbor text-vanilla/75'
                      }`}
                    >
                      {entry.rank === 1 ? (
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        entry.rank
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ivory truncate">
                        {entry.name} {isMe && <span className="text-meat-brown">(You)</span>}
                      </p>
                      <p className="text-[10px] text-vanilla/60 font-mono tabular-nums">
                        {entry.predictionsCount} calls • {entry.exactHits} exact
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-extrabold text-shamrock tabular-nums">
                    {entry.points} pts
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
