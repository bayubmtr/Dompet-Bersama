-- Schema for Dompet Bersama (Cloudflare D1)
-- Gunakan IF NOT EXISTS agar tidak menghapus data yang sudah ada saat update schema
CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  currency TEXT DEFAULT 'IDR',
  invite_code TEXT UNIQUE,
  storage_mode TEXT DEFAULT 'online',
  created_by TEXT,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  password_hash TEXT,
  avatar_url TEXT,
  google_sub TEXT,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Members table
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  group_id TEXT REFERENCES groups(id),
  user_id TEXT REFERENCES users(id),
  role TEXT DEFAULT 'member',
  nickname TEXT,
  is_active INTEGER DEFAULT 1,
  is_deleted INTEGER DEFAULT 0,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  joined_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Categories table
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  group_id TEXT REFERENCES groups(id),
  name TEXT NOT NULL,
  icon TEXT,
  color TEXT,
  type TEXT,
  is_system INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  is_deleted INTEGER DEFAULT 0,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Seed System Categories
INSERT OR IGNORE INTO categories (id, name, icon, color, type, is_system) VALUES 
('sys_1', 'Konsumsi', '🍽️', '#ef4444', 'expense', 1),
('sys_2', 'Transportasi', '🚗', '#3b82f6', 'expense', 1),
('sys_3', 'Belanja', '🛍️', '#f59e0b', 'expense', 1),
('sys_4', 'Tagihan/Listrik', '⚡', '#8b5cf6', 'expense', 1),
('sys_5', 'Hiburan', '🎮', '#ec4899', 'expense', 1),
('sys_6', 'Kesehatan', '🏥', '#10b981', 'expense', 1),
('sys_7', 'Pendidikan', '📚', '#6366f1', 'expense', 1),
('sys_8', 'Gaji', '💰', '#10b981', 'income', 1),
('sys_9', 'Bonus', '🎁', '#06b6d4', 'income', 1),
('sys_10', 'Investasi', '📈', '#f59e0b', 'income', 1);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  group_id TEXT REFERENCES groups(id),
  user_id TEXT REFERENCES users(id),
  category_id TEXT REFERENCES categories(id),
  amount REAL NOT NULL,
  type TEXT,
  description TEXT,
  date TEXT,
  is_deleted INTEGER DEFAULT 0,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Budgets table
CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  group_id TEXT REFERENCES groups(id),
  category_id TEXT REFERENCES categories(id),
  amount REAL NOT NULL,
  month TEXT NOT NULL,
  is_deleted INTEGER DEFAULT 0,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Savings Goals
CREATE TABLE IF NOT EXISTS savings_goals (
  id TEXT PRIMARY KEY,
  group_id TEXT REFERENCES groups(id),
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT,
  target_amount REAL,
  current_amount REAL DEFAULT 0,
  deadline TEXT,
  is_completed INTEGER DEFAULT 0,
  is_deleted INTEGER DEFAULT 0,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Debts
CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY,
  group_id TEXT REFERENCES groups(id),
  person_name TEXT,
  description TEXT,
  amount REAL,
  remaining_amount REAL,
  due_date TEXT,
  status TEXT DEFAULT 'active',
  type TEXT,
  is_deleted INTEGER DEFAULT 0,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);


-- Indexes for Sync
CREATE INDEX IF NOT EXISTS idx_groups_uploaded ON groups(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_users_uploaded ON users(uploaded_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_members_uploaded ON members(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_categories_uploaded ON categories(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_transactions_uploaded ON transactions(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_budgets_uploaded ON budgets(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_savings_goals_uploaded ON savings_goals(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_debts_uploaded ON debts(uploaded_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_members_group_user ON members(group_id, user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_group_uploaded ON transactions(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_categories_group_uploaded ON categories(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_budgets_group_uploaded ON budgets(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_goals_group_uploaded ON savings_goals(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_debts_group_uploaded ON debts(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_members_group_uploaded ON members(group_id, uploaded_at);
