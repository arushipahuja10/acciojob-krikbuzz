import type { Ball, Match } from '@krikbuzz/shared';
import { getBallsSince, getMatchDetail } from '../matches/matches.service.js';
import { computeMatchScoreboard } from '../matches/scoreboard.js';
import { callGemini } from './gemini.client.js';

export const REFUSAL_MESSAGE =
  'I cannot answer that from the stored match data. Ask about scores, batters, bowlers, run rate, wickets, or recent overs in this match.';

export interface MatchFactSheet {
  match: {
    id: string;
    title: string;
    teamA: string;
    teamB: string;
    status: string;
    oversLimit: number;
    currentInnings: number;
  };
  totalDeliveries: number;
  innings: Array<{
    innings: number;
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    runRate: number;
    target?: number;
    fours: number;
    sixes: number;
    extras: number;
    batters: Array<{
      name: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      isOut: boolean;
    }>;
    bowlers: Array<{
      name: string;
      overs: string;
      runsConceded: number;
      wickets: number;
      economy: number;
    }>;
    lastOver: { over: number; runs: number; wickets: number } | null;
  }>;
}

export function buildMatchFactSheet(match: Match, balls: Ball[]): MatchFactSheet {
  const state = computeMatchScoreboard(match, balls);
  const inningsNumbers = [1, 2].filter((inn) =>
    balls.some((b) => b.innings === inn)
  );

  const inningsSummaries = inningsNumbers.map((innNum) => {
    const innBalls = balls.filter((b) => b.innings === innNum);
    const score = innNum === 1 ? state.innings1! : state.innings2!;

    const batterMap = new Map<
      string,
      { runs: number; balls: number; fours: number; sixes: number; isOut: boolean }
    >();
    const bowlerMap = new Map<
      string,
      { legalBalls: number; runsConceded: number; wickets: number }
    >();

    let fours = 0;
    let sixes = 0;
    let extras = 0;

    for (const b of innBalls) {
      extras += b.extras;
      if (b.runsOffBat === 4) fours += 1;
      if (b.runsOffBat === 6) sixes += 1;

      const bat = batterMap.get(b.batsman) ?? {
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
      batterMap.set(b.batsman, bat);

      const bowl = bowlerMap.get(b.bowler) ?? {
        legalBalls: 0,
        runsConceded: 0,
        wickets: 0,
      };
      if (b.legalBall) bowl.legalBalls += 1;
      if (
        b.extrasType === 'none' ||
        b.extrasType === 'wide' ||
        b.extrasType === 'no_ball'
      ) {
        bowl.runsConceded += b.totalBallRuns;
      }
      if (b.isWicket && b.wicketType !== 'run_out') bowl.wickets += 1;
      bowlerMap.set(b.bowler, bowl);
    }

    const batters = [...batterMap.entries()]
      .map(([name, s]) => ({
        name,
        runs: s.runs,
        balls: s.balls,
        fours: s.fours,
        sixes: s.sixes,
        strikeRate: s.balls > 0 ? Number(((s.runs * 100) / s.balls).toFixed(1)) : 0,
        isOut: s.isOut,
      }))
      .sort((a, b) => b.runs - a.runs || a.balls - b.balls);

    const bowlers = [...bowlerMap.entries()]
      .map(([name, s]) => ({
        name,
        overs: `${Math.floor(s.legalBalls / 6)}.${s.legalBalls % 6}`,
        runsConceded: s.runsConceded,
        wickets: s.wickets,
        economy:
          s.legalBalls > 0
            ? Number(((s.runsConceded * 6) / s.legalBalls).toFixed(2))
            : 0,
      }))
      .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);

    const maxOver = innBalls.reduce((m, b) => Math.max(m, b.over), 0);
    const lastOverBalls = innBalls.filter((b) => b.over === maxOver);
    const lastOver =
      maxOver > 0
        ? {
            over: maxOver,
            runs: lastOverBalls.reduce((s, b) => s + b.totalBallRuns, 0),
            wickets: lastOverBalls.filter((b) => b.isWicket).length,
          }
        : null;

    return {
      innings: innNum,
      battingTeam: score.battingTeam,
      bowlingTeam: score.bowlingTeam,
      runs: score.runs,
      wickets: score.wickets,
      overs: score.overs,
      runRate: score.runRate,
      ...(score.target !== undefined ? { target: score.target } : {}),
      fours,
      sixes,
      extras,
      batters,
      bowlers,
      lastOver,
    };
  });

  return {
    match: {
      id: match.id,
      title: match.title,
      teamA: match.teamA,
      teamB: match.teamB,
      status: match.status,
      oversLimit: match.oversLimit,
      currentInnings: match.currentInnings,
    },
    totalDeliveries: balls.length,
    innings: inningsSummaries,
  };
}

export function answerFromFactSheetFallback(
  question: string,
  facts: MatchFactSheet
): string {
  if (facts.totalDeliveries === 0 || facts.innings.length === 0) {
    return 'No deliveries have been bowled yet in this match, so match stats are not available yet.';
  }

  const q = question.toLowerCase();
  const current =
    facts.innings.find((i) => i.innings === facts.match.currentInnings) ??
    facts.innings[facts.innings.length - 1];

  // Explicitly refuse out-of-scope / predictive / external questions
  if (
    /\b(weather|rain|temperature|toss|umpire|stadium|crowd|tickets|who will win|predict|ipl|world cup|career|salary)\b/i.test(
      q
    )
  ) {
    return REFUSAL_MESSAGE;
  }

  if (/\b(top scorer|most runs|highest scorer|leading scorer|best batter)\b/i.test(q)) {
    const allBatters = facts.innings.flatMap((i) => i.batters);
    const top = allBatters.sort((a, b) => b.runs - a.runs)[0];
    if (!top) return REFUSAL_MESSAGE;
    return `${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls (${top.fours} fours, ${top.sixes} sixes, SR ${top.strikeRate}).`;
  }

  if (/\b(best bowler|top bowler|most wickets|leading wicket)\b/i.test(q)) {
    const allBowlers = facts.innings.flatMap((i) => i.bowlers);
    const top = allBowlers.sort(
      (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
    )[0];
    if (!top) return REFUSAL_MESSAGE;
    return `${top.name} leads the bowling with ${top.wickets} wicket${top.wickets === 1 ? '' : 's'} for ${top.runsConceded} runs in ${top.overs} overs (Econ ${top.economy}).`;
  }

  if (/\b(run rate|crr)\b/i.test(q)) {
    return `${current.battingTeam} is scoring at a current run rate of ${current.runRate.toFixed(2)} (${current.runs}/${current.wickets} in ${current.overs} overs).`;
  }

  if (/\b(last over|recent over|previous over)\b/i.test(q) && current.lastOver) {
    return `In Over ${current.lastOver.over}, ${current.battingTeam} scored ${current.lastOver.runs} runs and lost ${current.lastOver.wickets} wicket${current.lastOver.wickets === 1 ? '' : 's'}.`;
  }

  if (/\b(six|sixes|four|fours|boundaries)\b/i.test(q)) {
    return `In Innings ${current.innings}, ${current.battingTeam} has hit ${current.fours} fours and ${current.sixes} sixes.`;
  }

  if (/\b(score|wickets|overs|target|status)\b/i.test(q)) {
    const targetText =
      current.target !== undefined ? ` chasing a target of ${current.target}` : '';
    return `${current.battingTeam} is ${current.runs}/${current.wickets} in ${current.overs} overs (CRR ${current.runRate.toFixed(2)})${targetText}.`;
  }

  return REFUSAL_MESSAGE;
}

export async function askMatchQuestion(
  matchId: string,
  question: string
): Promise<{ answer: string }> {
  const { match } = await getMatchDetail(matchId);
  const balls = await getBallsSince(matchId, 0);
  const facts = buildMatchFactSheet(match, balls);

  if (facts.totalDeliveries === 0) {
    return {
      answer:
        'No deliveries have been bowled yet in this match, so I cannot answer stats questions yet.',
    };
  }

  const aiAnswer = await callGemini({
    systemInstruction: [
      'You are Krikbuzz Live Match Analyst. Answer the user question using ONLY the exact facts and numbers in the MATCH_DATA JSON below.',
      'STRICT RULES:',
      '1. NEVER invent, guess, or extrapolate any run, wicket, player, venue, toss, weather, career stat, or future match prediction.',
      `2. If MATCH_DATA does not contain the answer, respond with: "${REFUSAL_MESSAGE}"`,
      '3. Keep the answer concise (1-3 sentences) and cite exact figures from MATCH_DATA.',
    ].join('\n'),
    prompt: `MATCH_DATA:\n${JSON.stringify(facts)}\n\nQUESTION: ${question.trim()}`,
    temperature: 0,
    maxOutputTokens: 180,
    timeoutMs: 4500,
  });

  if (aiAnswer) {
    return { answer: aiAnswer };
  }

  return { answer: answerFromFactSheetFallback(question, facts) };
}
