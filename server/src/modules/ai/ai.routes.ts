import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../middleware/errorHandler.js';
import { askMatchQuestion } from './ask.service.js';
import { getInningsSummaries } from './summary.service.js';

export const aiRouter = Router({ mergeParams: true });

const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Please enter a question')
    .max(300, 'Question must be under 300 characters'),
});

// Required contract: POST /api/matches/:id/ask {question} -> { "answer": "..." }
aiRouter.post('/ask', async (req, res, next) => {
  try {
    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid question');
    }
    const { id: matchId } = req.params as { id: string };
    const result = await askMatchQuestion(matchId, parsed.data.question);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/summaries', async (req, res, next) => {
  try {
    const { id: matchId } = req.params as { id: string };
    const summaries = await getInningsSummaries(matchId);
    res.json({ summaries });
  } catch (err) {
    next(err);
  }
});
