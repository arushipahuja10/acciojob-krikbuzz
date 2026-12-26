import type { Ball } from '@krikbuzz/shared';
import { pool } from '../../config/db.js';
import { wsHub } from '../realtime/wsHub.js';
import { callGemini } from './gemini.client.js';

function fallbackCommentary(ball: Ball): string {
  if (ball.isWicket) {
    return `WICKET! ${ball.bowler} strikes — ${ball.batsman} departs (${ball.wicketType ?? 'out'})!`;
  }
  if (ball.extrasType === 'wide') {
    return `Wide down the leg side from ${ball.bowler}, ${ball.totalBallRuns} extra added.`;
  }
  if (ball.extrasType === 'no_ball') {
    return `No-ball! ${ball.bowler} oversteps and concedes ${ball.totalBallRuns} total runs.`;
  }
  if (ball.runsOffBat === 6) {
    return `MASSIVE SIX! ${ball.batsman} dispatches ${ball.bowler} straight over the boundary!`;
  }
  if (ball.runsOffBat === 4) {
    return `CRISP FOUR! ${ball.batsman} threads the gap off ${ball.bowler}.`;
  }
  if (ball.totalBallRuns === 0) {
    return `Dot ball — ${ball.bowler} keeps ${ball.batsman} quiet with a disciplined line.`;
  }
  return `${ball.batsman} works ${ball.bowler} for ${ball.totalBallRuns} run${ball.totalBallRuns > 1 ? 's' : ''}.`;
}

export async function generateBallCommentaryAsync(ball: Ball): Promise<void> {
  const ballFacts = {
    over: ball.over - 1,
    ballInOver: ball.ballInOver,
    batsman: ball.batsman,
    bowler: ball.bowler,
    runsOffBat: ball.runsOffBat,
    extras: ball.extras,
    extrasType: ball.extrasType,
    totalBallRuns: ball.totalBallRuns,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
  };

  const aiLine = await callGemini({
    systemInstruction:
      'You are an elite live cricket TV commentator. Write ONE vivid sentence (max 22 words) describing ONLY the provided delivery JSON. Never invent match totals, venue, crowd, or external stats.',
    prompt: `Ball data:\n${JSON.stringify(ballFacts)}`,
    temperature: 0.6,
    maxOutputTokens: 60,
    timeoutMs: 2500,
  });

  const commentary = aiLine ? aiLine.replace(/^["']|["']$/g, '') : fallbackCommentary(ball);

  await pool.query(
    `UPDATE balls SET commentary = $1 WHERE match_id = $2 AND seq = $3`,
    [commentary, ball.matchId, ball.seq]
  );

  wsHub.broadcastEvent(ball.matchId, {
    type: 'commentary',
    matchId: ball.matchId,
    seq: ball.seq,
    commentary,
  });
}
