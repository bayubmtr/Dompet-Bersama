import { createContext, useContext } from 'react';

export const AppContext = createContext(null);

export const SYSTEM_CATEGORIES = [
  { id: 'sys_1', name: 'Konsumsi', icon: '🍽️', color: '#ef4444', type: 'expense', is_system: true },
  { id: 'sys_2', name: 'Transportasi', icon: '🚗', color: '#3b82f6', type: 'expense', is_system: true },
  { id: 'sys_3', name: 'Belanja', icon: '🛍️', color: '#f59e0b', type: 'expense', is_system: true },
  { id: 'sys_4', name: 'Tagihan/Listrik', icon: '⚡', color: '#8b5cf6', type: 'expense', is_system: true },
  { id: 'sys_5', name: 'Hiburan', icon: '🎮', color: '#ec4899', type: 'expense', is_system: true },
  { id: 'sys_6', name: 'Kesehatan', icon: '🏥', color: '#10b981', type: 'expense', is_system: true },
  { id: 'sys_7', name: 'Pendidikan', icon: '📚', color: '#6366f1', type: 'expense', is_system: true },
  { id: 'sys_8', name: 'Gaji', icon: '💰', color: '#10b981', type: 'income', is_system: true },
  { id: 'sys_9', name: 'Bonus', icon: '🎁', color: '#06b6d4', type: 'income', is_system: true },
  { id: 'sys_10', name: 'Investasi', icon: '📈', color: '#f59e0b', type: 'income', is_system: true },
];

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
};
