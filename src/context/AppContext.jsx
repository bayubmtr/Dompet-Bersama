import { useReducer, useEffect, useCallback, useRef, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { loadData, saveData } from '../utils/storage.js';
import { generateId, generateInviteCode, getCurrentMonth, getTodayDate } from '../utils/helpers.js';
import { AppContext, SYSTEM_CATEGORIES } from './appContext.js';

const advanceRecurringDate = (dateStr, frequency) => {
  const base = typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateStr) ? dateStr.slice(0, 10) : getTodayDate();
  const [y, m, d] = base.split('-').map(Number);
  if (frequency === 'weekly') {
    const next = new Date(y, m - 1, d + 7);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  }
  const targetFirst = new Date(y, m, 1);
  const daysInTargetMonth = new Date(targetFirst.getFullYear(), targetFirst.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(d, daysInTargetMonth);
  const next = new Date(targetFirst.getFullYear(), targetFirst.getMonth(), clampedDay);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
};

const checkBudgetAlert = (state, tx) => {
  if (tx.type !== 'expense' || !tx.category_id || !tx.date) return state.notifications || [];
  const month = tx.date.substring(0, 7);
  const budget = state.budgets?.find(
    b => b.category_id === tx.category_id && b.month === month && b.group_id === tx.group_id && !b.is_deleted
  );
  if (!budget || !budget.amount || budget.amount <= 0) return state.notifications || [];

  const catExpenses = (state.transactions || [])
    .filter(t => t.group_id === tx.group_id && t.category_id === tx.category_id && t.date?.startsWith(month) && t.type === 'expense' && !t.is_deleted)
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const prevExpenses = catExpenses - (Number(tx.amount) || 0);
  const cat = SYSTEM_CATEGORIES.find(c => c.id === tx.category_id)
    || state.categories?.find(c => c.id === tx.category_id);
  const catName = cat?.name || 'terpilih';

  let notif = null;
  if (catExpenses >= budget.amount && prevExpenses < budget.amount) {
    notif = {
      id: `n_b_${generateId()}`,
      title: '🚨 Anggaran Melebihi Batas',
      message: `Pengeluaran kategori "${catName}" telah mencapai/melebihi batas anggaran bulan ini.`,
      read: false,
      createdAt: new Date().toISOString(),
    };
  } else if (catExpenses >= budget.amount * 0.8 && prevExpenses < budget.amount * 0.8) {
    notif = {
      id: `n_b_${generateId()}`,
      title: '⚠️ Anggaran Hampir Habis',
      message: `Pengeluaran kategori "${catName}" sudah mencapai 80% dari anggaran bulan ini.`,
      read: false,
      createdAt: new Date().toISOString(),
    };
  }

  if (!notif) return state.notifications || [];
  const isDuplicate = (state.notifications || []).some(
    n => n.message === notif.message && Date.now() - new Date(n.createdAt || n.created_at || 0).getTime() < 300_000
  );
  if (isDuplicate) return state.notifications || [];
  return [notif, ...(state.notifications || [])].slice(0, 50);
};

const loadSyncTimestamps = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem('dompet_sync_timestamps') || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const initialState = {
  transactions: [],
  groups: [],
  members: [],
  categories: [],
  budgets: [],
  savingsGoals: [],
  debtRecords: [],
  wallets: [],
  recurringTransactions: [],
  splitBills: [],
  users: [],
  notifications: [],
  syncQueue: [],
  currentUser: null,
  currentGroup: null,
  initialized: false,
  token: localStorage.getItem('db_token') || null,
  ...loadData(),
  syncStatus: 'synced',
  syncTimestamps: loadSyncTimestamps(),
};

function reducer(state, action) {
  const addToQueue = (type, data, groupId) => {
    const group = state.groups.find(g => g.id === (groupId || state.currentGroup));
    if (group?.storage_mode !== 'online' || !data?.id) return state.syncQueue || [];

    // Satu entity cukup memiliki satu versi terbaru di antrean. Antrean lama tetap
    // kompatibel, tetapi update berulang tidak lagi mengirim snapshot yang sudah usang.
    const queue = (state.syncQueue || []).filter(q => !(q.type === type && q.data?.id === data.id));
    
    return [...queue, {
      id: generateId(), 
      type, 
      data, 
      group_id: group.id,
      timestamp: new Date().toISOString() 
    }];
  };

  switch (action.type) {
    case 'SET_SYNC_STATUS':
      return { ...state, syncStatus: action.payload };
    
    case 'SET_LAST_SYNC': {
      if (!action.payload?.groupId || !action.payload?.timestamp) return state;
      const newSyncTimestamps = { ...state.syncTimestamps, [action.payload.groupId]: action.payload.timestamp };
      localStorage.setItem('dompet_sync_timestamps', JSON.stringify(newSyncTimestamps));
      return { ...state, syncTimestamps: newSyncTimestamps };
    }

    case 'CLEAR_SYNC_QUEUE':
      return { ...state, syncQueue: state.syncQueue.filter(q => !action.payload.includes(q.id)) };

    case 'SET_USER': {
      const { token, ...userData } = action.payload;
      const users = state.users || [];
      const userExists = users.some(u => u.id === userData.id);
      if (token) localStorage.setItem('db_token', token);
      return { 
        ...state, 
        currentUser: userData.id,
        token: token || state.token,
        users: userExists ? users.map(user => user.id === userData.id ? { ...user, ...userData } : user) : [...users, userData],
      };
    }

    case 'CREATE_GROUP': {
      const gId = generateId();
      const newGroup = { 
        id: gId, 
        name: action.payload.name, 
        description: action.payload.description || '', 
        currency: 'IDR', 
        invite_code: generateInviteCode(),
        created_by: state.currentUser, 
        created_at: new Date().toISOString(),
        storage_mode: action.payload.storage_mode || 'local'
      };
      const newMember = { 
        id: generateId(), 
        group_id: gId, 
        user_id: state.currentUser, 
        role: 'owner', 
        nickname: state.users?.find(u => u.id === state.currentUser)?.name || 'Admin', 
        is_active: true, 
        joined_at: new Date().toISOString() 
      };
      
      const newQueue = newGroup.storage_mode === 'online' 
        ? [...state.syncQueue, { id: generateId(), type: 'groups', data: newGroup }, { id: generateId(), type: 'members', data: newMember }]
        : state.syncQueue;

      return { 
        ...state, 
        groups: [...state.groups, newGroup], 
        members: [...state.members, newMember], 
        currentGroup: gId, 
        syncQueue: newQueue 
      };
    }

    case 'UPGRADE_GROUP': {
      const groups = state.groups.map(g => g.id === action.payload 
        ? { ...g, storage_mode: 'online', upgraded_at: new Date().toISOString() } 
        : g
      );
      const group = groups.find(g => g.id === action.payload);
      
      const groupData = [
        { id: generateId(), type: 'groups', data: group },
        ...state.members.filter(m => m.group_id === action.payload).map(m => ({ id: generateId(), type: 'members', data: m })),
        ...state.transactions.filter(t => t.group_id === action.payload).map(t => ({ id: generateId(), type: 'transactions', data: t })),
        ...state.categories.filter(c => c.group_id === action.payload).map(c => ({ id: generateId(), type: 'categories', data: c })),
        ...state.budgets.filter(b => b.group_id === action.payload).map(b => ({ id: generateId(), type: 'budgets', data: b })),
      ];

      return { ...state, groups, syncQueue: [...state.syncQueue, ...groupData] };
    }

    case 'ADD_CATEGORY': {
      const currentGroupObj = state.groups.find(g => g.id === state.currentGroup);
      const newCat = { 
        ...action.payload, 
        id: generateId(), 
        group_id: state.currentGroup, 
        is_system: false,
        is_deleted: false,
        created_at: new Date().toISOString() 
      };
      const catQueue = currentGroupObj?.storage_mode === 'online' ? addToQueue('categories', newCat) : state.syncQueue;
      return { ...state, categories: [...(state.categories || []), newCat], syncQueue: catQueue };
    }

    case 'UPDATE_CATEGORY': {
      const currentGroupObj = state.groups.find(g => g.id === state.currentGroup);
      const updatedCats = (state.categories || []).map(c => c.id === action.payload.id ? action.payload : c);
      const catQueue = currentGroupObj?.storage_mode === 'online' ? addToQueue('categories', action.payload) : state.syncQueue;
      return { ...state, categories: updatedCats, syncQueue: catQueue };
    }

    case 'ADD_TRANSACTION': {
      const tx = { ...action.payload, id: generateId(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), group_id: state.currentGroup };
      const newState = { ...state, transactions: [tx, ...state.transactions], syncQueue: addToQueue('transactions', tx) };
      newState.notifications = checkBudgetAlert(newState, tx);
      return newState;
    }

    case 'UPDATE_TRANSACTION': {
      const existing = state.transactions?.find(transaction => transaction.id === action.payload.id);
      if (!existing) return state;
      const transaction = {
        ...existing,
        ...action.payload,
        group_id: existing.group_id,
        created_at: existing.created_at,
        updated_at: new Date().toISOString(),
      };
      return {
        ...state,
        transactions: state.transactions.map(item => item.id === transaction.id ? transaction : item),
        syncQueue: addToQueue('transactions', transaction, transaction.group_id),
      };
    }

    case 'DELETE_TRANSACTION': {
      const existing = state.transactions?.find(transaction => transaction.id === action.payload);
      if (!existing) return state;
      const transaction = { ...existing, is_deleted: true, updated_at: new Date().toISOString() };
      return {
        ...state,
        transactions: state.transactions.map(item => item.id === transaction.id ? transaction : item),
        syncQueue: addToQueue('transactions', transaction, transaction.group_id),
      };
    }

    case 'LOGOUT': {
      localStorage.removeItem('db_token');
      localStorage.removeItem('db_last_sync');
      return { ...state, currentUser: null, currentGroup: null, token: null, syncQueue: [] };
    }

    case 'ADD_GOAL': {
      const goal = { ...action.payload, id: generateId(), current_amount: 0, is_completed: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      return { ...state, savingsGoals: [...(state.savingsGoals || []), goal], syncQueue: addToQueue('savings_goals', goal) };
    }

    case 'ADD_TO_GOAL': {
      const updatedGoals = (state.savingsGoals || []).map(g => {
        if (g.id === action.payload.goalId) {
          const newAmount = (g.current_amount || 0) + action.payload.amount;
          return { ...g, current_amount: newAmount, is_completed: newAmount >= g.target_amount, updated_at: new Date().toISOString() };
        }
        return g;
      });
      const goal = updatedGoals.find(g => g.id === action.payload.goalId);
      let newState = { ...state, savingsGoals: updatedGoals, syncQueue: addToQueue('savings_goals', goal) };
      
      if (goal && goal.is_completed) {
        const notif = { id: `n_g_${generateId()}`, title: '🎉 Target Tercapai!', message: `Selamat! Target tabungan "${goal.name}" telah tercapai.`, read: false, createdAt: new Date().toISOString() };
        const isDuplicate = newState.notifications?.some(n => n.message === notif.message && Date.now() - new Date(n.createdAt).getTime() < 300_000);
        if (!isDuplicate) {
          newState.notifications = [notif, ...(newState.notifications || [])].slice(0, 50);
        }
      }
      return newState;
    }

    case 'UPDATE_GOAL': {
      const existing = state.savingsGoals?.find(goal => goal.id === action.payload.id);
      if (!existing) return state;
      const goal = {
        ...existing,
        ...action.payload,
        group_id: existing.group_id,
        is_completed: Number(existing.current_amount || 0) >= Number(action.payload.target_amount ?? existing.target_amount),
        updated_at: new Date().toISOString(),
      };
      return {
        ...state,
        savingsGoals: state.savingsGoals.map(item => item.id === goal.id ? goal : item),
        syncQueue: addToQueue('savings_goals', goal, goal.group_id),
      };
    }

    case 'DELETE_GOAL': {
      const goal = state.savingsGoals?.find(g => g.id === action.payload);
      if (!goal) return state;
      const deletedGoal = { ...goal, is_deleted: true, updated_at: new Date().toISOString() };
      const goals = state.savingsGoals.map(g => g.id === action.payload ? deletedGoal : g);
      return { ...state, savingsGoals: goals, syncQueue: addToQueue('savings_goals', deletedGoal) };
    }

    case 'UPDATE_GROUP': {
      const group = { ...action.payload, updated_at: new Date().toISOString() };
      const updatedGroups = state.groups.map(g => g.id === group.id ? group : g);
      const updatedQueue = group.storage_mode === 'online' 
        ? addToQueue('groups', group, group.id)
        : state.syncQueue;
      return { ...state, groups: updatedGroups, syncQueue: updatedQueue };
    }

    case 'UPSERT_GROUP': {
      const exists = state.groups.find(g => g.id === action.payload.id);
      const groups = exists
        ? state.groups.map(g => g.id === action.payload.id ? { ...g, ...action.payload } : g)
        : [...state.groups, action.payload];
      return { ...state, groups };
    }

    case 'ADD_BUDGET': {
      const budget = { ...action.payload, id: generateId(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      return { ...state, budgets: [...(state.budgets || []), budget], syncQueue: addToQueue('budgets', budget) };
    }

    case 'UPDATE_BUDGET': {
      const updatedBudgets = (state.budgets || []).map(b => b.id === action.payload.id ? { ...b, ...action.payload, updated_at: new Date().toISOString() } : b);
      const budget = updatedBudgets.find(b => b.id === action.payload.id);
      return { ...state, budgets: updatedBudgets, syncQueue: addToQueue('budgets', budget) };
    }

    case 'DELETE_BUDGET': {
      const budget = state.budgets?.find(b => b.id === action.payload);
      if (!budget) return state;
      const deletedBudget = { ...budget, is_deleted: true, updated_at: new Date().toISOString() };
      return { ...state, budgets: state.budgets.map(b => b.id === action.payload ? deletedBudget : b), syncQueue: addToQueue('budgets', deletedBudget) };
    }

    case 'UPDATE_MEMBER': {
      const target = action.payload;
      const nowIso = new Date().toISOString();
      let nextQueue = addToQueue('members', target, target.group_id);
      const updatedMembers = (state.members || []).map(m => {
        if (m.id === target.id) return target;
        if (
          target.role === 'owner' &&
          m.group_id === target.group_id &&
          m.role === 'owner' &&
          m.is_active &&
          !m.is_deleted
        ) {
          const demoted = { ...m, role: 'admin', updated_at: nowIso };
          const group = state.groups.find(g => g.id === demoted.group_id);
          if (group?.storage_mode === 'online') {
            nextQueue = [
              ...nextQueue.filter(q => !(q.type === 'members' && q.data?.id === demoted.id)),
              { id: generateId(), type: 'members', data: demoted, group_id: group.id, timestamp: nowIso },
            ];
          }
          return demoted;
        }
        return m;
      });
      let newState = { ...state, members: updatedMembers, syncQueue: nextQueue };
      
      if (target.user_id === state.currentUser && (target.is_deleted || !target.is_active)) {
        return reducer(newState, { type: 'PURGE_GROUP', payload: target.group_id });
      }
      return newState;
    }

    case 'PURGE_GROUP': {
      const gId = action.payload;
      const newTimestamps = { ...state.syncTimestamps };
      delete newTimestamps[gId];
      localStorage.setItem('dompet_sync_timestamps', JSON.stringify(newTimestamps));
      return {
        ...state,
        transactions: (state.transactions || []).filter(t => t.group_id !== gId),
        budgets: (state.budgets || []).filter(b => b.group_id !== gId),
        savingsGoals: (state.savingsGoals || []).filter(g => g.group_id !== gId),
        debtRecords: (state.debtRecords || []).filter(d => d.group_id !== gId),
        wallets: (state.wallets || []).filter(w => w.group_id !== gId),
        recurringTransactions: (state.recurringTransactions || []).filter(r => r.group_id !== gId),
        splitBills: (state.splitBills || []).filter(sb => sb.group_id !== gId),
        categories: (state.categories || []).filter(c => c.group_id !== gId),
        members: (state.members || []).filter(m => m.group_id !== gId),
        groups: (state.groups || []).filter(g => g.id !== gId),
        syncTimestamps: newTimestamps,
        currentGroup: state.currentGroup === gId ? (state.groups.find(g => g.id !== gId)?.id || null) : state.currentGroup
      };
    }
    case 'ADD_DEBT': {
      const debt = { 
        ...action.payload, 
        id: generateId(), 
        remaining_amount: action.payload.amount,
        status: 'active',
        created_at: new Date().toISOString(), 
        updated_at: new Date().toISOString() 
      };
      return { ...state, debtRecords: [...(state.debtRecords || []), debt], syncQueue: addToQueue('debts', debt) };
    }

    case 'PAY_DEBT': {
      const updatedDebts = (state.debtRecords || []).map(d => {
        if (d.id === action.payload.debtId) {
          const newRemaining = Math.max(0, d.remaining_amount - action.payload.amount);
          return { 
            ...d, 
            remaining_amount: newRemaining, 
            status: newRemaining === 0 ? 'settled' : 'active',
            updated_at: new Date().toISOString() 
          };
        }
        return d;
      });
      const debt = updatedDebts.find(d => d.id === action.payload.debtId);
      return { ...state, debtRecords: updatedDebts, syncQueue: addToQueue('debts', debt) };
    }

    case 'UPDATE_DEBT': {
      const existing = state.debtRecords?.find(debt => debt.id === action.payload.id);
      if (!existing) return state;
      const amount = Number(action.payload.amount ?? existing.amount);
      const paidAmount = Math.max(0, Number(existing.amount || 0) - Number(existing.remaining_amount || 0));
      const remainingAmount = Math.max(0, amount - paidAmount);
      const debt = {
        ...existing,
        ...action.payload,
        amount,
        remaining_amount: remainingAmount,
        status: remainingAmount === 0 ? 'settled' : 'active',
        group_id: existing.group_id,
        updated_at: new Date().toISOString(),
      };
      return {
        ...state,
        debtRecords: state.debtRecords.map(item => item.id === debt.id ? debt : item),
        syncQueue: addToQueue('debts', debt, debt.group_id),
      };
    }

    case 'DELETE_DEBT': {
      const debt = state.debtRecords?.find(d => d.id === action.payload);
      if (!debt) return state;
      const deletedDebt = { ...debt, is_deleted: true, updated_at: new Date().toISOString() };
      return { ...state, debtRecords: state.debtRecords.map(d => d.id === action.payload ? deletedDebt : d), syncQueue: addToQueue('debts', deletedDebt) };
    }

    case 'ADD_WALLET': {
      const wallet = {
        ...action.payload,
        id: generateId(),
        group_id: state.currentGroup,
        initial_balance: Number(action.payload.initial_balance) || 0,
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      return { ...state, wallets: [...(state.wallets || []), wallet] };
    }

    case 'UPDATE_WALLET': {
      const existing = (state.wallets || []).find(w => w.id === action.payload.id);
      if (!existing) return state;
      const updated = {
        ...existing,
        ...action.payload,
        initial_balance: Number(action.payload.initial_balance ?? existing.initial_balance) || 0,
        updated_at: new Date().toISOString(),
      };
      return {
        ...state,
        wallets: (state.wallets || []).map(w => w.id === updated.id ? updated : w),
      };
    }

    case 'DELETE_WALLET': {
      return {
        ...state,
        wallets: (state.wallets || []).map(w => w.id === action.payload ? { ...w, is_deleted: true, updated_at: new Date().toISOString() } : w),
      };
    }

    case 'ADD_RECURRING': {
      const item = {
        ...action.payload,
        id: generateId(),
        group_id: state.currentGroup,
        user_id: action.payload.user_id || state.currentUser,
        amount: Number(action.payload.amount) || 0,
        is_active: action.payload.is_active !== false,
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      return { ...state, recurringTransactions: [item, ...(state.recurringTransactions || [])] };
    }

    case 'UPDATE_RECURRING': {
      return {
        ...state,
        recurringTransactions: (state.recurringTransactions || []).map(r =>
          r.id === action.payload.id ? { ...r, ...action.payload, updated_at: new Date().toISOString() } : r
        ),
      };
    }

    case 'DELETE_RECURRING': {
      return {
        ...state,
        recurringTransactions: (state.recurringTransactions || []).map(r =>
          r.id === action.payload ? { ...r, is_deleted: true, updated_at: new Date().toISOString() } : r
        ),
      };
    }

    case 'RUN_RECURRING': {
      const item = (state.recurringTransactions || []).find(r => r.id === action.payload);
      if (!item || item.is_deleted) return state;
      const runDate = item.next_run_date && item.next_run_date <= getTodayDate() ? item.next_run_date : getTodayDate();
      const tx = {
        id: generateId(),
        group_id: item.group_id,
        user_id: item.user_id || state.currentUser,
        category_id: item.category_id,
        wallet_id: item.wallet_id || null,
        amount: Number(item.amount) || 0,
        type: item.type,
        description: item.description,
        date: runDate,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const nextDate = advanceRecurringDate(runDate, item.frequency || 'monthly');
      const updatedRecurring = (state.recurringTransactions || []).map(r =>
        r.id === item.id ? { ...r, last_run_date: runDate, next_run_date: nextDate, updated_at: new Date().toISOString() } : r
      );
      const nextState = {
        ...state,
        transactions: [tx, ...(state.transactions || [])],
        recurringTransactions: updatedRecurring,
        syncQueue: addToQueue('transactions', tx, item.group_id),
      };
      nextState.notifications = checkBudgetAlert(nextState, tx);
      return nextState;
    }

    case 'ADD_SPLIT_BILL': {
      const bill = {
        ...action.payload,
        id: generateId(),
        group_id: state.currentGroup,
        status: action.payload.participants?.every(p => p.paid) ? 'settled' : 'open',
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      return { ...state, splitBills: [bill, ...(state.splitBills || [])] };
    }

    case 'TOGGLE_SPLIT_PARTICIPANT': {
      const { billId, userId } = action.payload;
      return {
        ...state,
        splitBills: (state.splitBills || []).map(sb => {
          if (sb.id !== billId) return sb;
          const participants = (sb.participants || []).map(p =>
            p.user_id === userId ? { ...p, paid: !p.paid } : p
          );
          const allPaid = participants.length > 0 && participants.every(p => p.paid);
          return {
            ...sb,
            participants,
            status: allPaid ? 'settled' : 'open',
            updated_at: new Date().toISOString(),
          };
        }),
      };
    }

    case 'DELETE_SPLIT_BILL': {
      return {
        ...state,
        splitBills: (state.splitBills || []).map(sb =>
          sb.id === action.payload ? { ...sb, is_deleted: true, updated_at: new Date().toISOString() } : sb
        ),
      };
    }

    case 'MERGE_SERVER_DATA': {
      const pendingIds = new Set(state.syncQueue.map(q => q.data?.id));
      const merge = (serverArr = [], localArr = [], key = 'id') => {
        const localMap = new Map(localArr.map(i => [i[key], i]));
        serverArr.forEach(item => {
          if (!pendingIds.has(item[key])) {
            localMap.set(item[key], { ...localMap.get(item[key]), ...item });
          }
        });
        return Array.from(localMap.values());
      };
      return {
        ...state,
        transactions: merge(action.payload.transactions, state.transactions),
        groups: merge(action.payload.groups, state.groups),
        budgets: merge(action.payload.budgets, state.budgets),
        savingsGoals: merge(action.payload.savings_goals, state.savingsGoals),
        debtRecords: merge(action.payload.debts, state.debtRecords),
        members: merge(action.payload.members, state.members),
        users: merge(action.payload.users, state.users),
        categories: merge(action.payload.categories, state.categories),
      };
    }

    case 'ADD_NOTIFICATION': {
      const notif = { ...action.payload, id: action.payload.id || `n_${generateId()}`, read: false, createdAt: new Date().toISOString() };
      const isDuplicate = state.notifications.some(n =>
        n.id === notif.id ||
        (n.message === notif.message && Date.now() - new Date(n.createdAt || n.created_at || 0).getTime() < 300_000)
      );
      if (isDuplicate) return state;
      return { ...state, notifications: [notif, ...state.notifications].slice(0, 50) };
    }

    case 'MARK_NOTIFICATIONS_READ':
      return { ...state, notifications: state.notifications.map(n => ({ ...n, read: true })) };

    case 'CLEAR_NOTIFICATIONS':
      return { ...state, notifications: [] };

    case 'MERGE_DATA': return { ...state, ...action.payload, initialized: true };
    case 'SWITCH_GROUP': return { ...state, currentGroup: action.payload };
    case 'SET_INITIALIZED': return { ...state, initialized: action.payload };

    default: return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const isSyncing = useRef(false);
  const isPulling = useRef(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('Koneksi kembali — menyinkronkan data...', { id: 'conn-online', icon: '🌐' });
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.error('Tidak ada koneksi — sinkronisasi ditunda', { id: 'conn-offline', icon: '📴' });
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => { dispatch({ type: 'SET_INITIALIZED', payload: true }); }, []);
  useEffect(() => { if (state.initialized) saveData(state); }, [state]);

  const showToast = useCallback((message, type = 'success') => {
    if (type === 'error') {
      toast.error(message, { id: message });
    } else {
      toast.success(message, { id: message });
    }
  }, []);

  const syncFromServer = useCallback(async (groupId = state.currentGroup, options = {}) => {
    if (!groupId || !state.token || !isOnline || isPulling.current) return false;
    const group = state.groups.find(item => item.id === groupId);
    if (group?.storage_mode !== 'online') return false;
    isPulling.current = true;
    try {
      const since = options.forceFull ? null : (state.syncTimestamps[groupId] || null);
      const url = `${import.meta.env.VITE_API_URL}/api/sync?group_id=${groupId}${since ? `&since=${encodeURIComponent(since)}` : ''}`;

      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${state.token}`,
          'X-Group-ID': groupId,
        }
      });
      if (res.ok) {
        const data = await res.json();

        // Jumlah item baru yang benar-benar baru (delta response)
        const newTxCount = (data.transactions || []).length;
        const newMemberCount = (data.members || []).length;

        dispatch({ type: 'MERGE_SERVER_DATA', payload: data });

        // Simpan serverTimestamp dari server — dipakai sebagai ?since= berikutnya
        if (data.serverTimestamp) {
          dispatch({ type: 'SET_LAST_SYNC', payload: { groupId, timestamp: data.serverTimestamp } });
        }

        // Notifikasi hanya jika ini delta sync (bukan full sync pertama) dan ada data baru
        if (data.isDelta) {
          if (newTxCount > 0) {
            dispatch({ type: 'ADD_NOTIFICATION', payload: {
              title: '💰 Transaksi Baru',
              message: `${newTxCount} transaksi baru dari anggota lain`,
            }});
            if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
              new Notification('Dompet Bersama', {
                body: `${newTxCount} transaksi baru di grup Anda`,
                icon: '/favicon.svg',
              });
            }
          }
          if (newMemberCount > 0) {
            dispatch({ type: 'ADD_NOTIFICATION', payload: {
              title: '👥 Anggota Baru',
              message: 'Ada anggota baru bergabung ke grup',
            }});
            if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
              new Notification('Dompet Bersama', {
                body: 'Ada anggota baru bergabung ke grup Anda',
                icon: '/favicon.svg',
              });
            }
          }
        }
        return true;
      } else if (res.status === 401) {
        dispatch({ type: 'LOGOUT' });
        showToast('Sesi berakhir, silakan login ulang', 'error');
      } else if (res.status === 403) {
        const data = await res.json();
        if (data.error?.toLowerCase().includes('not a member')) {
          dispatch({ type: 'PURGE_GROUP', payload: groupId });
          showToast('Anda tidak lagi memiliki akses ke grup ini', 'error');
        }
      }
      return false;
    } catch {
      return false;
    } finally {
      isPulling.current = false;
    }
  }, [state.currentGroup, state.token, state.groups, state.syncTimestamps, isOnline, showToast]);

  // Gunakan ref untuk menghindari re-render loop pada interval
  const syncRef = useRef(syncFromServer);
  useEffect(() => { syncRef.current = syncFromServer; }, [syncFromServer]);

  useEffect(() => {
    if (!isOnline || !state.token || !state.currentGroup) return;
    syncRef.current(); // Pull pertama
    const interval = setInterval(() => syncRef.current(), 30_000);
    return () => clearInterval(interval);
  }, [isOnline, state.token, state.currentGroup]);

  // WebView Android menghentikan interval ketika app di background. Selalu lakukan
  // full reconciliation saat app kembali aktif agar gap delta-sync lama ikut pulih.
  useEffect(() => {
    const refreshAfterResume = () => {
      if (document.visibilityState === 'visible') syncRef.current(state.currentGroup, { forceFull: true });
    };
    document.addEventListener('visibilitychange', refreshAfterResume);
    window.addEventListener('focus', refreshAfterResume);
    window.addEventListener('pageshow', refreshAfterResume);
    return () => {
      document.removeEventListener('visibilitychange', refreshAfterResume);
      window.removeEventListener('focus', refreshAfterResume);
      window.removeEventListener('pageshow', refreshAfterResume);
    };
  }, [state.currentGroup]);

  useEffect(() => {
    const processQueue = async () => {
      if (isSyncing.current || !state.syncQueue?.length || !state.token) return;

      // Jangan sync kalau tidak ada koneksi internet
      if (!isOnline) {
        dispatch({ type: 'SET_SYNC_STATUS', payload: 'offline' });
        return;
      }
      
      isSyncing.current = true;
      dispatch({ type: 'SET_SYNC_STATUS', payload: 'syncing' });

      // Prioritaskan User/Groups/Members/SplitBills agar tidak melanggar foreign key
      const priorityMap = { 'users': 1, 'groups': 2, 'members': 3, 'categories': 4, 'split_bills': 5, 'split_bill_participants': 6 };
      const targetGroupId = state.syncQueue[0].group_id || state.syncQueue[0].data?.group_id || state.currentGroup;
      const groupQueue = state.syncQueue.filter(item => (item.group_id || item.data?.group_id || state.currentGroup) === targetGroupId);
      const sortedQueue = [...groupQueue].sort((a, b) => (priorityMap[a.type] || 99) - (priorityMap[b.type] || 99));

      const batch = sortedQueue.slice(0, 10);
      
      try {
        // Kirim ID antrean agar server bisa konfirmasi balik
        const payload = batch.map(q => ({ id: q.id, type: q.type, data: q.data }));

        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/sync`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${state.token}`,
            'X-Group-ID': targetGroupId,
          },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          const result = await res.json();
          // Hapus hanya item yang benar-benar dikonfirmasi tersimpan oleh server.
          const idsToRemove = result.syncedIds || [];
          
          if (idsToRemove.length > 0) {
            dispatch({ type: 'CLEAR_SYNC_QUEUE', payload: idsToRemove });
          }
          
          dispatch({ type: 'SET_SYNC_STATUS', payload: result.errors?.length ? 'error' : 'synced' });
          await syncRef.current(targetGroupId);
        } else if (res.status === 401) {
          dispatch({ type: 'LOGOUT' });
          showToast('Sesi berakhir, silakan login ulang', 'error');
        } else {
          const data = await res.json();
          throw new Error(data.error || 'Gagal sinkron');
        }
      } catch {
        dispatch({ type: 'SET_SYNC_STATUS', payload: 'error' });
      } finally {
        isSyncing.current = false;
      }
    };
    const timer = setTimeout(processQueue, 3000);
    return () => clearTimeout(timer);
  }, [state.syncQueue, state.token, state.currentGroup, state.currentUser, isOnline, showToast]);

  // COMPUTED HELPERS
  const currentGroup = state.groups?.find(g => g.id === state.currentGroup);
  const currentUser = state.users?.find(u => u.id === state.currentUser);
  
  const groupCategories = useMemo(() => {
    const catsMap = new Map();
    
    // Masukkan kategori sistem dulu (Prioritas Utama)
    SYSTEM_CATEGORIES.forEach(c => catsMap.set(c.id, c));
    
    // Masukkan kategori kustom grup (hanya jika belum ada di sistem)
    const customCats = state.categories?.filter(c => c.group_id === state.currentGroup && !c.is_deleted) || [];
    customCats.forEach(c => {
      if (!catsMap.has(c.id)) {
        catsMap.set(c.id, c);
      }
    });
    
    return Array.from(catsMap.values());
  }, [state.categories, state.currentGroup]);

  // Helper untuk cek status sync per item
  const getSyncStatus = (type, id) => {
    const isPending = state.syncQueue.some(q => q.type === type && q.data.id === id);
    if (isPending) return 'pending';
    return 'synced';
  };

  const groupMembers = state.members?.filter(m => m.group_id === state.currentGroup && m.is_active && !m.is_deleted) || [];
  const groupTransactions = (state.transactions || [])
    .filter(t => t.group_id === state.currentGroup && !t.is_deleted)
    .map(t => ({ ...t, _syncStatus: getSyncStatus('transactions', t.id) }))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  const groupBudgets = state.budgets?.filter(b => b.group_id === state.currentGroup && !b.is_deleted) || [];
  const groupGoals = state.savingsGoals?.filter(g => g.group_id === state.currentGroup && !g.is_deleted) || [];
  const groupDebts = useMemo(
    () => (state.debtRecords || []).filter(d => d.group_id === state.currentGroup && !d.is_deleted),
    [state.debtRecords, state.currentGroup]
  );
  const groupWallets = useMemo(
    () => (state.wallets || []).filter(w => w.group_id === state.currentGroup && !w.is_deleted),
    [state.wallets, state.currentGroup]
  );
  const groupRecurring = useMemo(
    () => (state.recurringTransactions || []).filter(r => r.group_id === state.currentGroup && !r.is_deleted),
    [state.recurringTransactions, state.currentGroup]
  );
  const groupSplitBills = (state.splitBills || []).filter(sb => sb.group_id === state.currentGroup && !sb.is_deleted);

  const walletBalances = useMemo(() => {
    const map = {};
    for (const w of groupWallets) {
      map[w.id] = Number(w.initial_balance) || 0;
    }
    for (const t of groupTransactions) {
      const amt = Number(t.amount) || 0;
      if (t.type === 'income' && t.wallet_id && map[t.wallet_id] !== undefined) {
        map[t.wallet_id] += amt;
      } else if (t.type === 'expense' && t.wallet_id && map[t.wallet_id] !== undefined) {
        map[t.wallet_id] -= amt;
      } else if (t.type === 'transfer') {
        if (t.wallet_id && map[t.wallet_id] !== undefined) map[t.wallet_id] -= amt;
        if (t.to_wallet_id && map[t.to_wallet_id] !== undefined) map[t.to_wallet_id] += amt;
      }
    }
    return map;
  }, [groupWallets, groupTransactions]);

  // Reminder otomatis satu kali per grup untuk hutang jatuh tempo (<= 3 hari) & transaksi rutin jatuh tempo
  const reminderCheckedRef = useRef(new Set());
  useEffect(() => {
    if (!state.initialized || !state.currentGroup) return;
    const today = getTodayDate();
    const checkKey = `${state.currentGroup}:${today}`;
    if (reminderCheckedRef.current.has(checkKey)) return;
    reminderCheckedRef.current.add(checkKey);

    const [ty, tm, td] = today.split('-').map(Number);
    const soonDate = new Date(ty, tm - 1, td + 3);
    const soonKey = `${soonDate.getFullYear()}-${String(soonDate.getMonth() + 1).padStart(2, '0')}-${String(soonDate.getDate()).padStart(2, '0')}`;

    groupDebts
      .filter(d => d.status !== 'settled' && d.due_date && d.due_date <= soonKey)
      .forEach(d => {
        const overdue = d.due_date < today;
        dispatch({
          type: 'ADD_NOTIFICATION',
          payload: {
            id: `rem_debt_${d.id}_${today}`,
            title: overdue ? '⏰ Hutang/Piutang Lewat Tempo' : '📅 Jatuh Tempo Mendekat',
            message: `${d.type === 'owe' ? 'Hutang ke' : 'Piutang dari'} ${d.person_name} jatuh tempo pada ${d.due_date}.`,
          },
        });
      });

    groupRecurring
      .filter(r => r.is_active !== false && r.next_run_date && r.next_run_date <= today)
      .forEach(r => {
        dispatch({
          type: 'ADD_NOTIFICATION',
          payload: {
            id: `rem_rec_${r.id}_${r.next_run_date}`,
            title: '🔁 Transaksi Rutin Jatuh Tempo',
            message: `"${r.description}" siap dicatat di menu Rutin.`,
          },
        });
      });
  }, [state.initialized, state.currentGroup, groupDebts, groupRecurring]);

  const month = getCurrentMonth();
  const monthTransactions = groupTransactions.filter(t => t.date?.startsWith(month));
  const totalIncome = monthTransactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = monthTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;
  const cumulativeBalance = groupTransactions.reduce((s, t) => {
    if (t.type === 'income') return s + (Number(t.amount) || 0);
    if (t.type === 'expense') return s - (Number(t.amount) || 0);
    return s;
  }, 0);

  const value = {
    state, dispatch, showToast, refresh: syncFromServer,
    currentGroup, currentUser, groupMembers, groupCategories,
    groupTransactions, groupBudgets, groupGoals, groupDebts,
    groupWallets, walletBalances, groupRecurring, groupSplitBills,
    monthTransactions, totalIncome, totalExpense, balance, cumulativeBalance,
    syncStatus: state.syncStatus,
    lastSyncTime: state.syncTimestamps[state.currentGroup] || null,
    queueSize: state.syncQueue?.length || 0,
    unreadNotifications: (state.notifications || []).filter(n => !n.read).length,
    storageMode: currentGroup?.storage_mode || 'local',
    currentMember: state.members?.find(m => m.group_id === state.currentGroup && m.user_id === state.currentUser),
    isAdmin: state.members?.some(m => m.group_id === state.currentGroup && m.user_id === state.currentUser && (m.role === 'owner' || m.role === 'admin')),
    isOwner: state.members?.some(m => m.group_id === state.currentGroup && m.user_id === state.currentUser && m.role === 'owner'),
    isOnline,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
