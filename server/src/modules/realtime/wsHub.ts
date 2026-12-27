import crypto from 'node:crypto';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { URL } from 'node:url';
import type { Redis } from 'ioredis';
import { WebSocket, WebSocketServer } from 'ws';
import type { Ball, WsServerEvent } from '@krikbuzz/shared';
import { env } from '../../config/env.js';
import { createRedisSubscriber, getRedisClient } from '../../config/redis.js';
import { getBallsSince } from '../matches/matches.service.js';

const WS_CHANNEL = 'krikbuzz:ws:events';

interface RedisBusEnvelope {
  originId: string;
  matchId: string;
  event: WsServerEvent;
}

interface ClientSession {
  ws: WebSocket;
  matchId: string;
  replaying: boolean;
  lastSentSeq: number;
  buffer: WsServerEvent[];
  isAlive: boolean;
}

class WsHub {
  private wss: WebSocketServer | null = null;
  private clientsByMatch = new Map<string, Set<ClientSession>>();
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private instanceId = crypto.randomUUID();
  private pub: Redis | null = null;
  private sub: Redis | null = null;
  private redisEnabled = false;

  async enableRedisPubSub(): Promise<boolean> {
    if (this.redisEnabled) return true;
    if (
      !env.REDIS_URL ||
      (env.NODE_ENV === 'production' && env.REDIS_URL.includes('localhost'))
    ) {
      console.log('[ws] Redis URL not set for production; running in single-instance mode.');
      return false;
    }
    try {
      const pub = getRedisClient();
      if (pub.status === 'wait') await pub.connect();
      const sub = createRedisSubscriber();
      if (sub.status === 'wait') await sub.connect();

      await sub.subscribe(WS_CHANNEL);
      sub.on('message', (channel, raw) => {
        if (channel !== WS_CHANNEL) return;
        try {
          const msg = JSON.parse(raw) as RedisBusEnvelope;
          if (msg.originId === this.instanceId) return;
          this.dispatchLocal(msg.matchId, msg.event);
        } catch {
          // Ignore malformed pubsub payload
        }
      });

      this.pub = pub;
      this.sub = sub;
      this.redisEnabled = true;
      console.log(`[ws] Redis Pub/Sub enabled (instance ${this.instanceId.slice(0, 8)})`);
      return true;
    } catch {
      console.warn('[ws] Redis Pub/Sub unavailable; running in single-instance mode.');
      return false;
    }
  }

  attach(server: HttpServer): void {
    if (this.wss) return;
    this.wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (req: IncomingMessage, socket, head) => {
      const host = req.headers.host ?? 'localhost';
      let pathname = '';
      try {
        pathname = new URL(req.url ?? '/', `http://${host}`).pathname;
      } catch {
        socket.destroy();
        return;
      }

      if (pathname !== '/ws') {
        socket.destroy();
        return;
      }

      this.wss!.handleUpgrade(req, socket, head, (ws) => {
        this.handleConnection(ws, req).catch((err) => {
          console.error('[ws] Connection setup error:', err);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'error', message: 'Replay failed' }));
            ws.close();
          }
        });
      });
    });

    this.heartbeatTimer = setInterval(() => {
      for (const clients of this.clientsByMatch.values()) {
        for (const client of clients) {
          if (!client.isAlive) {
            client.ws.terminate();
            clients.delete(client);
            continue;
          }
          client.isAlive = false;
          client.ws.ping();
        }
      }
    }, 30_000);
  }

  private async handleConnection(ws: WebSocket, req: IncomingMessage): Promise<void> {
    const host = req.headers.host ?? 'localhost';
    const url = new URL(req.url ?? '/ws', `http://${host}`);
    const matchId = url.searchParams.get('matchId')?.trim() || 'demo';
    const rawSince = Number(url.searchParams.get('since') ?? '0');
    const sinceSeq = Number.isFinite(rawSince) && rawSince >= 0 ? Math.floor(rawSince) : 0;

    const session: ClientSession = {
      ws,
      matchId,
      replaying: true,
      lastSentSeq: sinceSeq,
      buffer: [],
      isAlive: true,
    };

    if (!this.clientsByMatch.has(matchId)) {
      this.clientsByMatch.set(matchId, new Set());
    }
    this.clientsByMatch.get(matchId)!.add(session);

    ws.on('pong', () => {
      session.isAlive = true;
    });

    ws.on('close', () => {
      this.clientsByMatch.get(matchId)?.delete(session);
    });

    ws.on('error', () => {
      this.clientsByMatch.get(matchId)?.delete(session);
    });

    // 1. Fetch and replay all missed balls in strict ascending order
    const missedBalls = await getBallsSince(matchId, sinceSeq);
    for (const ball of missedBalls) {
      if (ws.readyState !== WebSocket.OPEN) return;
      this.sendBall(session, ball);
    }

    // 2. Drain any live events buffered during the DB query, deduplicating by seq
    for (const event of session.buffer) {
      if (ws.readyState !== WebSocket.OPEN) return;
      if (event.type === 'ball') {
        if (event.seq > session.lastSentSeq) {
          this.sendBall(session, event);
        }
      } else {
        ws.send(JSON.stringify(event));
      }
    }
    session.buffer = [];
    session.replaying = false;

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'replay_complete',
          matchId,
          lastSeq: session.lastSentSeq,
        } satisfies WsServerEvent)
      );
    }
  }

  private sendBall(session: ClientSession, ball: Ball): void {
    if (ball.seq <= session.lastSentSeq) return;
    session.lastSentSeq = ball.seq;
    const payload: WsServerEvent = { type: 'ball', ...ball };
    session.ws.send(JSON.stringify(payload));
  }

  broadcastBall(ball: Ball): void {
    const event: WsServerEvent = { type: 'ball', ...ball };
    this.broadcastEvent(ball.matchId, event);
  }

  broadcastEvent(matchId: string, event: WsServerEvent): void {
    this.dispatchLocal(matchId, event);
    if (this.redisEnabled && this.pub) {
      const envelope: RedisBusEnvelope = {
        originId: this.instanceId,
        matchId,
        event,
      };
      this.pub.publish(WS_CHANNEL, JSON.stringify(envelope)).catch((err) => {
        console.warn('[ws] Redis publish warning:', err instanceof Error ? err.message : err);
      });
    }
  }

  dispatchLocal(matchId: string, event: WsServerEvent): void {
    const clients = this.clientsByMatch.get(matchId);
    if (!clients || clients.size === 0) return;

    const serialized = JSON.stringify(event);
    for (const session of clients) {
      if (session.ws.readyState !== WebSocket.OPEN) continue;

      if (session.replaying) {
        session.buffer.push(event);
        continue;
      }

      if (event.type === 'ball') {
        if (event.seq <= session.lastSentSeq) continue;
        session.lastSentSeq = event.seq;
      } else if (event.type === 'match_reset') {
        session.lastSentSeq = 0;
      }
      session.ws.send(serialized);
    }
  }

  getConnectedCount(matchId?: string): number {
    if (matchId) return this.clientsByMatch.get(matchId)?.size ?? 0;
    let total = 0;
    for (const set of this.clientsByMatch.values()) total += set.size;
    return total;
  }

  async close(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.sub) {
      await this.sub.quit().catch(() => this.sub?.disconnect());
      this.sub = null;
    }
    this.redisEnabled = false;
    this.wss?.close();
    this.wss = null;
  }
}

export const wsHub = new WsHub();
