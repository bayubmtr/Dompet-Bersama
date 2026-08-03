-- Migration: Tambah kolom uploaded_at (server timestamp) ke semua tabel transaksi
-- Kolom ini di-set oleh server saat data di-push, bukan oleh client
-- Digunakan untuk delta sync: GET /api/sync?since=<ISO>

ALTER TABLE transactions ADD COLUMN uploaded_at DATETIME;
ALTER TABLE budgets ADD COLUMN uploaded_at DATETIME;
ALTER TABLE savings_goals ADD COLUMN uploaded_at DATETIME;
ALTER TABLE debts ADD COLUMN uploaded_at DATETIME;
ALTER TABLE members ADD COLUMN uploaded_at DATETIME;
ALTER TABLE categories ADD COLUMN uploaded_at DATETIME;

-- Index untuk performa query delta sync
CREATE INDEX IF NOT EXISTS idx_transactions_uploaded ON transactions(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_budgets_uploaded ON budgets(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_savings_goals_uploaded ON savings_goals(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_debts_uploaded ON debts(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_members_uploaded ON members(group_id, uploaded_at);
CREATE INDEX IF NOT EXISTS idx_categories_uploaded ON categories(group_id, uploaded_at);
