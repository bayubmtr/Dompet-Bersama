export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR',
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount);
};

const parseSafeDate = (dateStr) => {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return Number.isNaN(dateStr.getTime()) ? null : dateStr;
  if (typeof dateStr !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr) && !dateStr.includes('T')) {
    const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
    const local = new Date(y, m - 1, d);
    return Number.isNaN(local.getTime()) ? null : local;
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatDate = (dateStr) => {
  const d = parseSafeDate(dateStr);
  if (!d) return '-';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateShort = (dateStr) => {
  const d = parseSafeDate(dateStr);
  if (!d) return '-';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
};

export const getTodayDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const formatMonth = (monthStr) => {
  const [y, m] = monthStr.split('-');
  const d = new Date(y, m - 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
};

export const getCurrentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

export const generateInviteCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
    return generateId().replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase().padEnd(6, 'X');
  }
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
};

export const getInitials = (name) => name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

export const CATEGORY_ICONS = {
  'Konsumsi': '🍽️', 'Transportasi': '🚗', 'Tagihan/Listrik': '⚡', 'Belanja': '🛍️',
  'Hiburan': '🎮', 'Kesehatan': '🏥', 'Pendidikan': '📚', 'Gaji': '💰',
  'Investasi': '📈', 'Bonus': '🎁', 'Lainnya': '📌',
  'Rumah Tangga': '🏠', 'Pakaian': '👕', 'Olahraga': '⚽', 'Donasi': '❤️',
};

export const CATEGORY_COLORS = {
  'Konsumsi': '#ef4444', 'Transportasi': '#3b82f6', 'Tagihan/Listrik': '#f59e0b',
  'Belanja': '#d97706', 'Pendidikan': '#0f9d78', 'Kesehatan': '#10b981',
  'Hiburan': '#ec4899', 'Gaji': '#10b981', 'Investasi': '#f59e0b', 'Bonus': '#06b6d4',
  'Lainnya': '#64748b', 'Rumah Tangga': '#d946ef', 'Pakaian': '#f97316', 'Olahraga': '#22d3ee', 'Donasi': '#f43f5e',
};

export const getCategoryColor = (name) => {
  if (CATEGORY_COLORS[name]) return CATEGORY_COLORS[name];
  // Generate stable color for custom categories
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
};

export const AVATAR_COLORS = [
  '#0f9d78', '#0284c7', '#e11d48', '#dc2626', '#d97706',
  '#10b981', '#3b82f6', '#14b8a6', '#f97316', '#06b6d4',
];

export const getAvatarColor = (name) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

export const percentChange = (current, previous) => {
  if (!previous) return 0;
  return Math.round(((current - previous) / previous) * 100);
};
