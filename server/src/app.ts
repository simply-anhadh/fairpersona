import express, { NextFunction, Request, Response } from 'express';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { ApiError, startTest, submitTest } from './grading';
import { RateLimiter } from './rateLimit';

export interface AppOptions {
  db: Firestore;
  auth: Auth;
  /** Web origins allowed to call the API, such as https://fairpersona.web.app. */
  allowedOrigins: string[];
  /** Tests one account may start per hour. */
  startsPerHour?: number;
}

type AuthedRequest = Request & { uid?: string };

/** The grading API: two routes, both behind Firebase sign-in. */
export function createApp({ db, auth, allowedOrigins, startsPerHour = 30 }: AppOptions) {
  const app = express();
  const startLimit = new RateLimiter(startsPerHour, 60 * 60 * 1000);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '200kb' }));

  // CORS for the web app's own origins only.
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(origin && allowedOrigins.includes(origin) ? 204 : 403);
      return;
    }
    next();
  });

  // Free hosts put idle servers to sleep. The web app calls this to wake it early.
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  const requireUser = async (req: AuthedRequest, _res: Response, next: NextFunction) => {
    try {
      const header = req.headers.authorization ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : '';
      if (!token) throw new ApiError(401, 'unauthenticated', 'Sign in to take a test.');
      try {
        req.uid = (await auth.verifyIdToken(token)).uid;
      } catch {
        throw new ApiError(401, 'unauthenticated', 'Your sign-in has expired. Sign in again.');
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  app.post('/api/tests/start', requireUser, async (req: AuthedRequest, res, next) => {
    try {
      if (!startLimit.take(req.uid!)) {
        throw new ApiError(429, 'resource-exhausted', 'You have started a lot of tests. Try again in an hour.');
      }
      res.json(await startTest(db, req.uid!, req.body?.skillId));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/tests/submit', requireUser, async (req: AuthedRequest, res, next) => {
    try {
      res.json(await submitTest(db, req.uid!, req.body?.attemptId, req.body?.answers));
    } catch (err) {
      next(err);
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'not-found', message: 'No such route.' } });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message } });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: { code: 'invalid-argument', message: 'The request was not valid JSON.' } });
      return;
    }
    console.error(err);
    res.status(500).json({ error: { code: 'internal', message: 'Something went wrong on the server.' } });
  });

  return app;
}
