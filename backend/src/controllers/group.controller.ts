import type { AppContext } from '../types';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

export class GroupController {
  static async create(c: AppContext) {
    const body: unknown = await c.req.json().catch(() => null);
    if (!body || typeof body !== 'object') return c.json({ error: 'Invalid request body' }, 400);
    const input = body as Record<string, unknown>;
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name) return c.json({ error: 'Nama grup wajib diisi' }, 400);

    const userId = c.get('userId');
    const groupId = crypto.randomUUID();
    const memberId = crypto.randomUUID();
    const inviteCode = crypto.randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase();
    const now = new Date().toISOString();

    try {
      await c.env.DB.batch([
        c.env.DB.prepare(`
          INSERT INTO groups (id, name, description, currency, invite_code, storage_mode, created_by, uploaded_at, updated_at, created_at)
          VALUES (?, ?, ?, 'IDR', ?, 'online', ?, ?, ?, ?)
        `).bind(groupId, name, typeof input.description === 'string' ? input.description : '', inviteCode, userId, now, now, now),
        c.env.DB.prepare(`
          INSERT INTO members (id, group_id, user_id, role, nickname, is_active, is_deleted, joined_at, uploaded_at, updated_at)
          VALUES (?, ?, ?, 'owner', ?, 1, 0, ?, ?, ?)
        `).bind(memberId, groupId, userId, typeof input.nickname === 'string' ? input.nickname : null, now, now, now),
      ]);
      const group = await c.env.DB.prepare('SELECT * FROM groups WHERE id = ?').bind(groupId).first();
      return c.json({ success: true, group }, 201);
    } catch (error) {
      console.error(JSON.stringify({ message: 'create group failed', error: errorMessage(error), userId }));
      return c.json({ error: 'Gagal membuat grup' }, 500);
    }
  }

  static async listMyGroups(c: AppContext) {
    const userId = c.get('userId');
    try {
      const { results } = await c.env.DB.prepare(`
        SELECT g.*
        FROM groups g
        JOIN members m ON g.id = m.group_id
        WHERE m.user_id = ? AND m.is_active = 1 AND m.is_deleted = 0
        ORDER BY g.created_at ASC
      `).bind(userId).all();
      return c.json(results);
    } catch (error) {
      console.error(JSON.stringify({ message: 'list groups failed', error: errorMessage(error), userId }));
      return c.json({ error: 'Gagal mengambil daftar grup' }, 500);
    }
  }

  static async preview(c: AppContext) {
    const code = c.req.param('code')?.trim().toUpperCase();
    if (!code) return c.json({ error: 'Kode tidak boleh kosong' }, 400);

    try {
      const group = await c.env.DB.prepare(
        'SELECT id, name, description, invite_code FROM groups WHERE invite_code = ?'
      ).bind(code).first<Record<string, unknown>>();
      if (!group) return c.json({ error: 'Grup tidak ditemukan' }, 404);

      const memberRow = await c.env.DB.prepare(
        'SELECT COUNT(*) as count FROM members WHERE group_id = ? AND is_active = 1 AND is_deleted = 0'
      ).bind(group.id).first<{ count: number }>();

      return c.json({ ...group, member_count: memberRow?.count || 0 });
    } catch (error) {
      console.error(JSON.stringify({ message: 'preview group failed', error: errorMessage(error), code }));
      return c.json({ error: 'Gagal mengambil info grup' }, 500);
    }
  }

  static async join(c: AppContext) {
    const body: unknown = await c.req.json().catch(() => null);
    const inviteCode = body && typeof body === 'object' && typeof (body as Record<string, unknown>).invite_code === 'string'
      ? ((body as Record<string, unknown>).invite_code as string).trim().toUpperCase()
      : '';
    if (!inviteCode) return c.json({ error: 'Kode undangan wajib diisi' }, 400);

    const userId = c.get('userId');
    try {
      const group = await c.env.DB.prepare('SELECT * FROM groups WHERE invite_code = ?').bind(inviteCode).first<Record<string, unknown>>();
      if (!group) return c.json({ error: 'Kode undangan tidak valid' }, 404);

      const now = new Date().toISOString();
      await c.env.DB.prepare(`
        INSERT INTO members (id, group_id, user_id, role, is_active, is_deleted, joined_at, uploaded_at, updated_at)
        VALUES (?, ?, ?, 'member', 1, 0, ?, ?, ?)
        ON CONFLICT(group_id, user_id) DO UPDATE SET
          is_active = 1,
          is_deleted = 0,
          uploaded_at = excluded.uploaded_at,
          updated_at = excluded.updated_at
      `).bind(crypto.randomUUID(), group.id, userId, now, now, now).run();

      return c.json({ success: true, group });
    } catch (error) {
      console.error(JSON.stringify({ message: 'join group failed', error: errorMessage(error), userId }));
      return c.json({ error: 'Gagal bergabung ke grup' }, 500);
    }
  }
}
