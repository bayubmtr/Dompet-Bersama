import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { authMiddleware } from './middleware/auth';
import syncRouter from './routes/sync';
import groupRouter from './routes/group';
import authRouter from './routes/auth';
import type { AppBindings } from './types';

const app = new Hono<AppBindings>();

// 1. Global Middleware (CORS)
app.use('*', logger());
app.use('*', cors({
  origin: (origin) => {
    const allowed = [
      'http://localhost:5173',
      'http://localhost:4173',
      'http://localhost',
      'https://localhost',
      'capacitor://localhost',
      'https://dompet.bayubmtr.my.id',
      'https://dompet-bersama.pages.dev'
    ];
    if (origin && allowed.includes(origin)) return origin;
    return allowed[5];
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Group-ID'],
  maxAge: 600,
}));

// 2. Auth Middleware
app.use('/api/*', authMiddleware);

// 3. Mount Routes
app.route('/api/sync', syncRouter);
app.route('/api/groups', groupRouter);
app.route('/api/auth', authRouter);

// Base Route
app.get('/', (c) => c.text('Dompet Bersama API v1.0'));

// Health Check
app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }));

export default app;
