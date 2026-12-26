import type { ChatMessage } from '@krikbuzz/shared';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { moderateChatMessage } from '../ai/moderation.service.js';
import { getMatchDetail } from '../matches/matches.service.js';
import { wsHub } from '../realtime/wsHub.js';

interface DbChatRow {
  id: string;
  match_id: string;
  user_id: string;
  user_name: string;
  text: string;
  created_at: Date;
}

function mapChatRow(row: DbChatRow): ChatMessage {
  return {
    id: row.id,
    matchId: row.match_id,
    userId: row.user_id,
    userName: row.user_name,
    text: row.text,
    createdAt: row.created_at.toISOString(),
  };
}

export async function getRecentChatMessages(
  matchId: string,
  limit = 50
): Promise<ChatMessage[]> {
  await getMatchDetail(matchId);
  const { rows } = await pool.query<DbChatRow>(
    `SELECT id, match_id, user_id, user_name, text, created_at
     FROM chat_messages
     WHERE match_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [matchId, limit]
  );
  return rows.reverse().map(mapChatRow);
}

export async function postChatMessage(input: {
  matchId: string;
  userId: string;
  userName: string;
  text: string;
}): Promise<ChatMessage> {
  await getMatchDetail(input.matchId);
  const cleaned = input.text.trim();

  const moderation = await moderateChatMessage(cleaned);
  if (!moderation.allowed) {
    throw new AppError(
      422,
      moderation.reason ?? 'Message blocked by moderation',
      'MODERATION_BLOCKED'
    );
  }

  const { rows } = await pool.query<DbChatRow>(
    `INSERT INTO chat_messages (match_id, user_id, user_name, text)
     VALUES ($1, $2, $3, $4)
     RETURNING id, match_id, user_id, user_name, text, created_at`,
    [input.matchId, input.userId, input.userName, cleaned]
  );

  const message = mapChatRow(rows[0]);
  wsHub.broadcastEvent(input.matchId, { type: 'chat', message });
  return message;
}
