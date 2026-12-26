import type { Ball, InningsSummary, Match } from '@krikbuzz/shared';
import { pool } from '../../config/db.js';
import { getBallsSince, getMatchDetail } from '../matches/matches.service.js';
import { computeMatchScoreboard } from '../matches/scoreboard.js';
import { wsHub } from '../realtime/wsHub.js';
import { callGemini } from './gemini.client.js';

function computeInningsLeaders(balls: Ball[]) {
  const batters = new Map<string, { runs: number; balls: number; fours: number; sixes: number }>();
  const bowlers = new Map<string, { wickets: number; runs: number; legalBalls: number }>();

  for (const b of balls) {
    const bat = batters.get(b.batsman) ?? { runs: 0, balls: 0, fours: 0, sixes: 0 };
    if (b.extrasType !== 'wide') bat.balls += 1;
    bat.runs += b.runsOffBat;
    if (b.runsOffBat === 4) bat.fours += 1;
    if (b.runsOffBat === 6) bat.sixes += 1;
    batters.set(b.batsman, bat);

    const bowl = bowlers.get(b.bowler) ?? { wickets: 0, runs: 0, legalBalls: 0 };
    if (b.legalBall) bowl.legalBalls += 1;
    if (b.extrasType === 'none' || b.extrasType === 'wide' || b.extrasType === 'no_ball') {
      bowl.runs += b.totalBallRuns;
    }
    if (b.isWicket && b.wicketType !== 'run_out') bowl.wickets += 1;
    bowlers.set(b.bowler, bowl);
  }

  const topBatter = [...batters.entries()].sort((a, b) => b[1].runs - a[1].runs)[0];
  const topBowler = [...bowlers.entries()].sort(
    (a, b) => b[1].wickets - a[1].wickets || a[1].runs - b[1].runs
  )[0];

  return { topBatter, topBowler };
}

function buildFallbackHighlights(match: Match, innings: number, balls: Ball[]): string[] {
  const state = computeMatchScoreboard(match, balls);
  const inn = innings === 1 ? state.innings1 : state.innings2;
  const innBalls = balls.filter((b) => b.innings === innings);
  const { topBatter, topBowler } = computeInningsLeaders(innBalls);
  const boundaries = innBalls.filter((b) => b.runsOffBat === 4 || b.runsOffBat === 6).length;

  const h1 = inn
    ? `${inn.battingTeam} posted ${inn.runs}/${inn.wickets} in ${inn.overs} overs (CRR ${inn.runRate.toFixed(2)}).`
    : `Innings ${innings} concluded.`;
  const h2 = topBatter
    ? `${topBatter[0]} top-scored with ${topBatter[1].runs} runs off ${topBatter[1].balls} balls.`
    : `Balanced batting effort across ${boundaries} boundaries.`;
  const h3 = topBowler
    ? `${topBowler[0]} led the attack with ${topBowler[1].wickets} wicket${topBowler[1].wickets === 1 ? '' : 's'} for ${topBowler[1].runs} runs.`
    : `${boundaries} boundaries struck across the innings.`;

  return [h1, h2, h3];
}

export async function generateInningsSummary(
  matchId: string,
  innings: number
): Promise<InningsSummary | null> {
  const { match } = await getMatchDetail(matchId);
  const allBalls = await getBallsSince(matchId, 0);
  const innBalls = allBalls.filter((b) => b.innings === innings);
  if (innBalls.length === 0) return null;

  const state = computeMatchScoreboard(match, allBalls);
  const innScore = innings === 1 ? state.innings1 : state.innings2;
  const { topBatter, topBowler } = computeInningsLeaders(innBalls);

  const facts = {
    innings,
    team: innScore?.battingTeam,
    runs: innScore?.runs ?? 0,
    wickets: innScore?.wickets ?? 0,
    overs: innScore?.overs ?? '0.0',
    runRate: innScore?.runRate ?? 0,
    topBatter: topBatter ? { name: topBatter[0], ...topBatter[1] } : null,
    topBowler: topBowler ? { name: topBowler[0], ...topBowler[1] } : null,
    boundaries: innBalls.filter((b) => b.runsOffBat === 4 || b.runsOffBat === 6).length,
  };

  let highlights = buildFallbackHighlights(match, innings, allBalls);

  const raw = await callGemini({
    systemInstruction:
      'Summarize the completed cricket innings into strictly 3 short bullet highlights in JSON: {"highlights": [string, string, string]}. Use ONLY numbers present in the JSON input.',
    prompt: JSON.stringify(facts),
    temperature: 0.2,
    maxOutputTokens: 200,
    timeoutMs: 3500,
    jsonMode: true,
  });

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { highlights?: string[] };
      if (Array.isArray(parsed.highlights) && parsed.highlights.length >= 3) {
        highlights = parsed.highlights.slice(0, 3).map((s) => String(s));
      }
    } catch {
      // Keep deterministic fallback highlights
    }
  }

  const { rows } = await pool.query<{ created_at: Date }>(
    `INSERT INTO innings_summaries (match_id, innings, cycle, highlights)
     VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (match_id, innings, cycle) DO UPDATE
       SET highlights = EXCLUDED.highlights
     RETURNING created_at`,
    [matchId, innings, match.cycle, JSON.stringify(highlights)]
  );

  const summary: InningsSummary = {
    matchId,
    innings,
    highlights,
    createdAt: rows[0].created_at.toISOString(),
  };

  wsHub.broadcastEvent(matchId, { type: 'innings_summary', summary });
  return summary;
}

export async function getInningsSummaries(matchId: string): Promise<InningsSummary[]> {
  const { match } = await getMatchDetail(matchId);
  const { rows } = await pool.query<{
    match_id: string;
    innings: number;
    highlights: string[];
    created_at: Date;
  }>(
    `SELECT match_id, innings, highlights, created_at
     FROM innings_summaries
     WHERE match_id = $1 AND cycle = $2
     ORDER BY innings ASC`,
    [matchId, match.cycle]
  );

  return rows.map((r) => ({
    matchId: r.match_id,
    innings: r.innings,
    highlights: r.highlights,
    createdAt: r.created_at.toISOString(),
  }));
}
