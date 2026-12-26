import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { createChatRateLimiter } from '../../middleware/rateLimit.js';
import { getRecentChatMessages, postChatMessage } from './chat.service.js';

export const chatRouter = Router({ mergeParams: true });

const chatRateLimiter = createChatRateLimiter({
  maxRequests: 5,
  windowMs: 10_000,
});

const chatBodySchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(300, 'Max 300 characters'),
});

chatRouter.get('/chat', async (req, res, next) => {
  try {
    const { id: matchId } = req.params as { id: string };
    const messages = await getRecentChatMessages(matchId);
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

// Required contract: POST /api/matches/:id/chat {text}
chatRouter.post('/chat', requireAuth, chatRateLimiter, async (req, res, next) => {
  try {
    const parsed = chatBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid chat payload');
    }

    const { id: matchId } = req.params as { id: string };
    const message = await postChatMessage({
      matchId,
      userId: req.user!.id,
      userName: req.user!.name,
      text: parsed.data.text,
    });
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});
