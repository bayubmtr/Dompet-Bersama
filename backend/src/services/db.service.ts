export class DatabaseService {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  private clean(val: unknown) {
    return val === undefined ? null : val;
  }

  getUpsertStatement(type: string, data: Record<string, unknown>): D1PreparedStatement | null {
    const isDeleted = data.is_deleted ? 1 : 0;
    const now = new Date().toISOString();
    
    const cleanType = type.trim().toLowerCase();
    if (cleanType === 'groups') {
      return this.db.prepare(`
        INSERT INTO groups (id, name, description, currency, invite_code, storage_mode, created_by, created_at, updated_at, uploaded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET 
          name=excluded.name, 
          description=excluded.description, 
          currency=excluded.currency,
          storage_mode=excluded.storage_mode,
          updated_at=excluded.updated_at,
          uploaded_at=excluded.uploaded_at
        WHERE excluded.updated_at > updated_at OR updated_at IS NULL
      `).bind(this.clean(data.id), this.clean(data.name), this.clean(data.description), this.clean(data.currency), this.clean(data.invite_code), this.clean(data.storage_mode || 'online'), this.clean(data.created_by), this.clean(data.created_at), this.clean(data.updated_at || data.created_at || now), now);
    }

    if (cleanType === 'members') {
      return this.db.prepare(`
        INSERT INTO members (id, group_id, user_id, role, nickname, is_active, is_deleted, joined_at, uploaded_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET 
          role=excluded.role, 
          nickname=excluded.nickname, 
          is_active=excluded.is_active,
          is_deleted=excluded.is_deleted,
          uploaded_at=excluded.uploaded_at,
          updated_at=excluded.updated_at
        WHERE excluded.updated_at > updated_at OR updated_at IS NULL
      `).bind(this.clean(data.id), this.clean(data.group_id), this.clean(data.user_id), this.clean(data.role), this.clean(data.nickname), data.is_active ? 1 : 0, isDeleted, this.clean(data.joined_at), now, this.clean(data.updated_at || now));
    }

    if (cleanType === 'categories') {
      return this.db.prepare(`
        INSERT INTO categories (id, group_id, name, icon, color, type, is_system, is_active, is_deleted, created_at, updated_at, uploaded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET 
          name=excluded.name, 
          icon=excluded.icon, 
          color=excluded.color, 
          type=excluded.type,
          is_active=excluded.is_active,
          is_deleted=excluded.is_deleted,
          updated_at=excluded.updated_at,
          uploaded_at=excluded.uploaded_at
        WHERE excluded.updated_at > updated_at OR updated_at IS NULL
      `).bind(this.clean(data.id), this.clean(data.group_id), this.clean(data.name), this.clean(data.icon), this.clean(data.color), this.clean(data.type), data.is_system ? 1 : 0, data.is_active === false ? 0 : 1, isDeleted, this.clean(data.created_at || now), this.clean(data.updated_at || data.created_at || now), now);
    }

    if (cleanType === 'transactions') {
      return this.db.prepare(`
        INSERT INTO transactions (id, group_id, user_id, category_id, amount, type, description, date, is_deleted, created_at, updated_at, uploaded_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET 
          user_id=excluded.user_id,
          category_id=excluded.category_id,
          amount=excluded.amount, 
          type=excluded.type,
          description=excluded.description, 
          date=excluded.date, 
          is_deleted=excluded.is_deleted,
          updated_at=excluded.updated_at,
          uploaded_at=excluded.uploaded_at
        WHERE excluded.updated_at > updated_at OR updated_at IS NULL
      `).bind(this.clean(data.id), this.clean(data.group_id), this.clean(data.user_id), this.clean(data.category_id), this.clean(data.amount), this.clean(data.type), this.clean(data.description), this.clean(data.date), isDeleted, this.clean(data.created_at), this.clean(data.updated_at), now);
    }

    if (cleanType === 'budgets') {
      return this.db.prepare(`
        INSERT INTO budgets (id, group_id, category_id, amount, month, is_deleted, created_at, updated_at, uploaded_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET 
          category_id=excluded.category_id,
          amount=excluded.amount, 
          month=excluded.month,
          is_deleted=excluded.is_deleted,
          updated_at=excluded.updated_at,
          uploaded_at=excluded.uploaded_at
        WHERE excluded.updated_at > updated_at OR updated_at IS NULL
      `).bind(this.clean(data.id), this.clean(data.group_id), this.clean(data.category_id), this.clean(data.amount), this.clean(data.month), isDeleted, this.clean(data.created_at), this.clean(data.updated_at), now);
    }

    if (cleanType === 'savings_goals') {
      return this.db.prepare(`
        INSERT INTO savings_goals (id, group_id, name, description, icon, color, target_amount, current_amount, deadline, is_completed, is_deleted, created_at, updated_at, uploaded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET 
          name=excluded.name, 
          description=excluded.description,
          icon=excluded.icon,
          color=excluded.color,
          target_amount=excluded.target_amount, 
          current_amount=excluded.current_amount, 
          deadline=excluded.deadline, 
          is_completed=excluded.is_completed, 
          is_deleted=excluded.is_deleted,
          updated_at=excluded.updated_at,
          uploaded_at=excluded.uploaded_at
        WHERE excluded.updated_at > updated_at OR updated_at IS NULL
      `).bind(this.clean(data.id), this.clean(data.group_id), this.clean(data.name), this.clean(data.description), this.clean(data.icon), this.clean(data.color), this.clean(data.target_amount), this.clean(data.current_amount), this.clean(data.deadline), data.is_completed ? 1 : 0, isDeleted, this.clean(data.created_at), this.clean(data.updated_at), now);
    }

    if (cleanType === 'debts') {
      const personName = data.person_name || data.lender_id || 'Pihak Luar';
      const debtType = data.type || (data.lender_id ? 'owe' : 'owed');
      return this.db.prepare(`
        INSERT INTO debts (id, group_id, person_name, amount, remaining_amount, type, description, status, due_date, is_deleted, created_at, updated_at, uploaded_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET 
          person_name=excluded.person_name, 
          amount=excluded.amount, 
          remaining_amount=excluded.remaining_amount, 
          type=excluded.type,
          status=excluded.status, 
          due_date=excluded.due_date, 
          description=excluded.description,
          is_deleted=excluded.is_deleted,
          updated_at=excluded.updated_at,
          uploaded_at=excluded.uploaded_at
        WHERE excluded.updated_at > updated_at OR updated_at IS NULL
      `).bind(this.clean(data.id), this.clean(data.group_id), this.clean(personName), this.clean(data.amount), this.clean(data.remaining_amount), this.clean(debtType), this.clean(data.description), this.clean(data.status), this.clean(data.due_date || data.deadline), isDeleted, this.clean(data.created_at), this.clean(data.updated_at || data.created_at), now);
    }


    return null;
  }

  async getGroupData(groupId: string, since?: string | null) {
    const syncBoundary = new Date().toISOString();
    const sinceFilter = since ? 'AND (uploaded_at > ? OR uploaded_at IS NULL)' : '';
    const bind = (statement: D1PreparedStatement) => since ? statement.bind(groupId, since) : statement.bind(groupId);
    const baseFilter = `WHERE group_id = ?`;

    const [group, transactions, categories, budgets, goals, debts, members] = await Promise.all([
      this.db.prepare('SELECT * FROM groups WHERE id = ?').bind(groupId).first(),
      bind(this.db.prepare(`SELECT * FROM transactions ${baseFilter} ${sinceFilter} ORDER BY date DESC`)).all(),
      bind(this.db.prepare(`SELECT * FROM categories ${baseFilter} ${sinceFilter}`)).all(),
      bind(this.db.prepare(`SELECT * FROM budgets ${baseFilter} ${sinceFilter}`)).all(),
      bind(this.db.prepare(`SELECT * FROM savings_goals ${baseFilter} ${sinceFilter}`)).all(),
      bind(this.db.prepare(`SELECT * FROM debts ${baseFilter} ${sinceFilter}`)).all(),
      bind(this.db.prepare(`SELECT * FROM members ${baseFilter} ${sinceFilter}`)).all(),
    ]);

    // Ambil SEMUA user_id yang ada di grup ini (tidak pakai filter 'since' agar profil selalu lengkap)
    const allMembersInGroup = await this.db.prepare(`SELECT user_id FROM members WHERE group_id = ? AND is_deleted = 0`).bind(groupId).all<{ user_id: string }>();
    const userIds = allMembersInGroup.results.map(member => member.user_id);
    
    let users: Record<string, unknown>[] = [];
    if (userIds.length > 0) {
      const placeholders = userIds.map(() => '?').join(',');
      const usersRes = await this.db.prepare(`SELECT id, name, email FROM users WHERE id IN (${placeholders})`).bind(...userIds).all();
      users = usersRes.results;
    }

    return {
      groups: group ? [group] : [],
      transactions: transactions.results,
      categories: categories.results,
      budgets: budgets.results,
      savings_goals: goals.results,
      debts: debts.results,
      members: members.results,
      users: users,
      serverTimestamp: syncBoundary,
      isDelta: !!since,
    };
  }
}
