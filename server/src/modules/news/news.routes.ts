import { Router } from 'express';
import { getCricketNews } from './news.service.js';

export const newsRouter = Router();

newsRouter.get('/', async (_req, res, next) => {
  try {
    const items = await getCricketNews();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});
