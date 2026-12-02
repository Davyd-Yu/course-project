import { randomBytes } from 'crypto';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function resolveJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.VITEST || process.env.NODE_ENV === 'test') {
    return randomBytes(32).toString('hex');
  }
  throw new Error(
    'JWT_SECRET environment variable is required (minimum 16 characters). Set it in backend/.env.'
  );
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: resolveJwtSecret(),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  overdueCheckIntervalMin: Number(process.env.OVERDUE_CHECK_INTERVAL_MIN ?? 60),
};
