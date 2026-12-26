import type {
  LeaderboardEntry,
  Prediction,
  PredictionBucket,
} from '@krikbuzz/shared';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { getMatchDetail } from '../matches/matches.service.js';
import { wsHub } from '../realtime/wsHub.js';
import { getBucketForRuns, scorePrediction } from './predictions.logic.js';

interface DbPredictionRow {
  id: string;
  match_id: string;
  user_id: string;
  innings: number;
  over_num: number;
  bucket: PredictionBucket;
  points_awarded: number | null;
  status: 'pending' | 'scored';
  created_at: Date;
}

function mapPrediction(row: DbPredictionRow): Prediction {
  return {
    id: row.id,
    matchId: row.match_id,
    userId: row.user_id,
    innings: row.innings,
    over: row.over_num,
    bucket: row.bucket,
    pointsAwarded: row.points_awarded,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

export async function submitPrediction(input: {
  matchId: string;
  userId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
}): Promise<Prediction> {
  const { match } = await getMatchDetail(input.matchId);

  if (match.status === 'completed') {
    throw new AppError(409, 'Match is already completed', 'MATCH_COMPLETED');
  }
  if (input.over < 1 || input.over > match.oversLimit) {
    throw new AppError(
      400,
      `Over must be between 1 and ${match.oversLimit}`,
      'INVALID_OVER'
    );
  }
  if (input.innings < match.currentInnings) {
    throw new AppError(409, 'Innings has already finished', 'INNINGS_LOCKED');
  }

  // Lock prediction as soon as the first ball of that over has been bowled
  const startedRes = await pool.query(
    `SELECT 1 FROM balls
     WHERE match_id = $1 AND innings = $2 AND over_num = $3
     LIMIT 1`,
    [input.matchId, input.innings, input.over]
  );
  if (startedRes.rowCount && startedRes.rowCount > 0) {
    throw new AppError(
      409,
      `Over ${input.over} has already started; predictions are locked`,
      'OVER_LOCKED'
    );
  }

  try {
    const { rows } = await pool.query<DbPredictionRow>(
      `INSERT INTO predictions (match_id, user_id, innings, over_num, bucket)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, match_id, user_id, innings, over_num, bucket, points_awarded, status, created_at`,
      [input.matchId, input.userId, input.innings, input.over, input.bucket]
    );
    return mapPrediction(rows[0]);
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === '23505') {
      throw new AppError(
        409,
        `You already submitted a prediction for Innings ${input.innings}, Over ${input.over}`,
        'DUPLICATE_PREDICTION'
      );
    }
    throw err;
  }
}

export async function getUserPredictions(
  matchId: string,
  userId: string
): Promise<Prediction[]> {
  const { rows } = await pool.query<DbPredictionRow>(
    `SELECT id, match_id, user_id, innings, over_num, bucket, points_awarded, status, created_at
     FROM predictions
     WHERE match_id = $1 AND user_id = $2
     ORDER BY innings DESC, over_num DESC`,
    [matchId, userId]
  );
  return rows.map(mapPrediction);
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  await getMatchDetail(matchId);

  const { rows } = await pool.query<{
    user_id: string;
    name: string;
    points: string;
    predictions_count: string;
    exact_hits: string;
  }>(
    `SELECT
       u.id AS user_id,
       u.name AS name,
       COALESCE(SUM(p.points_awarded), 0) AS points,
       COUNT(p.id) AS predictions_count,
       COUNT(p.id) FILTER (WHERE p.points_awarded = 10) AS exact_hits
     FROM predictions p
     JOIN users u ON u.id = p.user_id
     WHERE p.match_id = $1
     GROUP BY u.id, u.name
     ORDER BY points DESC, exact_hits DESC, predictions_count DESC, u.name ASC
     LIMIT 50`,
    [matchId]
  );

  return rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row.user_id,
    name: row.name,
    points: Number(row.points),
    predictionsCount: Number(row.predictions_count),
    exactHits: Number(row.exact_hits),
  }));
}

export async function scoreCompletedOver(
  matchId: string,
  innings: number,
  over: number
): Promise<void> {
  const client = await pool.connect();
  let actualRuns = 0;
  let updatedCount = 0;

  try {
    await client.query('BEGIN');

    const runsRes = await client.query<{ total_runs: string }>(
      `SELECT COALESCE(SUM(total_ball_runs), 0) AS total_runs
       FROM balls
       WHERE match_id = $1 AND innings = $2 AND over_num = $3`,
      [matchId, innings, over]
    );
    actualRuns = Number(runsRes.rows[0].total_runs);

    const pendingRes = await client.query<DbPredictionRow>(
      `SELECT id, match_id, user_id, innings, over_num, bucket, points_awarded, status, created_at
       FROM predictions
       WHERE match_id = $1 AND innings = $2 AND over_num = $3 AND status = 'pending'
       FOR UPDATE`,
      [matchId, innings, over]
    );

    for (const pred of pendingRes.rows) {
      const { points } = scorePrediction(pred.bucket, actualRuns);
      await client.query(
        `UPDATE predictions
         SET points_awarded = $2, status = 'scored'
         WHERE id = $1`,
        [pred.id, points]
      );
      updatedCount += 1;
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (updatedCount > 0) {
    const actualBucket = getBucketForRuns(actualRuns);
    wsHub.broadcastEvent(matchId, {
      type: 'prediction_scored',
      matchId,
      innings,
      over,
      actualRuns,
      actualBucket,
    });
    const leaderboard = await getLeaderboard(matchId);
    wsHub.broadcastEvent(matchId, {
      type: 'leaderboard_update',
      matchId,
      leaderboard,
    });
  }
}
