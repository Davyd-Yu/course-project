import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import { env } from './config/env';
import authRoutes from './controllers/authRoutes';
import libraryRoutes from './controllers/libraryRoutes';
import { errorHandler } from './middleware/errors';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(morgan('dev'));

  app.use('/api/auth', authRoutes);
  app.use('/api', libraryRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Маршрут API не знайдено' });
  });

  app.use(errorHandler);

  return app;
}
