import type { Ball, ExtrasType, WicketType } from '@krikbuzz/shared';
import { env } from '../../config/env.js';
import {
  getBallsSince,
  getMatchDetail,
  recordBall,
  resetMatchCycle,
  type RecordBallInput,
} from '../matches/matches.service.js';
import { wsHub } from '../realtime/wsHub.js';

const TEAM_A_BATTERS = [
  'Virat Kohli',
  'Phil Salt',
  'Rajat Patidar',
  'Liam Livingstone',
  'Jitesh Sharma',
  'Tim David',
  'Krunal Pandya',
  'Bhuvneshwar Kumar',
  'Josh Hazlewood',
  'Yash Dayal',
  'Suyash Sharma',
];

const TEAM_B_BATTERS = [
  'Rohit Sharma',
  'Will Jacks',
  'Suryakumar Yadav',
  'Tilak Varma',
  'Hardik Pandya',
  'Naman Dhir',
  'Mitchell Santner',
  'Deepak Chahar',
  'Jasprit Bumrah',
  'Trent Boult',
  'Karn Sharma',
];

const TEAM_A_BOWLERS = [
  'Bhuvneshwar Kumar',
  'Josh Hazlewood',
  'Yash Dayal',
  'Krunal Pandya',
  'Suyash Sharma',
  'Liam Livingstone',
];

const TEAM_B_BOWLERS = [
  'Jasprit Bumrah',
  'Trent Boult',
  'Deepak Chahar',
  'Hardik Pandya',
  'Mitchell Santner',
  'Karn Sharma',
];

const WICKET_TYPES: Exclude<WicketType, null>[] = [
  'caught',
  'bowled',
  'lbw',
  'caught',
  'run_out',
  'stumped',
];

type BallHook = (result: {
  ball: Ball;
  overCompleted: boolean;
  inningsEnded: boolean;
  matchEnded: boolean;
}) => void | Promise<void>;

const onBallHooks: BallHook[] = [];

export function registerOnBallHook(hook: BallHook): void {
  onBallHooks.push(hook);
}

interface OutcomeSample {
  runsOffBat: number;
  extras: number;
  extrasType: ExtrasType;
  legalBall: boolean;
  isWicket: boolean;
  wicketType: WicketType;
}

function sampleRealisticOutcome(): OutcomeSample {
  const r = Math.random();
  if (r < 0.31) {
    return { runsOffBat: 0, extras: 0, extrasType: 'none', legalBall: true, isWicket: false, wicketType: null };
  }
  if (r < 0.66) {
    return { runsOffBat: 1, extras: 0, extrasType: 'none', legalBall: true, isWicket: false, wicketType: null };
  }
  if (r < 0.75) {
    return { runsOffBat: 2, extras: 0, extrasType: 'none', legalBall: true, isWicket: false, wicketType: null };
  }
  if (r < 0.77) {
    return { runsOffBat: 3, extras: 0, extrasType: 'none', legalBall: true, isWicket: false, wicketType: null };
  }
  if (r < 0.89) {
    return { runsOffBat: 4, extras: 0, extrasType: 'none', legalBall: true, isWicket: false, wicketType: null };
  }
  if (r < 0.945) {
    return { runsOffBat: 6, extras: 0, extrasType: 'none', legalBall: true, isWicket: false, wicketType: null };
  }
  if (r < 0.965) {
    return { runsOffBat: 0, extras: 1, extrasType: 'wide', legalBall: false, isWicket: false, wicketType: null };
  }
  if (r < 0.975) {
    return { runsOffBat: 1, extras: 1, extrasType: 'no_ball', legalBall: false, isWicket: false, wicketType: null };
  }
  const wicketType = WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
  return { runsOffBat: 0, extras: 0, extrasType: 'none', legalBall: true, isWicket: true, wicketType };
}

function buildNextBallInput(
  innings: number,
  inningsBalls: Ball[],
  override?: Partial<RecordBallInput>
): RecordBallInput {
  const battingRoster = innings === 1 ? TEAM_A_BATTERS : TEAM_B_BATTERS;
  const bowlingRoster = innings === 1 ? TEAM_B_BOWLERS : TEAM_A_BOWLERS;

  const legalBalls = inningsBalls.filter((b) => b.legalBall).length;
  const over = Math.floor(legalBalls / 6) + 1;
  const legalInCurrentOver = legalBalls % 6;

  // Determine current striker, non-striker, and next batter index
  const dismissed = new Set<string>();
  for (const b of inningsBalls) {
    if (b.isWicket) dismissed.add(b.batsman);
  }

  let striker = battingRoster[0];
  let nonStriker = battingRoster[1];

  const lastBall = inningsBalls[inningsBalls.length - 1];
  if (lastBall) {
    striker = lastBall.batsman;
    nonStriker = lastBall.nonStriker;

    if (lastBall.isWicket) {
      const nextBatter = battingRoster.find(
        (p) => !dismissed.has(p) && p !== nonStriker
      );
      if (nextBatter) striker = nextBatter;
    } else if (lastBall.runsOffBat % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    // End of over swaps strike
    if (lastBall.legalBall && legalInCurrentOver === 0) {
      [striker, nonStriker] = [nonStriker, striker];
    }
  }

  const bowler = bowlingRoster[(over - 1) % bowlingRoster.length];
  const sample = sampleRealisticOutcome();

  const legalBall = override?.legalBall ?? sample.legalBall;
  const ballInOver = legalBall ? legalInCurrentOver + 1 : legalInCurrentOver + 1;

  return {
    innings,
    over,
    ballInOver,
    legalBall,
    runsOffBat: override?.runsOffBat ?? sample.runsOffBat,
    extras: override?.extras ?? sample.extras,
    extrasType: override?.extrasType ?? sample.extrasType,
    isWicket: override?.isWicket ?? sample.isWicket,
    wicketType:
      override?.isWicket === false
        ? null
        : (override?.wicketType ?? sample.wicketType),
    batsman: override?.batsman ?? striker,
    nonStriker: override?.nonStriker ?? nonStriker,
    bowler: override?.bowler ?? bowler,
  };
}

class MatchSimulator {
  private timer: NodeJS.Timeout | null = null;
  private locks = new Map<string, Promise<void>>();
  private resetPending = false;

  private withLock<T>(matchId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(matchId) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.locks.set(
      matchId,
      next.then(
        () => undefined,
        () => undefined
      )
    );
    return next;
  }

  async simulateNextBall(
    matchId: string,
    override?: Partial<RecordBallInput>
  ): Promise<Ball> {
    return this.withLock(matchId, async () => {
      const { match } = await getMatchDetail(matchId);

      if (match.status === 'completed') {
        const cycle = await resetMatchCycle(matchId);
        wsHub.broadcastEvent(matchId, { type: 'match_reset', matchId, cycle });
      }

      const refreshed = await getMatchDetail(matchId);
      const allBalls = await getBallsSince(matchId, 0);
      const innBalls = allBalls.filter(
        (b) => b.innings === refreshed.match.currentInnings
      );

      const input = buildNextBallInput(
        refreshed.match.currentInnings,
        innBalls,
        override
      );
      const result = await recordBall(matchId, input);

      // Immediate <1s WebSocket fan-out
      wsHub.broadcastBall(result.ball);

      // Fire non-blocking downstream hooks (predictions scoring, AI commentary, innings summary)
      for (const hook of onBallHooks) {
        Promise.resolve(
          hook({
            ball: result.ball,
            overCompleted: result.overCompleted,
            inningsEnded: result.inningsEnded,
            matchEnded: result.matchEnded,
          })
        ).catch((err) => {
          console.error('[simulator] Post-ball hook error:', err);
        });
      }

      return result.ball;
    });
  }

  startDemoLoop(): void {
    if (this.timer || !env.ENABLE_DEMO_SIMULATOR) return;

    this.timer = setInterval(() => {
      if (this.resetPending) return;
      this.tickDemo().catch((err) => {
        console.warn('[simulator] Demo tick error:', err instanceof Error ? err.message : err);
      });
    }, env.SIMULATOR_INTERVAL_MS);

    console.log(
      `[simulator] Always-live 'demo' loop active (${env.SIMULATOR_INTERVAL_MS}ms interval)`
    );
  }

  private async tickDemo(): Promise<void> {
    const { match } = await getMatchDetail('demo');
    if (match.status === 'completed') {
      this.resetPending = true;
      setTimeout(async () => {
        try {
          const cycle = await resetMatchCycle('demo');
          wsHub.broadcastEvent('demo', { type: 'match_reset', matchId: 'demo', cycle });
        } finally {
          this.resetPending = false;
        }
      }, 6000);
      return;
    }

    await this.simulateNextBall('demo');
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const matchSimulator = new MatchSimulator();
