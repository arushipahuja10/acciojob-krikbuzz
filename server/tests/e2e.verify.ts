import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEntry = path.resolve(__dirname, '../dist/index.js');

const PORT_1 = 4101;
const PORT_2 = 4102;
const BASE_1 = `http://localhost:${PORT_1}`;
const BASE_2 = `http://localhost:${PORT_2}`;
const ADMIN_EMAIL = `admin-e2e-${Date.now()}@krikbuzz.live`;
const FAN_EMAIL = `fan-e2e-${Date.now()}@krikbuzz.live`;

function spawnServer(port: number): ChildProcess {
  const proc = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      PORT: String(port),
      AUTH_MODE: 'local',
      ENABLE_DEMO_SIMULATOR: 'false',
      ADMIN_EMAILS: ADMIN_EMAIL,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.stderr?.on('data', (chunk) => {
    console.error(`[server:${port}:err]`, chunk.toString().trim());
  });
  return proc;
}

async function waitForHealth(baseUrl: string): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) {
        const body = (await res.json()) as { status: string };
        if (body.status === 'ok') return;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Server at ${baseUrl} did not become healthy in time`);
}

function connectWs(url: string): Promise<{
  ws: WebSocket;
  messages: Array<Record<string, unknown>>;
  waitForReplayComplete: () => Promise<void>;
  waitForBallSeq: (seq: number, timeoutMs?: number) => Promise<number>;
}> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages: Array<Record<string, unknown>> = [];
    const waiters: Array<(msg: Record<string, unknown>) => void> = [];

    ws.on('message', (raw) => {
      const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;
      messages.push(parsed);
      for (const w of [...waiters]) w(parsed);
    });

    ws.on('open', () => {
      resolve({
        ws,
        messages,
        waitForReplayComplete: () =>
          new Promise<void>((res, rej) => {
            if (messages.some((m) => m.type === 'replay_complete')) return res();
            const timer = setTimeout(() => rej(new Error('replay_complete timeout')), 5000);
            waiters.push((m) => {
              if (m.type === 'replay_complete') {
                clearTimeout(timer);
                res();
              }
            });
          }),
        waitForBallSeq: (seq: number, timeoutMs = 1000) =>
          new Promise<number>((res, rej) => {
            const existing = messages.find((m) => m.type === 'ball' && m.seq === seq);
            if (existing) return res(Date.now());
            const timer = setTimeout(
              () => rej(new Error(`Timed out waiting for ball seq ${seq}`)),
              timeoutMs
            );
            waiters.push((m) => {
              if (m.type === 'ball' && m.seq === seq) {
                clearTimeout(timer);
                res(Date.now());
              }
            });
          }),
      });
    });

    ws.on('error', reject);
  });
}

async function run() {
  const proc1 = spawnServer(PORT_1);
  await waitForHealth(BASE_1);
  const proc2 = spawnServer(PORT_2);
  await waitForHealth(BASE_2);

  try {
    console.log('1. Health checks passed on instances :4101 and :4102');

    // 2. Auth contract (signup, login, roles)
    const adminSignup = await fetch(`${BASE_1}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: 'password123', name: 'Admin E2E' }),
    });
    assert.equal(adminSignup.status, 201);
    const adminData = (await adminSignup.json()) as { token: string; user: { role: string } };
    assert.equal(adminData.user.role, 'admin');

    const fanSignup = await fetch(`${BASE_1}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: FAN_EMAIL, password: 'password123', name: 'Fan E2E' }),
    });
    assert.equal(fanSignup.status, 201);
    const fanData = (await fanSignup.json()) as { token: string; user: { role: string } };
    assert.equal(fanData.user.role, 'fan');

    const fanLogin = await fetch(`${BASE_1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: FAN_EMAIL, password: 'password123' }),
    });
    assert.equal(fanLogin.status, 200);
    console.log('2. Auth signup/login & server-side roles verified');

    // 3. Admin-only simulate guard
    const unauthSim = await fetch(`${BASE_1}/api/matches/demo/simulate`, { method: 'POST' });
    assert.equal(unauthSim.status, 401);
    const fanSim = await fetch(`${BASE_1}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${fanData.token}` },
    });
    assert.equal(fanSim.status, 403);
    console.log('3. Admin-only simulate route enforcement (401/403) verified');

    // 4. Current balls baseline
    const initialBallsRes = await fetch(`${BASE_1}/api/matches/demo/balls?since=0`);
    assert.equal(initialBallsRes.status, 200);
    const initialBalls = ((await initialBallsRes.json()) as { balls: Array<{ seq: number; innings: number; over: number }> }).balls;
    const baseSeq = initialBalls.length > 0 ? initialBalls[initialBalls.length - 1].seq : 0;

    // 5. 50 Concurrent WS Clients (<1s fan-out) + Cross-Instance G1 test on Instance 2
    const clients = await Promise.all(
      Array.from({ length: 49 }, () =>
        connectWs(`ws://localhost:${PORT_1}/ws?matchId=demo&since=${baseSeq}`)
      )
    );
    const crossInstanceClient = await connectWs(
      `ws://localhost:${PORT_2}/ws?matchId=demo&since=${baseSeq}`
    );
    const allClients = [...clients, crossInstanceClient];
    await Promise.all(allClients.map((c) => c.waitForReplayComplete()));

    const targetSeq = baseSeq + 1;
    const t0 = Date.now();
    const waitPromises = allClients.map((c) => c.waitForBallSeq(targetSeq, 1000));

    const simRes = await fetch(`${BASE_1}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ runsOffBat: 4, isWicket: false }),
    });
    assert.equal(simRes.status, 201);

    const arrivalTimes = await Promise.all(waitPromises);
    const maxLatency = Math.max(...arrivalTimes.map((t) => t - t0));
    assert.ok(maxLatency < 1000, `Expected <1000ms fan-out, got ${maxLatency}ms`);
    console.log(
      `4. 50 concurrent WS clients (incl. cross-instance :4102 via Redis Pub/Sub) received seq #${targetSeq} in max ${maxLatency}ms (<1000ms)`
    );

    allClients.forEach((c) => c.ws.close());

    // 6. Reconnect replay verification (simulate 3 missed balls while offline, reconnect with since=beforeSeq)
    const simulatedSeqs: number[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await fetch(`${BASE_1}/api/matches/demo/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminData.token}`,
        },
        body: JSON.stringify({}),
      });
      assert.equal(r.status, 201);
      const body = (await r.json()) as { ball: { seq: number } };
      simulatedSeqs.push(body.ball.seq);
    }

    // If a match cycle reset occurred inside the 3 balls, anchor since at 0 for the new cycle
    const isContinuous =
      simulatedSeqs[1] === simulatedSeqs[0] + 1 &&
      simulatedSeqs[2] === simulatedSeqs[1] + 1;
    const replaySince = isContinuous ? simulatedSeqs[0] - 1 : 0;
    const expectedReplaySeqs = isContinuous
      ? simulatedSeqs
      : simulatedSeqs.slice(simulatedSeqs.lastIndexOf(1));

    const replayClient = await connectWs(
      `ws://localhost:${PORT_1}/ws?matchId=demo&since=${replaySince}`
    );
    await replayClient.waitForReplayComplete();
    const replayedSeqs = replayClient.messages
      .filter((m) => m.type === 'ball')
      .map((m) => Number(m.seq));
    assert.deepEqual(replayedSeqs, expectedReplaySeqs);
    replayClient.ws.close();
    console.log('5. Reconnect replay verified exact missed seqs:', replayedSeqs);

    // 7. Predictions (future over + duplicate lock) & Leaderboard
    const detailRes = await fetch(`${BASE_1}/api/matches/demo`);
    const detail = (await detailRes.json()) as {
      match: { currentInnings: number; oversLimit: number };
      scoreboard: { legalBalls: number };
    };
    const nextOpenOver = Math.min(
      detail.match.oversLimit,
      Math.floor(detail.scoreboard.legalBalls / 6) + 2
    );

    const predRes = await fetch(`${BASE_1}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${fanData.token}`,
      },
      body: JSON.stringify({
        innings: detail.match.currentInnings,
        over: nextOpenOver,
        bucket: '6-10',
      }),
    });
    assert.equal(predRes.status, 201);

    const dupPredRes = await fetch(`${BASE_1}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${fanData.token}`,
      },
      body: JSON.stringify({
        innings: detail.match.currentInnings,
        over: nextOpenOver,
        bucket: '11+',
      }),
    });
    assert.equal(dupPredRes.status, 409);

    const lbRes = await fetch(`${BASE_1}/api/matches/demo/leaderboard`);
    assert.equal(lbRes.status, 200);
    console.log('6. Over predictions, duplicate lock (409), and leaderboard verified');

    // 8. Chat moderation (422) & rate limit (5 per 10s -> 429 on 6th)
    const abuseRes = await fetch(`${BASE_1}/api/matches/demo/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ text: 'you are an asshole' }),
    });
    assert.equal(abuseRes.status, 422);

    for (let i = 1; i <= 5; i++) {
      const okChat = await fetch(`${BASE_1}/api/matches/demo/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${fanData.token}`,
        },
        body: JSON.stringify({ text: `Go RCB cheer #${i}!` }),
      });
      assert.equal(okChat.status, 201);
    }

    const rateLimitedChat = await fetch(`${BASE_1}/api/matches/demo/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${fanData.token}`,
      },
      body: JSON.stringify({ text: 'Message #6 within 10s' }),
    });
    assert.equal(rateLimitedChat.status, 429);
    console.log('7. Fan chat AI moderation (422) & 5/10s rate limit (429) verified');

    // 9. Ask the Match (grounded answer + refusal)
    const askGood = await fetch(`${BASE_1}/api/matches/demo/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Who is the top scorer?' }),
    });
    assert.equal(askGood.status, 200);
    const goodBody = (await askGood.json()) as { answer: string };
    assert.ok(goodBody.answer.length > 5);

    const askOos = await fetch(`${BASE_1}/api/matches/demo/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'What is the weather forecast tomorrow?' }),
    });
    assert.equal(askOos.status, 200);
    const oosBody = (await askOos.json()) as { answer: string };
    assert.match(oosBody.answer.toLowerCase(), /cannot answer|does not|stored match data/);
    console.log('8. Grounded Ask the Match & out-of-scope refusal verified');

    console.log('\nALL E2E CONTRACT, LOAD (50 CLIENTS <1s), AND REDIS G1 CHECKS PASSED!');
  } finally {
    proc1.kill('SIGTERM');
    proc2.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error('E2E verification failed:', err);
  process.exit(1);
});
