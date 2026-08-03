import type { Next } from 'hono';
import { verify } from 'hono/jwt';
import type { AppContext } from '../types';

const PUBLIC_API_ROUTES = new Set(['/api/auth/login', '/api/auth/register', '/api/auth/google']);

export const authMiddleware = async (c: AppContext, next: Next) => {
  const isPublicPreview = c.req.method === 'GET' && c.req.path.startsWith('/api/groups/preview/');
  if (c.req.method === 'OPTIONS' || PUBLIC_API_ROUTES.has(c.req.path) || isPublicPreview) {
    await next();
    return;
  }

  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Authorization header is required' }, 401);
  }

  try {
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) return c.json({ error: 'Token not found' }, 401);

    const payload = await verify(token, c.env.JWT_SECRET, 'HS256');
    const userId = payload.userId;
    if (typeof userId !== 'string' || !userId) return c.json({ error: 'Invalid token payload' }, 401);
    c.set('userId', userId);

    const groupId = c.req.header('X-Group-ID');
    if (groupId) {
      const member = await c.env.DB.prepare(
        'SELECT role FROM members WHERE group_id = ? AND user_id = ? AND is_active = 1 AND is_deleted = 0'
      ).bind(groupId, userId).first();

      if (!member) {
        // Satu-satunya pengecualian adalah bootstrap grup milik user pada push pertama.
        if (c.req.path === '/api/sync' && c.req.method === 'POST') {
          const rawBody: unknown = await c.req.raw.clone().json().catch(() => null);
          const entities = Array.isArray(rawBody) ? rawBody : [rawBody];
          const ownsGroup = entities.some((entity) => {
            if (!entity || typeof entity !== 'object') return false;
            const item = entity as Record<string, unknown>;
            const data = item.data as Record<string, unknown> | undefined;
            return item.type === 'groups' && data?.id === groupId && data.created_by === userId;
          });
          const createsOwnerMembership = entities.some((entity) => {
            if (!entity || typeof entity !== 'object') return false;
            const item = entity as Record<string, unknown>;
            const data = item.data as Record<string, unknown> | undefined;
            return item.type === 'members' && data?.group_id === groupId && data.user_id === userId && data.role === 'owner';
          });
          if (ownsGroup && createsOwnerMembership) {
            await next();
            return;
          }
        }
        return c.json({ error: 'You are not a member of this group' }, 403);
      }
    }

    await next();
  } catch (error) {
    console.error(JSON.stringify({
      message: 'JWT verification failed',
      error: error instanceof Error ? error.message : String(error),
      path: c.req.path,
    }));
    return c.json({ error: 'Invalid or expired token' }, 401);
  }
};
