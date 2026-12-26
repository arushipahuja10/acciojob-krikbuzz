import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Ball,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  Match,
  WsServerEvent,
} from '@krikbuzz/shared';
import { computeClientScoreboard } from './scoreboard';
import { notifyWicket } from './wicketAlerts';

export type ConnectionState =
  | 'connecting'
  | 'replaying'
  | 'live'
  | 'reconnecting'
  | 'offline';

interface OfflineSnapshot {
  match: Match;
  balls: Ball[];
  savedAt: string;
}

function snapshotKey(matchId: string): string {
  return `krikbuzz_offline_snapshot_${matchId}`;
}

function readOfflineSnapshot(matchId: string): OfflineSnapshot | null {
  try {
    const raw = localStorage.getItem(snapshotKey(matchId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineSnapshot;
    if (parsed?.match && Array.isArray(parsed?.balls)) return parsed;
  } catch {
    // ignore corrupt snapshot
  }
  return null;
}

export function useMatchStream(matchId: string) {
  const initialSnapshot = useMemo(() => readOfflineSnapshot(matchId), [matchId]);

  const [match, setMatch] = useState<Match | null>(initialSnapshot?.match ?? null);
  const [balls, setBalls] = useState<Ball[]>(initialSnapshot?.balls ?? []);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inningsSummaries, setInningsSummaries] = useState<InningsSummary[]>([]);
  const [loading, setLoading] = useState(!initialSnapshot);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [caughtUpNotice, setCaughtUpNotice] = useState<string | null>(null);
  const [predictionNotice, setPredictionNotice] = useState<string | null>(null);
  const [cachedAt, setCachedAt] = useState<string | null>(
    initialSnapshot?.savedAt ?? null
  );

  const lastSeqRef = useRef(
    initialSnapshot?.balls.length
      ? initialSnapshot.balls[initialSnapshot.balls.length - 1].seq
      : 0
  );
  const matchRef = useRef<Match | null>(match);
  matchRef.current = match;

  const ballsRef = useRef<Ball[]>(balls);
  ballsRef.current = balls;

  const wsRef = useRef<WebSocket | null>(null);
  const connectWsRef = useRef<() => void>(() => {});
  const retryTimerRef = useRef<number | null>(null);
  const retryAttemptRef = useRef(0);
  const replayedThisConnectRef = useRef(0);
  const isReplayingRef = useRef(true);

  // Reset state cleanly when switching to a different match
  const prevMatchIdRef = useRef(matchId);
  useEffect(() => {
    if (prevMatchIdRef.current === matchId) return;
    prevMatchIdRef.current = matchId;

    const snap = readOfflineSnapshot(matchId);
    setMatch(snap?.match ?? null);
    setBalls(snap?.balls ?? []);
    setLeaderboard([]);
    setChatMessages([]);
    setInningsSummaries([]);
    setError(null);
    setCaughtUpNotice(null);
    setPredictionNotice(null);
    setLoading(!snap);
    setCachedAt(snap?.savedAt ?? null);
    lastSeqRef.current = snap?.balls.length
      ? snap.balls[snap.balls.length - 1].seq
      : 0;
  }, [matchId]);

  // Persist scorecard snapshot for offline PWA use (only when match matches matchId)
  useEffect(() => {
    if (!match || match.id !== matchId || balls.length === 0) return;
    if (balls[0]?.matchId && balls[0].matchId !== matchId) return;
    const savedAt = new Date().toISOString();
    try {
      const payload: OfflineSnapshot = {
        match,
        balls: balls.slice(-240),
        savedAt,
      };
      localStorage.setItem(snapshotKey(matchId), JSON.stringify(payload));
      setCachedAt(savedAt);
    } catch {
      // ignore storage quota errors
    }
  }, [match, balls, matchId]);

  const fetchMatchMeta = useCallback(async () => {
    try {
      const [matchRes, lbRes, chatRes, sumRes] = await Promise.all([
        fetch(`/api/matches/${matchId}`),
        fetch(`/api/matches/${matchId}/leaderboard`),
        fetch(`/api/matches/${matchId}/chat`),
        fetch(`/api/matches/${matchId}/summaries`),
      ]);
      if (!matchRes.ok) throw new Error('Unable to load match details');
      const data = await matchRes.json();
      const serverMatch = data.match as Match;
      const serverBallsCount = Number(data.ballsCount ?? 0);

      // If match cycled or server has fewer balls than our cached seq, clear stale cache & resync
      const cycleChanged =
        matchRef.current !== null && serverMatch.cycle !== matchRef.current.cycle;
      const seqAheadOfServer = lastSeqRef.current > serverBallsCount;

      setMatch(serverMatch);

      if (cycleChanged || seqAheadOfServer) {
        lastSeqRef.current = 0;
        setBalls([]);
        try {
          localStorage.removeItem(snapshotKey(matchId));
        } catch {
          // ignore
        }
        // Reconnect WS with since=0 to replay current cycle cleanly
        if (wsRef.current) {
          wsRef.current.onclose = null;
          wsRef.current.close();
          wsRef.current = null;
          window.setTimeout(() => connectWsRef.current(), 0);
        }
      }
      if (lbRes.ok) {
        const lbData = await lbRes.json();
        setLeaderboard(lbData.leaderboard ?? []);
      }
      if (chatRes.ok) {
        const chatData = await chatRes.json();
        setChatMessages(chatData.messages ?? []);
      }
      if (sumRes.ok) {
        const sumData = await sumRes.json();
        setInningsSummaries(sumData.summaries ?? []);
      }
      setError(null);
    } catch (err) {
      // Keep cached offline scorecard visible if snapshot exists
      const snap = readOfflineSnapshot(matchId);
      if (snap) {
        setMatch(snap.match);
        setBalls(snap.balls);
        setCachedAt(snap.savedAt);
        setError(null);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load match');
      }
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  const connectWs = useCallback(() => {
    if (simulatedOffline || !navigator.onLine) {
      setConnectionState('offline');
      return;
    }

    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      wsRef.current.onmessage = null;
      wsRef.current.close();
      wsRef.current = null;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const since = lastSeqRef.current;
    const url = `${protocol}//${window.location.host}/ws?matchId=${encodeURIComponent(
      matchId
    )}&since=${since}`;

    isReplayingRef.current = true;
    setConnectionState(since > 0 ? 'replaying' : 'connecting');
    replayedThisConnectRef.current = 0;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      if (wsRef.current !== ws) return;
      try {
        const event = JSON.parse(evt.data) as WsServerEvent;

        if (event.type === 'ball') {
          const { type: _t, ...ball } = event;
          if (ball.matchId !== matchId) return;
          if (ball.seq <= lastSeqRef.current) return;
          lastSeqRef.current = ball.seq;
          retryAttemptRef.current = 0;

          if (isReplayingRef.current) {
            replayedThisConnectRef.current += 1;
          }

          setBalls((prev) => {
            if (prev.some((b) => b.seq === ball.seq)) return prev;
            const next = [...prev, ball];
            next.sort((a, b) => a.seq - b.seq);
            return next;
          });

          setMatch((prev) =>
            prev && prev.currentInnings !== ball.innings
              ? { ...prev, currentInnings: ball.innings }
              : prev
          );

          // Trigger wicket push notification for live wickets (not historical replay)
          if (!isReplayingRef.current && ball.isWicket) {
            const nextBalls = [...ballsRef.current, ball];
            const nextScoreboard = computeClientScoreboard(matchRef.current, nextBalls);
            notifyWicket(ball, nextScoreboard).catch(() => undefined);
          }
        } else if (event.type === 'commentary') {
          setBalls((prev) =>
            prev.map((b) =>
              b.seq === event.seq ? { ...b, commentary: event.commentary } : b
            )
          );
        } else if (event.type === 'leaderboard_update') {
          setLeaderboard(event.leaderboard);
        } else if (event.type === 'chat') {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === event.message.id)) return prev;
            return [...prev.slice(-79), event.message];
          });
        } else if (event.type === 'innings_summary') {
          setInningsSummaries((prev) => {
            const filtered = prev.filter((s) => s.innings !== event.summary.innings);
            return [...filtered, event.summary].sort((a, b) => a.innings - b.innings);
          });
        } else if (event.type === 'prediction_scored') {
          setPredictionNotice(
            `Over ${event.over} scored: ${event.actualRuns} runs (${event.actualBucket})`
          );
          window.setTimeout(() => setPredictionNotice(null), 5000);
        } else if (event.type === 'replay_complete') {
          isReplayingRef.current = false;
          setConnectionState('live');
          if (replayedThisConnectRef.current > 0 && since > 0) {
            const count = replayedThisConnectRef.current;
            setCaughtUpNotice(`Caught up ${count} missed ball${count > 1 ? 's' : ''}`);
            window.setTimeout(() => setCaughtUpNotice(null), 4000);
          }
          replayedThisConnectRef.current = 0;
        } else if (event.type === 'match_reset') {
          lastSeqRef.current = 0;
          setBalls([]);
          setLeaderboard([]);
          setInningsSummaries([]);
          fetchMatchMeta();
        }
      } catch {
        // Ignore malformed frames
      }
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      if (simulatedOffline || !navigator.onLine) {
        setConnectionState('offline');
        return;
      }
      setConnectionState('reconnecting');
      const delay = Math.min(1000 * 2 ** retryAttemptRef.current, 8000);
      retryAttemptRef.current += 1;
      retryTimerRef.current = window.setTimeout(connectWs, delay);
    };

    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      ws.close();
    };
  }, [fetchMatchMeta, matchId, simulatedOffline]);

  connectWsRef.current = connectWs;

  useEffect(() => {
    fetchMatchMeta();
  }, [fetchMatchMeta]);

  useEffect(() => {
    const onOnline = () => {
      if (!simulatedOffline) {
        fetchMatchMeta();
        connectWs();
      }
    };
    const onOffline = () => setConnectionState('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [connectWs, fetchMatchMeta, simulatedOffline]);

  useEffect(() => {
    if (simulatedOffline) {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      wsRef.current?.close();
      wsRef.current = null;
      setConnectionState('offline');
      return;
    }

    connectWs();
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.onmessage = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connectWs, simulatedOffline]);

  const scoreboard = useMemo(
    () => computeClientScoreboard(match, balls),
    [match, balls]
  );

  const toggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline((prev) => !prev);
  }, []);

  const retry = useCallback(() => {
    setLoading(true);
    fetchMatchMeta();
    if (!simulatedOffline) connectWs();
  }, [connectWs, fetchMatchMeta, simulatedOffline]);

  return {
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
  };
}
