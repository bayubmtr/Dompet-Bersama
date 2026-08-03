import { DatabaseService } from '../services/db.service';
import { isSyncEntity, type AppContext, type SyncEntity } from '../types';

const ADMIN_ONLY_TYPES = new Set(['groups', 'members', 'categories']);
const PRIORITY: Record<string, number> = { groups: 1, members: 2, categories: 3, budgets: 4 };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

async function validateMemberMutation(c: AppContext, entity: SyncEntity, actorRole: string): Promise<string | null> {
  if (entity.type !== 'members') return null;
  const targetUserId = entity.data.user_id;
  const targetRole = entity.data.role;
  if (typeof targetUserId !== 'string' || typeof targetRole !== 'string') return 'Invalid member payload';

  const existing = await c.env.DB.prepare('SELECT role FROM members WHERE id = ? AND group_id = ?')
    .bind(entity.data.id, entity.data.group_id).first<{ role: string }>();
  if (targetRole === 'owner' && actorRole !== 'owner') {
    return 'Only the owner can change owner membership';
  }
  if (actorRole === 'admin' && existing && targetRole !== existing.role) return 'Only the owner can change member roles';
  const removesOwner = existing?.role === 'owner' && (targetRole !== 'owner' || entity.data.is_deleted === true || entity.data.is_active === false);
  if (removesOwner) {
    const otherOwner = await c.env.DB.prepare(`
      SELECT id FROM members
      WHERE group_id = ? AND id != ? AND role = 'owner' AND is_active = 1 AND is_deleted = 0
      LIMIT 1
    `).bind(entity.data.group_id, entity.data.id).first();
    if (!otherOwner) return 'Transfer ownership before removing the last owner';
  }
  return null;
}

export class SyncController {
  static async pull(c: AppContext) {
    const groupId = c.req.header('X-Group-ID');
    if (!groupId) return c.json({ error: 'Missing Group ID' }, 400);

    const rawSince = c.req.query('since');
    const since = rawSince && !Number.isNaN(Date.parse(rawSince)) ? new Date(rawSince).toISOString() : null;
    try {
      const data = await new DatabaseService(c.env.DB).getGroupData(groupId, since);
      return c.json(data);
    } catch (error) {
      console.error(JSON.stringify({ message: 'sync pull failed', error: errorMessage(error), groupId, userId: c.get('userId') }));
      return c.json({ error: 'Gagal mengambil data sinkronisasi' }, 500);
    }
  }

  static async push(c: AppContext) {
    const groupId = c.req.header('X-Group-ID');
    if (!groupId) return c.json({ error: 'Missing Group ID' }, 400);

    const body: unknown = await c.req.json().catch(() => null);
    const rawEntities = Array.isArray(body) ? body : [body];
    if (rawEntities.length === 0 || rawEntities.length > 100) return c.json({ error: 'Sync batch must contain 1-100 items' }, 400);

    const invalidEntity = rawEntities.find(entity => !isSyncEntity(entity));
    if (invalidEntity) return c.json({ error: 'Invalid sync entity' }, 400);
    const entities = (rawEntities as SyncEntity[]).sort((a, b) => (PRIORITY[a.type] || 99) - (PRIORITY[b.type] || 99));

    const userId = c.get('userId');
    const membership = await c.env.DB.prepare(
      'SELECT role FROM members WHERE group_id = ? AND user_id = ? AND is_active = 1 AND is_deleted = 0'
    ).bind(groupId, userId).first<{ role: string }>();
    const isBootstrap = !membership && entities.some(entity => entity.type === 'groups' && entity.data.id === groupId && entity.data.created_by === userId);
    const actorRole = membership?.role || (isBootstrap ? 'owner' : 'member');

    const syncedIds: string[] = [];
    const errors: Array<{ id: string; error: string }> = [];
    const db = new DatabaseService(c.env.DB);

    for (const entity of entities) {
      const entityGroupId = entity.type === 'groups' ? entity.data.id : entity.data.group_id;
      if (entityGroupId !== groupId) {
        errors.push({ id: entity.id, error: 'Entity group does not match authenticated group' });
        continue;
      }
      if (ADMIN_ONLY_TYPES.has(entity.type) && actorRole !== 'owner' && actorRole !== 'admin') {
        errors.push({ id: entity.id, error: 'Admin role required' });
        continue;
      }
      if (entity.type === 'groups' && entity.data.created_by !== userId && isBootstrap) {
        errors.push({ id: entity.id, error: 'Invalid group owner' });
        continue;
      }

      const memberError = await validateMemberMutation(c, entity, actorRole);
      if (memberError) {
        errors.push({ id: entity.id, error: memberError });
        continue;
      }

      try {
        const data = { ...entity.data };
        if (entity.type === 'transactions') {
          const existing = await c.env.DB.prepare('SELECT user_id FROM transactions WHERE id = ? AND group_id = ?')
            .bind(entity.data.id, groupId).first<{ user_id: string }>();
          data.user_id = existing?.user_id || userId;
        }
        const statement = db.getUpsertStatement(entity.type, data);
        if (!statement) {
          errors.push({ id: entity.id, error: 'Unsupported entity type' });
          continue;
        }
        await statement.run();
        syncedIds.push(entity.id);
      } catch (error) {
        const message = errorMessage(error);
        errors.push({ id: entity.id, error: message });
        console.error(JSON.stringify({ message: 'sync item failed', error: message, entityId: entity.id, type: entity.type, groupId, userId }));
      }
    }

    return c.json({
      success: errors.length === 0,
      syncedIds,
      errors: errors.length > 0 ? errors : undefined,
      timestamp: new Date().toISOString(),
    }, errors.length > 0 ? 207 : 200);
  }
}
