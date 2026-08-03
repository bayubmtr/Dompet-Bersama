import { generateId, getCurrentMonth } from '../utils/helpers.js';

const now = new Date();
const cm = getCurrentMonth();

const uid1 = 'u_demo_andi';
const uid2 = 'u_demo_sari';
const uid3 = 'u_demo_budi';
const gid = 'g_demo_project';

const dateStr = (daysAgo) => {
  const d = new Date(now);
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
};

export const createDemoData = () => {
  const users = [
    { id: uid1, email: 'andi@demo.com', name: 'Andi Pratama', avatar_url: null, phone: '08123456789', created_at: dateStr(90) },
    { id: uid2, email: 'sari@demo.com', name: 'Sari Wulandari', avatar_url: null, phone: '08234567890', created_at: dateStr(85) },
    { id: uid3, email: 'budi@demo.com', name: 'Budi Santoso', avatar_url: null, phone: '08345678901', created_at: dateStr(80) },
  ];

  const groups = [
    { id: gid, name: 'Tim Proyek Alpha', description: 'Kolaborasi keuangan proyek Alpha', currency: 'IDR', invite_code: 'ALPHA24', created_by: uid1, created_at: dateStr(90) },
  ];

  const members = [
    { id: generateId(), group_id: gid, user_id: uid1, role: 'owner', nickname: 'Andi', is_active: true, joined_at: dateStr(90) },
    { id: generateId(), group_id: gid, user_id: uid2, role: 'admin', nickname: 'Sari', is_active: true, joined_at: dateStr(85) },
    { id: generateId(), group_id: gid, user_id: uid3, role: 'member', nickname: 'Budi', is_active: true, joined_at: dateStr(80) },
  ];

  const categories = [
    { id: 'cat_food', group_id: gid, name: 'Konsumsi', icon: '🍽️', color: '#ef4444', type: 'expense', sort_order: 1, is_system: true, is_active: true },
    { id: 'cat_transport', group_id: gid, name: 'Transportasi', icon: '🚗', color: '#3b82f6', type: 'expense', sort_order: 2, is_system: true, is_active: true },
    { id: 'cat_bills', group_id: gid, name: 'Operasional', icon: '🏢', color: '#f59e0b', type: 'expense', sort_order: 3, is_system: true, is_active: true },
    { id: 'cat_shop', group_id: gid, name: 'Peralatan', icon: '🛠️', color: '#8b5cf6', type: 'expense', sort_order: 4, is_system: true, is_active: true },
    { id: 'cat_edu', group_id: gid, name: 'Training', icon: '📖', color: '#06b6d4', type: 'expense', sort_order: 5, is_system: true, is_active: true },
    { id: 'cat_health', group_id: gid, name: 'Kesehatan', icon: '💊', color: '#10b981', type: 'expense', sort_order: 6, is_system: true, is_active: true },
    { id: 'cat_fun', group_id: gid, name: 'Gathering', icon: '🎉', color: '#ec4899', type: 'expense', sort_order: 7, is_system: true, is_active: true },
    { id: 'cat_other', group_id: gid, name: 'Lainnya', icon: '📌', color: '#64748b', type: 'expense', sort_order: 9, is_system: true, is_active: true },
    { id: 'cat_income_project', group_id: gid, name: 'Budget Proyek', icon: '💰', color: '#10b981', type: 'income', sort_order: 1, is_system: true, is_active: true },
    { id: 'cat_income_bonus', group_id: gid, name: 'Bonus/Insentif', icon: '🎁', color: '#f59e0b', type: 'income', sort_order: 3, is_system: true, is_active: true },
  ];

  const transactions = [
    { id: generateId(), group_id: gid, user_id: uid1, category_id: 'cat_income_project', amount: 50000000, type: 'income', description: 'Termin 1 Proyek Alpha', date: dateStr(28), created_at: dateStr(28) },
    { id: generateId(), group_id: gid, user_id: uid2, category_id: 'cat_food', amount: 1200000, type: 'expense', description: 'Makan siang meeting vendor', date: dateStr(5), created_at: dateStr(5) },
    { id: generateId(), group_id: gid, user_id: uid1, category_id: 'cat_transport', amount: 350000, type: 'expense', description: 'Bensin & Tol survey lokasi', date: dateStr(10), created_at: dateStr(10) },
    { id: generateId(), group_id: gid, user_id: uid1, category_id: 'cat_bills', amount: 4500000, type: 'expense', description: 'Sewa ruang meeting Co-working', date: dateStr(15), created_at: dateStr(15) },
  ];

  const budgets = [
    { id: generateId(), group_id: gid, category_id: 'cat_food', amount: 5000000, month: cm, alert_threshold_1: 80, alert_threshold_2: 100 },
    { id: generateId(), group_id: gid, category_id: 'cat_transport', amount: 2000000, month: cm, alert_threshold_1: 80, alert_threshold_2: 100 },
  ];

  const savingsGoals = [
    { id: 'goal_1', group_id: gid, name: 'Outing Tim', description: 'Liburan bersama tim tahunan', icon: '🏖️', color: '#3b82f6', target_amount: 15000000, current_amount: 8500000, deadline: '2026-08-01', is_completed: false, created_at: dateStr(60) },
    { id: 'goal_2', group_id: gid, name: 'Kas Darurat Proyek', description: 'Dana cadangan operasional', icon: '🛡️', color: '#10b981', target_amount: 25000000, current_amount: 12000000, deadline: '2026-12-31', is_completed: false, created_at: dateStr(90) },
  ];

  const debtRecords = [
    { id: 'debt_1', group_id: gid, lender_id: uid1, borrower_id: uid3, amount: 500000, remaining_amount: 500000, description: 'Reimbursement parkir', due_date: dateStr(-5), status: 'active', created_at: dateStr(10) },
  ];

  const notifications = [
    { id: generateId(), user_id: uid1, group_id: gid, type: 'transaction', title: 'Transaksi Baru', message: 'Sari menambahkan pengeluaran Operasional', is_read: false, created_at: dateStr(0) },
  ];

  return {
    currentUser: uid1,
    currentGroup: gid,
    users,
    groups,
    members,
    categories,
    transactions,
    budgets,
    savingsGoals,
    debtRecords,
    recurringTransactions: [],
    notifications,
    initialized: true,
  };
};
