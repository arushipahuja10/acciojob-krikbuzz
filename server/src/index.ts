import http from 'node:http';
import { createApp } from './app.js';
import { checkDbHealth, closeDb } from './config/db.js';
import { env } from './config/env.js';
import { closeRedis } from './config/redis.js';
import { runMigrations } from './db/migrate.js';
import { generateBallCommentaryAsync } from './modules/ai/commentary.service.js';
import { generateInningsSummary } from './modules/ai/summary.service.js';
import { scoreCompletedOver } from './modules/predictions/predictions.service.js';
import { wsHub } from './modules/realtime/wsHub.js';
import {
  matchSimulator,
  registerOnBallHook,
} from './modules/simulator/simulator.service.js';

async function bootstrap() {
  const dbReady = await checkDbHealth();
  if (dbReady) {
    await runMigrations();
    console.log('[db] Connected and migrations verified.');
  } else {
    console.warn('[db] PostgreSQL not reachable at startup; continuing with API shell.');
  }

  registerOnBallHook(async ({ ball, overCompleted, inningsEnded }) => {
    // Non-blocking AI commentary (runs concurrently, never delays ball WS event)
    generateBallCommentaryAsync(ball).catch((err) => {
      console.warn('[ai] Commentary error:', err instanceof Error ? err.message : err);
    });

    if (overCompleted || inningsEnded) {
      await scoreCompletedOver(ball.matchId, ball.innings, ball.over);
    }

    if (inningsEnded) {
      generateInningsSummary(ball.matchId, ball.innings).catch((err) => {
        console.warn('[ai] Innings summary error:', err instanceof Error ? err.message : err);
      });
    }
  });

  const app = createApp();
  const server = http.createServer(app);
  wsHub.attach(server);
  await wsHub.enableRedisPubSub();

  server.listen(env.PORT, () => {
    console.log(`[server] Krikbuzz Live API listening on http://localhost:${env.PORT}`);
    if (dbReady) {
      matchSimulator.startDemoLoop();
    }
  });

  const shutdown = async (signal: string) => {
    console.log(`[server] Received ${signal}, shutting down...`);
    matchSimulator.stop();
    await wsHub.close();
    server.close(async () => {
      await Promise.allSettled([closeDb(), closeRedis()]);
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
