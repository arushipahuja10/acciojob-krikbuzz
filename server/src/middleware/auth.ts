import type { NextFunction, Request, Response } from 'express';
import type { User, UserRole } from '@krikbuzz/shared';
import { verifyBearerToken } from '../modules/auth/auth.service.js';
import { AppError } from './errorHandler.js';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppError(401, 'Missing Bearer authorization token', 'UNAUTHORIZED');
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'Empty authorization token', 'UNAUTHORIZED');
    }
    req.user = await verifyBearerToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(role: UserRole) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
      return;
    }
    if (req.user.role !== role) {
      next(new AppError(403, `Requires ${role} role`, 'FORBIDDEN'));
      return;
    }
    next();
  };
}
