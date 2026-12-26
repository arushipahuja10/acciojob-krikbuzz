import type { Ball, Match } from '@krikbuzz/shared';
import { Card } from '../../components/ui/Card';

interface FullScorecardProps {
  match: Match | null;
  balls: Ball[];
}

function buildInningsTable(balls: Ball[], innings: number) {
  const innBalls = balls.filter((b) => b.innings === innings);
  if (innBalls.length === 0) return null;

  const batters = new Map<
    string,
    { runs: number; balls: number; fours: number; sixes: number; dismissal: string }
  >();
  const bowlers = new Map<
    string,
    { legalBalls: number; runs: number; wickets: number }
  >();

  let totalRuns = 0;
  let wickets = 0;
  let legalBalls = 0;
  let extras = 0;

  for (const b of innBalls) {
    totalRuns += b.totalBallRuns;
    extras += b.extras;
    if (b.legalBall) legalBalls += 1;
    if (b.isWicket) wickets += 1;

    const bat = batters.get(b.batsman) ?? {
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      dismissal: 'not out',
    };
    if (b.extrasType !== 'wide') bat.balls += 1;
    bat.runs += b.runsOffBat;
    if (b.runsOffBat === 4) bat.fours += 1;
    if (b.runsOffBat === 6) bat.sixes += 1;
    if (b.isWicket) {
      bat.dismissal = `${b.wicketType ?? 'out'} b ${b.bowler}`;
    }
    batters.set(b.batsman, bat);

    if (!batters.has(b.nonStriker)) {
      batters.set(b.nonStriker, {
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        dismissal: 'not out',
      });
    }

    const bowl = bowlers.get(b.bowler) ?? { legalBalls: 0, runs: 0, wickets: 0 };
    if (b.legalBall) bowl.legalBalls += 1;
    if (b.extrasType === 'none' || b.extrasType === 'wide' || b.extrasType === 'no_ball') {
      bowl.runs += b.totalBallRuns;
    }
    if (b.isWicket && b.wicketType !== 'run_out') bowl.wickets += 1;
    bowlers.set(b.bowler, bowl);
  }

  return {
    totalRuns,
    wickets,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    extras,
    batters: [...batters.entries()],
    bowlers: [...bowlers.entries()],
  };
}

export function FullScorecard({ match, balls }: FullScorecardProps) {
  const inn1 = buildInningsTable(balls, 1);
  const inn2 = buildInningsTable(balls, 2);

  if (!inn1 && !inn2) {
    return (
      <Card className="p-6 text-center text-xs text-ink-muted">
        Scorecard will populate as soon as the first ball is bowled.
      </Card>
    );
  }

  const inningsList = [
    { num: 1, team: match?.teamA ?? 'Royal Challengers', data: inn1 },
    { num: 2, team: match?.teamB ?? 'Mumbai Mavericks', data: inn2 },
  ].filter((x) => x.data !== null);

  return (
    <div className="space-y-4">
      {inningsList.map(({ num, team, data }) => (
        <Card key={num} className="overflow-hidden">
          <div className="bg-moss text-white px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs sm:text-sm font-bold">{team} Innings</span>
            <span className="font-mono text-xs sm:text-sm font-bold tabular-nums">
              {data!.totalRuns}/{data!.wickets} ({data!.overs} ov)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-inset text-ink-muted border-b border-[var(--border-hairline)]">
                <tr className="text-left">
                  <th className="px-4 py-2 font-semibold">Batter</th>
                  <th className="px-2 py-2 font-semibold hidden sm:table-cell">Status</th>
                  <th className="px-2 py-2 text-right font-semibold">R</th>
                  <th className="px-2 py-2 text-right font-semibold">B</th>
                  <th className="px-2 py-2 text-right font-semibold">4s</th>
                  <th className="px-2 py-2 text-right font-semibold">6s</th>
                  <th className="px-4 py-2 text-right font-semibold">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
                {data!.batters.map(([name, s]) => (
                  <tr key={name}>
                    <td className="px-4 py-2 font-semibold text-ink-primary">
                      {name}
                      <span className="block sm:hidden text-[10px] font-normal text-ink-muted">
                        {s.dismissal}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-ink-muted hidden sm:table-cell">
                      {s.dismissal}
                    </td>
                    <td className="px-2 py-2 text-right font-bold text-ink-primary">{s.runs}</td>
                    <td className="px-2 py-2 text-right text-ink-muted">{s.balls}</td>
                    <td className="px-2 py-2 text-right text-ink-muted">{s.fours}</td>
                    <td className="px-2 py-2 text-right text-ink-muted">{s.sixes}</td>
                    <td className="px-4 py-2 text-right font-mono text-ink-muted">
                      {s.balls > 0 ? ((s.runs * 100) / s.balls).toFixed(1) : '0.0'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2 bg-inset border-y border-[var(--border-hairline)] text-xs flex justify-between text-ink-muted">
            <span>Extras</span>
            <span className="font-mono font-semibold text-ink-primary tabular-nums">
              {data!.extras}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-inset text-ink-muted border-b border-[var(--border-hairline)]">
                <tr className="text-left">
                  <th className="px-4 py-2 font-semibold">Bowler</th>
                  <th className="px-2 py-2 text-right font-semibold">O</th>
                  <th className="px-2 py-2 text-right font-semibold">R</th>
                  <th className="px-2 py-2 text-right font-semibold">W</th>
                  <th className="px-4 py-2 text-right font-semibold">ECO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
                {data!.bowlers.map(([name, b]) => (
                  <tr key={name}>
                    <td className="px-4 py-2 font-semibold text-ink-primary">{name}</td>
                    <td className="px-2 py-2 text-right font-mono text-ink-muted">
                      {Math.floor(b.legalBalls / 6)}.{b.legalBalls % 6}
                    </td>
                    <td className="px-2 py-2 text-right text-ink-muted">{b.runs}</td>
                    <td className="px-2 py-2 text-right font-bold text-ink-primary">
                      {b.wickets}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-ink-muted">
                      {b.legalBalls > 0 ? ((b.runs * 6) / b.legalBalls).toFixed(2) : '0.00'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ))}
    </div>
  );
}
