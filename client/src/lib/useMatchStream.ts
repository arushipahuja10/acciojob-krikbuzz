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

export type ConnectionState =
  | 'connecting'
  | 'replaying'
  | 'live'
  | 'reconnecting'
  | 'offline';

export function useMatchStream(matchId: string) {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inningsSummaries, setInningsSummaries] = useState<InningsSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [caughtUpNotice, setCaughtUpNotice] = useState<string | null>(null);
  const [predictionNotice, setPredictionNotice] = useState<string | null>(null);

  const lastSeqRef = useRef(0);
  const wsRef = useRef<WebSocket | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryAttemptRef = useRef(0);
  const replayedThisConnectRef = useRef(0);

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
      setMatch(data.match);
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
      setError(err instanceof Error ? err.message : 'Failed to load match');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  const connectWs = useCallback(() => {
    if (simulatedOffline) return;

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const since = lastSeqRef.current;
    const url = `${protocol}//${window.location.host}/ws?matchId=${encodeURIComponent(
      matchId
    )}&since=${since}`;

    setConnectionState(since > 0 ? 'replaying' : 'connecting');
    replayedThisConnectRef.current = 0;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      try {
        const event = JSON.parse(evt.data) as WsServerEvent;

        if (event.type === 'ball') {
          const { type: _t, ...ball } = event;
          if (ball.seq <= lastSeqRef.current) return;
          lastSeqRef.current = ball.seq;
          retryAttemptRef.current = 0;

          setConnectionState((prev) => {
            if (prev === 'replaying') {
              replayedThisConnectRef.current += 1;
            }
            return prev;
          });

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
      if (simulatedOffline) {
        setConnectionState('offline');
        return;
      }
      setConnectionState('reconnecting');
      const delay = Math.min(1000 * 2 ** retryAttemptRef.current, 8000);
      retryAttemptRef.current += 1;
      retryTimerRef.current = window.setTimeout(connectWs, delay);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [fetchMatchMeta, matchId, simulatedOffline]);

  useEffect(() => {
    fetchMatchMeta();
  }, [fetchMatchMeta]);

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
      wsRef.current?.close();
      wsRef.current = null;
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
    toggleSimulatedOffline,
    retry,
  };
}
