import type { Context } from 'hono';

export type WorkerEnv = Cloudflare.Env & {
  JWT_SECRET: string;
  GOOGLE_WEB_CLIENT_ID: string;
};

export interface AppVariables {
  userId: string;
}

export type AppBindings = { Bindings: WorkerEnv; Variables: AppVariables };
export type AppContext = Context<AppBindings>;

export const SYNC_ENTITY_TYPES = [
  'groups',
  'members',
  'categories',
  'transactions',
  'budgets',
  'savings_goals',
  'debts',
] as const;

export type SyncEntityType = typeof SYNC_ENTITY_TYPES[number];

export interface SyncEntity {
  id: string;
  type: SyncEntityType;
  data: Record<string, unknown> & { id: string; group_id?: string };
}

export function isSyncEntity(value: unknown): value is SyncEntity {
  if (!value || typeof value !== 'object') return false;
  const entity = value as Record<string, unknown>;
  if (typeof entity.id !== 'string' || !SYNC_ENTITY_TYPES.includes(entity.type as SyncEntityType)) return false;
  if (!entity.data || typeof entity.data !== 'object' || Array.isArray(entity.data)) return false;
  return typeof (entity.data as Record<string, unknown>).id === 'string';
}
