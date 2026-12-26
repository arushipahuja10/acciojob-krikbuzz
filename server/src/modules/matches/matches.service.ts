import type { Ball, ExtrasType, Match, MatchStatus, WicketType } from '@krikbuzz/shared';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { computeMatchScoreboard, type ComputedMatchState } from './scoreboard.js';

interface DbMatchRow {
  id: string;
  title: string;
  team_a: string;
  team_b: string;
  team_a_short: string;
  team_b_short: string;
  overs_limit: number;
  status: MatchStatus;
  current_innings: number;
  cycle: number;
}

interface DbBallRow {
  id: string;
  match_id: string;
  seq: number;
  innings: number;
  over_num: number;
  ball_in_over: number;
  legal_ball: boolean;
  runs_off_bat: number;
  extras: number;
  extras_type: ExtrasType;
  total_ball_runs: number;
  is_wicket: boolean;
  wicket_type: WicketType;
  batsman: string;
  non_striker: string;
  bowler: string;
  commentary: string | null;
  created_at: Date;
}

export function mapMatchRow(row: DbMatchRow): Match {
  return {
    id: row.id,
    title: row.title,
    teamA: row.team_a,
    teamB: row.team_b,
    teamAShort: row.team_a_short,
    teamBShort: row.team_b_short,
    oversLimit: row.overs_limit,
    status: row.status,
    currentInnings: row.current_innings,
    cycle: row.cycle,
  };
}

export function mapBallRow(row: DbBallRow): Ball {
  return {
    id: String(row.id),
    matchId: row.match_id,
    seq: row.seq,
    innings: row.innings,
    over: row.over_num,
    ballInOver: row.ball_in_over,
    legalBall: row.legal_ball,
    runsOffBat: row.runs_off_bat,
    extras: row.extras,
    extrasType: row.extras_type,
    totalBallRuns: row.total_ball_runs,
    isWicket: row.is_wicket,
    wicketType: row.wicket_type,
    batsman: row.batsman,
    nonStriker: row.non_striker,
    bowler: row.bowler,
    commentary: row.commentary,
    createdAt: row.created_at.toISOString(),
  };
}

export async function listMatchesWithScoreboard(): Promise<
  Array<Match & { scoreboard: ComputedMatchState['current'] }>
> {
  const { rows: matchRows } = await pool.query<DbMatchRow>(
    `SELECT id, title, team_a, team_b, team_a_short, team_b_short, overs_limit, status, current_innings, cycle
     FROM matches ORDER BY CASE WHEN id = 'demo' THEN 0 ELSE 1 END, created_at ASC`
  );

  const results: Array<Match & { scoreboard: ComputedMatchState['current'] }> = [];
  for (const row of matchRows) {
    const match = mapMatchRow(row);
    const balls = await getBallsSince(match.id, 0);
    const state = computeMatchScoreboard(match, balls);
    results.push({ ...match, scoreboard: state.current });
  }
  return results;
}

export async function getMatchDetail(
  matchId: string
): Promise<{ match: Match; state: ComputedMatchState; ballsCount: number }> {
  const { rows } = await pool.query<DbMatchRow>(
    `SELECT id, title, team_a, team_b, team_a_short, team_b_short, overs_limit, status, current_innings, cycle
     FROM matches WHERE id = $1`,
    [matchId]
  );
  if (!rows[0]) {
    throw new AppError(404, `Match '${matchId}' not found`, 'MATCH_NOT_FOUND');
  }
  const match = mapMatchRow(rows[0]);
  const balls = await getBallsSince(matchId, 0);
  return {
    match,
    state: computeMatchScoreboard(match, balls),
    ballsCount: balls.length,
  };
}

export async function getBallsSince(matchId: string, sinceSeq: number): Promise<Ball[]> {
  const { rows } = await pool.query<DbBallRow>(
    `SELECT id, match_id, seq, innings, over_num, ball_in_over, legal_ball,
            runs_off_bat, extras, extras_type, total_ball_runs,
            is_wicket, wicket_type, batsman, non_striker, bowler, commentary, created_at
     FROM balls
     WHERE match_id = $1 AND seq > $2
     ORDER BY seq ASC`,
    [matchId, sinceSeq]
  );
  return rows.map(mapBallRow);
}

export interface RecordBallInput {
  innings: number;
  over: number;
  ballInOver: number;
  legalBall: boolean;
  runsOffBat: number;
  extras: number;
  extrasType: ExtrasType;
  isWicket: boolean;
  wicketType: WicketType;
  batsman: string;
  nonStriker: string;
  bowler: string;
  commentary?: string | null;
}

export interface RecordBallResult {
  ball: Ball;
  match: Match;
  overCompleted: boolean;
  inningsEnded: boolean;
  matchEnded: boolean;
}

export async function recordBall(
  matchId: string,
  input: RecordBallInput
): Promise<RecordBallResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const matchRes = await client.query<DbMatchRow>(
      `SELECT id, title, team_a, team_b, team_a_short, team_b_short, overs_limit, status, current_innings, cycle
       FROM matches WHERE id = $1 FOR UPDATE`,
      [matchId]
    );
    if (!matchRes.rows[0]) {
      throw new AppError(404, `Match '${matchId}' not found`, 'MATCH_NOT_FOUND');
    }
    const match = mapMatchRow(matchRes.rows[0]);

    const seqRes = await client.query<{ next_seq: number }>(
      `SELECT COALESCE(MAX(seq), 0) + 1 AS next_seq FROM balls WHERE match_id = $1`,
      [matchId]
    );
    const nextSeq = seqRes.rows[0].next_seq;
    const totalBallRuns = input.runsOffBat + input.extras;

    const insertRes = await client.query<DbBallRow>(
      `INSERT INTO balls (
        match_id, seq, innings, over_num, ball_in_over, legal_ball,
        runs_off_bat, extras, extras_type, total_ball_runs,
        is_wicket, wicket_type, batsman, non_striker, bowler, commentary
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
      RETURNING id, match_id, seq, innings, over_num, ball_in_over, legal_ball,
                runs_off_bat, extras, extras_type, total_ball_runs,
                is_wicket, wicket_type, batsman, non_striker, bowler, commentary, created_at`,
      [
        matchId,
        nextSeq,
        input.innings,
        input.over,
        input.ballInOver,
        input.legalBall,
        input.runsOffBat,
        input.extras,
        input.extrasType,
        totalBallRuns,
        input.isWicket,
        input.wicketType,
        input.batsman,
        input.nonStriker,
        input.bowler,
        input.commentary ?? null,
      ]
    );

    const ball = mapBallRow(insertRes.rows[0]);

    // Check innings & match completion
    const innRes = await client.query<{
      legal_balls: string;
      wickets: string;
      total_runs: string;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE legal_ball) AS legal_balls,
         COUNT(*) FILTER (WHERE is_wicket) AS wickets,
         COALESCE(SUM(total_ball_runs), 0) AS total_runs
       FROM balls WHERE match_id = $1 AND innings = $2`,
      [matchId, input.innings]
    );
    const innLegalBalls = Number(innRes.rows[0].legal_balls);
    const innWickets = Number(innRes.rows[0].wickets);
    const innRuns = Number(innRes.rows[0].total_runs);

    const overCompleted = input.legalBall && innLegalBalls > 0 && innLegalBalls % 6 === 0;

    let inningsEnded = innWickets >= 10 || innLegalBalls >= match.oversLimit * 6;
    let matchEnded = false;

    if (input.innings === 2 && !inningsEnded) {
      const inn1Res = await client.query<{ total_runs: string }>(
        `SELECT COALESCE(SUM(total_ball_runs), 0) AS total_runs
         FROM balls WHERE match_id = $1 AND innings = 1`,
        [matchId]
      );
      const target = Number(inn1Res.rows[0].total_runs) + 1;
      if (innRuns >= target) {
        inningsEnded = true;
        matchEnded = true;
      }
    }
    if (input.innings === 2 && inningsEnded) {
      matchEnded = true;
    }

    let nextStatus: MatchStatus = match.status;
    let nextInnings = match.currentInnings;

    if (matchEnded) {
      nextStatus = 'completed';
    } else if (inningsEnded && input.innings === 1) {
      nextStatus = 'live';
      nextInnings = 2;
    }

    if (nextStatus !== match.status || nextInnings !== match.currentInnings) {
      await client.query(
        `UPDATE matches SET status = $2, current_innings = $3, updated_at = NOW() WHERE id = $1`,
        [matchId, nextStatus, nextInnings]
      );
      match.status = nextStatus;
      match.currentInnings = nextInnings;
    }

    await client.query('COMMIT');
    return { ball, match, overCompleted, inningsEnded, matchEnded };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function resetMatchCycle(matchId: string): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM balls WHERE match_id = $1`, [matchId]);
    await client.query(`DELETE FROM predictions WHERE match_id = $1`, [matchId]);
    const { rows } = await client.query<{ cycle: number }>(
      `UPDATE matches
       SET status = 'live', current_innings = 1, cycle = cycle + 1, updated_at = NOW()
       WHERE id = $1
       RETURNING cycle`,
      [matchId]
    );
    await client.query('COMMIT');
    return rows[0]?.cycle ?? 1;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
