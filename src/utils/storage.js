const STORAGE_KEY = 'dompet_bersama_data';

const defaultData = () => ({
  currentUser: null,
  currentGroup: null,
  users: [],
  groups: [],
  members: [],
  categories: [],
  transactions: [],
  budgets: [],
  savingsGoals: [],
  debtRecords: [],
  recurringTransactions: [],
  notifications: [],
  initialized: false,
});

export const loadData = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { console.error('Load error:', e); }
  return defaultData();
};

export const saveData = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) { console.error('Save error:', e); }
};

export const clearData = () => {
  localStorage.removeItem(STORAGE_KEY);
};
