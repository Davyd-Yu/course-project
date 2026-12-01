import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UserRole } from '../domain/types';
import { AppError } from './errors';

export interface AuthTokenPayload {
  sub: number;
  role: UserRole;
  username?: string;
  phone?: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthTokenPayload;
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '12h' });
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError(401, 'Необхідна автентифікація (відсутній Bearer токен)');
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as unknown as AuthTokenPayload;
    req.auth = decoded;
    next();
  } catch {
    throw new AppError(401, 'Недійсний або прострочений токен доступу');
  }
}

export function requireRoles(...allowed: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      throw new AppError(401, 'Необхідна автентифікація');
    }
    if (!allowed.includes(req.auth.role)) {
      throw new AppError(403, 'Недостатньо прав для виконання цієї операції');
    }
    next();
  };
}
