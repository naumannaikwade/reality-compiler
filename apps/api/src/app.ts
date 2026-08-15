import express from 'express';
import cors from 'cors';
import { env } from './config';
import { buildRouter } from './routes';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', buildRouter());

  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Not found' });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = 'status' in err ? (err as { status?: number }).status ?? 500 : 500;
    res.status(status).json({ success: false, message: err.message || 'Internal server error' });
  });

  return app;
}
