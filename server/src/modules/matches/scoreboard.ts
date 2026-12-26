import type {
  Ball,
  BatterSummary,
  BowlerSummary,
  InningsScoreboard,
  Match,
} from '@krikbuzz/shared';

export interface ComputedMatchState {
  innings1: InningsScoreboard | null;
  innings2: InningsScoreboard | null;
  current: InningsScoreboard;
}

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function computeInnings(
  match: Match,
  innings: number,
  balls: Ball[],
  target?: number
): InningsScoreboard {
  const battingTeam = innings === 1 ? match.teamAShort : match.teamBShort;
  const bowlingTeam = innings === 1 ? match.teamBShort : match.teamAShort;

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  const batters = new Map<
    string,
    { runs: number; balls: number; fours: number; sixes: number; isOut: boolean }
  >();
  const bowlers = new Map<
    string,
    { legalBalls: number; runsConceded: number; wickets: number }
  >();

  for (const b of balls) {
    runs += b.totalBallRuns;
    if (b.legalBall) legalBalls += 1;
    if (b.isWicket) wickets += 1;

    const batter = batters.get(b.batsman) ?? {
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
    };
    // Wides do not count as a ball faced by the batter
    if (b.extrasType !== 'wide') {
      batter.balls += 1;
    }
    batter.runs += b.runsOffBat;
    if (b.runsOffBat === 4) batter.fours += 1;
    if (b.runsOffBat === 6) batter.sixes += 1;
    if (b.isWicket) batter.isOut = true;
    batters.set(b.batsman, batter);

    if (!batters.has(b.nonStriker)) {
      batters.set(b.nonStriker, {
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
      });
    }

    const bowler = bowlers.get(b.bowler) ?? {
      legalBalls: 0,
      runsConceded: 0,
      wickets: 0,
    };
    if (b.legalBall) bowler.legalBalls += 1;
    // Byes & leg-byes don't count against bowler's runs conceded
    if (b.extrasType === 'none' || b.extrasType === 'wide' || b.extrasType === 'no_ball') {
      bowler.runsConceded += b.totalBallRuns;
    }
    if (b.isWicket && b.wicketType !== 'run_out') {
      bowler.wickets += 1;
    }
    bowlers.set(b.bowler, bowler);
  }

  const lastBall = balls[balls.length - 1];
  const toBatterSummary = (name: string): BatterSummary | null => {
    const s = batters.get(name);
    if (!s) return null;
    return {
      name,
      runs: s.runs,
      balls: s.balls,
      fours: s.fours,
      sixes: s.sixes,
      strikeRate: s.balls > 0 ? Number(((s.runs * 100) / s.balls).toFixed(1)) : 0,
      isOut: s.isOut,
    };
  };

  const toBowlerSummary = (name: string): BowlerSummary | null => {
    const s = bowlers.get(name);
    if (!s) return null;
    return {
      name,
      overs: formatOvers(s.legalBalls),
      runsConceded: s.runsConceded,
      wickets: s.wickets,
      economy:
        s.legalBalls > 0 ? Number(((s.runsConceded * 6) / s.legalBalls).toFixed(2)) : 0,
    };
  };

  const activeOver = lastBall ? lastBall.over : 1;
  const currentOverBalls = balls.filter((b) => b.over === activeOver);

  return {
    innings,
    battingTeam,
    bowlingTeam,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: legalBalls > 0 ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
    ...(target !== undefined ? { target } : {}),
    striker: lastBall ? toBatterSummary(lastBall.batsman) : null,
    nonStriker: lastBall ? toBatterSummary(lastBall.nonStriker) : null,
    currentBowler: lastBall ? toBowlerSummary(lastBall.bowler) : null,
    currentOverBalls,
  };
}

export function computeMatchScoreboard(match: Match, balls: Ball[]): ComputedMatchState {
  const inn1Balls = balls.filter((b) => b.innings === 1);
  const inn2Balls = balls.filter((b) => b.innings === 2);

  const innings1 =
    inn1Balls.length > 0 || match.currentInnings === 1
      ? computeInnings(match, 1, inn1Balls)
      : null;

  const target = innings1 ? innings1.runs + 1 : undefined;
  const innings2 =
    inn2Balls.length > 0 || match.currentInnings === 2
      ? computeInnings(match, 2, inn2Balls, target)
      : null;

  const current =
    match.currentInnings === 2 && innings2
      ? innings2
      : innings1 ?? computeInnings(match, 1, []);

  return { innings1, innings2, current };
}
