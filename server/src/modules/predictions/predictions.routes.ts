import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  getLeaderboard,
  getUserPredictions,
  submitPrediction,
} from './predictions.service.js';

export const predictionsRouter = Router({ mergeParams: true });

const predictionSchema = z.object({
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

// Required contract: POST /api/matches/:id/predictions {innings, over, bucket}
predictionsRouter.post('/predictions', requireAuth, async (req, res, next) => {
  try {
    const parsed = predictionSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message ?? 'Invalid prediction payload'
      );
    }

    const { id: matchId } = req.params as { id: string };
    const prediction = await submitPrediction({
      matchId,
      userId: req.user!.id,
      innings: parsed.data.innings,
      over: parsed.data.over,
      bucket: parsed.data.bucket,
    });
    res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/predictions/me', requireAuth, async (req, res, next) => {
  try {
    const { id: matchId } = req.params as { id: string };
    const predictions = await getUserPredictions(matchId, req.user!.id);
    res.json({ predictions });
  } catch (err) {
    next(err);
  }
});

// Required contract: GET /api/matches/:id/leaderboard
predictionsRouter.get('/leaderboard', async (req, res, next) => {
  try {
    const { id: matchId } = req.params as { id: string };
    const leaderboard = await getLeaderboard(matchId);
    res.json({ leaderboard });
  } catch (err) {
    next(err);
  }
});
