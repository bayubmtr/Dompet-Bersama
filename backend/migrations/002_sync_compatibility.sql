-- Migrasi aditif: tidak menghapus atau mengganti data lama.
-- Jalankan tepat satu kali pada database yang sudah memakai schema versi lama.

ALTER TABLE groups ADD COLUMN updated_at DATETIME;
ALTER TABLE members ADD COLUMN updated_at DATETIME;
ALTER TABLE categories ADD COLUMN created_at DATETIME;
ALTER TABLE categories ADD COLUMN updated_at DATETIME;
ALTER TABLE savings_goals ADD COLUMN description TEXT;
ALTER TABLE savings_goals ADD COLUMN icon TEXT;
ALTER TABLE savings_goals ADD COLUMN color TEXT;

UPDATE groups SET updated_at = COALESCE(updated_at, created_at, uploaded_at);
UPDATE members SET updated_at = COALESCE(updated_at, joined_at, uploaded_at);
UPDATE categories SET created_at = COALESCE(created_at, uploaded_at), updated_at = COALESCE(updated_at, uploaded_at);

CREATE INDEX IF NOT EXISTS idx_transactions_group_uploaded ON transactions(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_categories_group_uploaded ON categories(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_budgets_group_uploaded ON budgets(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_goals_group_uploaded ON savings_goals(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_debts_group_uploaded ON debts(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_members_group_uploaded ON members(group_id, uploaded_at);
