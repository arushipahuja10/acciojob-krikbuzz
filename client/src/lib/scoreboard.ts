import type {
  Ball,
  BatterSummary,
  BowlerSummary,
  InningsScoreboard,
  Match,
} from '@krikbuzz/shared';

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function computeClientScoreboard(
  match: Match | null,
  balls: Ball[]
): InningsScoreboard {
  const innings = match?.currentInnings ?? 1;
  const inn1Runs = balls
    .filter((b) => b.innings === 1)
    .reduce((acc, b) => acc + b.totalBallRuns, 0);

  const innBalls = balls.filter((b) => b.innings === innings);
  const battingTeam = innings === 1 ? match?.teamAShort ?? 'RCB' : match?.teamBShort ?? 'MMV';
  const bowlingTeam = innings === 1 ? match?.teamBShort ?? 'MMV' : match?.teamAShort ?? 'RCB';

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

  for (const b of innBalls) {
    runs += b.totalBallRuns;
    if (b.legalBall) legalBalls += 1;
    if (b.isWicket) wickets += 1;

    const bat = batters.get(b.batsman) ?? {
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
    };
    if (b.extrasType !== 'wide') bat.balls += 1;
    bat.runs += b.runsOffBat;
    if (b.runsOffBat === 4) bat.fours += 1;
    if (b.runsOffBat === 6) bat.sixes += 1;
    if (b.isWicket) bat.isOut = true;
    batters.set(b.batsman, bat);

    if (!batters.has(b.nonStriker)) {
      batters.set(b.nonStriker, { runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false });
    }

    const bowl = bowlers.get(b.bowler) ?? { legalBalls: 0, runsConceded: 0, wickets: 0 };
    if (b.legalBall) bowl.legalBalls += 1;
    if (b.extrasType === 'none' || b.extrasType === 'wide' || b.extrasType === 'no_ball') {
      bowl.runsConceded += b.totalBallRuns;
    }
    if (b.isWicket && b.wicketType !== 'run_out') bowl.wickets += 1;
    bowlers.set(b.bowler, bowl);
  }

  const lastBall = innBalls[innBalls.length - 1];
  const toBatter = (name: string): BatterSummary | null => {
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

  const toBowler = (name: string): BowlerSummary | null => {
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
  const currentOverBalls = innBalls.filter((b) => b.over === activeOver);

  return {
    innings,
    battingTeam,
    bowlingTeam,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: legalBalls > 0 ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
    ...(innings === 2 ? { target: inn1Runs + 1 } : {}),
    striker: lastBall ? toBatter(lastBall.batsman) : null,
    nonStriker: lastBall ? toBatter(lastBall.nonStriker) : null,
    currentBowler: lastBall ? toBowler(lastBall.bowler) : null,
    currentOverBalls,
  };
}
