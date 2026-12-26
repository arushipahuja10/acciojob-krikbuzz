import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { matchSimulator } from '../simulator/simulator.service.js';
import {
  getBallsSince,
  getMatchDetail,
  listMatchesWithScoreboard,
} from './matches.service.js';

export const matchesRouter = Router();

matchesRouter.get('/', async (_req, res, next) => {
  try {
    const matches = await listMatchesWithScoreboard();
    res.json({ matches });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id', async (req, res, next) => {
  try {
    const detail = await getMatchDetail(req.params.id);
    res.json({
      match: detail.match,
      scoreboard: detail.state.current,
      innings1: detail.state.innings1,
      innings2: detail.state.innings2,
      ballsCount: detail.ballsCount,
    });
  } catch (err) {
    next(err);
  }
});

// Required contract: GET /api/matches/:id/balls?since=<seq> -> { "balls": [...] }
matchesRouter.get('/:id/balls', async (req, res, next) => {
  try {
    const rawSince = Number(req.query.since ?? 0);
    if (!Number.isFinite(rawSince) || rawSince < 0) {
      throw new AppError(400, 'Invalid since query parameter');
    }
    const sinceSeq = Math.floor(rawSince);
    // Verify match exists
    await getMatchDetail(req.params.id);
    const balls = await getBallsSince(req.params.id, sinceSeq);
    res.json({ balls });
  } catch (err) {
    next(err);
  }
});

const simulateBodySchema = z
  .object({
    count: z.coerce.number().int().min(1).max(30).optional(),
    runsOffBat: z.number().int().min(0).max(6).optional(),
    extras: z.number().int().min(0).max(5).optional(),
    extrasType: z.enum(['none', 'wide', 'no_ball', 'bye', 'leg_bye']).optional(),
    legalBall: z.boolean().optional(),
    isWicket: z.boolean().optional(),
    wicketType: z
      .enum(['bowled', 'caught', 'lbw', 'run_out', 'stumped'])
      .nullable()
      .optional(),
  })
  .optional();

// Required contract: POST /api/matches/:id/simulate (admin only)
matchesRouter.post(
  '/:id/simulate',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const parsed = simulateBodySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'Invalid simulate payload');
      }
      const matchId = req.params.id as string;
      const count = parsed.data?.count ?? 1;
      const balls = [];
      for (let i = 0; i < count; i++) {
        const ball = await matchSimulator.simulateNextBall(matchId, parsed.data);
        balls.push(ball);
      }
      res.status(201).json({
        ball: balls[balls.length - 1],
        balls,
      });
    } catch (err) {
      next(err);
    }
  }
);
