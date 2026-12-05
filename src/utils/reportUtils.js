import { formatCurrency, formatDate, formatDateShort, formatMonth, getCategoryColor } from './helpers.js';
import { exportTextFile } from '../services/nativeExport.js';

/**
 * Convert a Date object to local YYYY-MM-DD key without UTC shift.
 */
export const toDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/**
 * Parse a YYYY-MM-DD (or ISO) string into a local Date at 00:00:00.
 */
export const parseDateKey = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d, 0, 0, 0, 0);
};

/**
 * Inclusive day count between two YYYY-MM-DD strings.
 */
export const getDaysBetween = (startDate, endDate) => {
  const s = parseDateKey(startDate);
  const e = parseDateKey(endDate);
  if (!s || !e) return 1;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff + 1);
};

/**
 * Get startDate, endDate, daysCount, and Indonesian month label for YYYY-MM.
 */
export const getMonthBounds = (monthStr) => {
  const [y, m] = (monthStr || '').split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const last = new Date(y, m, 0);
  return {
    startDate: toDateKey(first),
    endDate: toDateKey(last),
    daysCount: last.getDate(),
    label: formatMonth(monthStr),
  };
};

/**
 * Shift a YYYY-MM string by delta months safely using day 1.
 */
export const shiftMonth = (monthStr, delta) => {
  const [y, m] = monthStr.split('-').map(Number);
  const shifted = new Date(y, m - 1 + delta, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`;
};

/**
 * Compute start/end date keys and display label for range presets.
 */
export const getPresetRange = (preset, transactions = []) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endDate = toDateKey(today);

  if (preset === '7d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { startDate: toDateKey(start), endDate, label: '7 Hari Terakhir' };
  }

  if (preset === '30d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return { startDate: toDateKey(start), endDate, label: '30 Hari Terakhir' };
  }

  if (preset === '3m') {
    const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
    return { startDate: toDateKey(start), endDate, label: '3 Bulan Terakhir' };
  }

  if (preset === '6m') {
    const start = new Date(today.getFullYear(), today.getMonth() - 5, 1);
    return { startDate: toDateKey(start), endDate, label: '6 Bulan Terakhir' };
  }

  if (preset === 'ytd') {
    const start = new Date(today.getFullYear(), 0, 1);
    return { startDate: toDateKey(start), endDate, label: `Tahun ${today.getFullYear()}` };
  }

  if (preset === 'all') {
    const validDates = transactions
      .map((t) => (typeof t.date === 'string' ? t.date.slice(0, 10) : ''))
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort();
    const firstMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const earliest = validDates.length > 0 ? validDates[0] : toDateKey(firstMonth);
    const latestTx = validDates.length > 0 ? validDates[validDates.length - 1] : endDate;
    const maxEnd = latestTx > endDate ? latestTx : endDate;
    return { startDate: earliest, endDate: maxEnd, label: 'Semua Periode' };
  }

  const fallbackStart = new Date(today.getFullYear(), today.getMonth(), 1);
  return { startDate: toDateKey(fallbackStart), endDate, label: 'Periode Kustom' };
};

/**
 * Get the immediately preceding period bounds for comparison.
 * Returns null for 'all' preset or invalid bounds.
 */
export const getPreviousPeriodBounds = (mode, monthStr, startDate, endDate, preset = null) => {
  if (mode === 'month') {
    const prevMonth = shiftMonth(monthStr, -1);
    const bounds = getMonthBounds(prevMonth);
    return {
      prevStart: bounds.startDate,
      prevEnd: bounds.endDate,
      prevLabel: bounds.label,
    };
  }

  if (preset === 'all') return null;

  const s = parseDateKey(startDate);
  const e = parseDateKey(endDate);
  if (!s || !e || s > e) return null;

  const daysCount = getDaysBetween(startDate, endDate);
  const prevEndDate = new Date(s);
  prevEndDate.setDate(prevEndDate.getDate() - 1);
  const prevStartDate = new Date(prevEndDate);
  prevStartDate.setDate(prevStartDate.getDate() - (daysCount - 1));

  return {
    prevStart: toDateKey(prevStartDate),
    prevEnd: toDateKey(prevEndDate),
    prevLabel: `${formatDateShort(toDateKey(prevStartDate))} – ${formatDateShort(toDateKey(prevEndDate))}`,
  };
};

/**
 * Compute opening balance from all transactions strictly before startDate.
 */
export const computeOpeningBalance = (allTransactions = [], { startDate, memberId = 'all' } = {}) => {
  if (!startDate) return { balance: 0, income: 0, expense: 0, count: 0 };

  let income = 0;
  let expense = 0;
  let count = 0;

  for (const t of allTransactions) {
    const txDate = typeof t.date === 'string' ? t.date.slice(0, 10) : '';
    if (!txDate || txDate >= startDate) continue;
    if (memberId && memberId !== 'all' && t.user_id !== memberId) continue;

    const amt = Number(t.amount) || 0;
    if (t.type === 'income') income += amt;
    else if (t.type === 'expense') expense += amt;
    else continue;
    count += 1;
  }

  return {
    balance: income - expense,
    income,
    expense,
    count,
  };
};

/**
 * Filter transactions by inclusive YYYY-MM-DD bounds and optional memberId.
 */
export const filterTransactions = (transactions = [], { startDate, endDate, memberId = 'all' } = {}) => {
  return transactions.filter((t) => {
    if (t.type === 'transfer') return false;
    const txDate = typeof t.date === 'string' ? t.date.slice(0, 10) : '';
    if (!txDate) return false;
    if (startDate && txDate < startDate) return false;
    if (endDate && txDate > endDate) return false;
    if (memberId && memberId !== 'all' && t.user_id !== memberId) return false;
    return true;
  });
};

/**
 * Compute executive KPI summary for a set of transactions and day span.
 */
export const computeSummary = (transactions = [], daysCount = 1) => {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const t of transactions) {
    const amt = Number(t.amount) || 0;
    if (t.type === 'income') {
      income += amt;
      incomeCount += 1;
    } else if (t.type === 'expense') {
      expense += amt;
      expenseCount += 1;
    }
  }

  const net = income - expense;
  const savingRate = income > 0 ? Math.round((net / income) * 100) : null;
  const safeDays = Math.max(1, daysCount || 1);

  return {
    income,
    expense,
    net,
    savingRate,
    incomeCount,
    expenseCount,
    totalCount: incomeCount + expenseCount,
    avgDailyExpense: Math.round(expense / safeDays),
    avgDailyIncome: Math.round(income / safeDays),
  };
};

const addTxToBucket = (bucket, tx) => {
  if (tx.type !== 'income' && tx.type !== 'expense') return;
  const amt = Number(tx.amount) || 0;
  if (tx.type === 'income') bucket.income += amt;
  else bucket.expense += amt;
  bucket.net = bucket.income - bucket.expense;
  bucket.count += 1;
};

const attachRunningBalances = (allGroupTransactions, buckets, trendStartDate, memberId) => {
  const openingBalance = trendStartDate
    ? computeOpeningBalance(allGroupTransactions, { startDate: trendStartDate, memberId }).balance
    : 0;

  let running = openingBalance;
  const enriched = buckets.map((b) => {
    running += b.net;
    return { ...b, runningBalance: running };
  });

  return {
    buckets: enriched,
    openingBalance,
    closingBalance: running,
  };
};

/**
 * Build chart & table trend buckets based on mode, chartView, and date span.
 */
export const buildTrendBuckets = (
  allGroupTransactions = [],
  filteredTransactions = [],
  { mode = 'month', monthStr, startDate, endDate, chartView = 'period', memberId = 'all' } = {}
) => {
  // 6-month trend ending on selected monthStr
  if (mode === 'month' && chartView === 'six_months') {
    const buckets = [];
    const bucketMap = new Map();
    for (let i = 5; i >= 0; i -= 1) {
      const mKey = shiftMonth(monthStr, -i);
      const [y, m] = mKey.split('-').map(Number);
      const d = new Date(y, m - 1, 1);
      const bucket = {
        key: mKey,
        monthKey: mKey,
        label: d.toLocaleDateString('id-ID', { month: 'short' }),
        fullLabel: d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
        income: 0,
        expense: 0,
        net: 0,
        count: 0,
      };
      buckets.push(bucket);
      bucketMap.set(mKey, bucket);
    }

    const firstKey = buckets[0]?.key;
    const lastKey = buckets[buckets.length - 1]?.key;
    for (const tx of allGroupTransactions) {
      if (memberId && memberId !== 'all' && tx.user_id !== memberId) continue;
      const mKey = typeof tx.date === 'string' ? tx.date.slice(0, 7) : '';
      if (!mKey || mKey < firstKey || mKey > lastKey) continue;
      const b = bucketMap.get(mKey);
      if (b) addTxToBucket(b, tx);
    }

    const trendStartDate = buckets[0]?.monthKey ? `${buckets[0].monthKey}-01` : null;
    return {
      granularity: 'month',
      ...attachRunningBalances(allGroupTransactions, buckets, trendStartDate, memberId),
    };
  }

  // Daily buckets for a single month
  if (mode === 'month') {
    const [y, m] = monthStr.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const buckets = [];
    const bucketMap = new Map();

    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${monthStr}-${String(day).padStart(2, '0')}`;
      const d = new Date(y, m - 1, day);
      const bucket = {
        key,
        label: String(day),
        fullLabel: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
        income: 0,
        expense: 0,
        net: 0,
        count: 0,
      };
      buckets.push(bucket);
      bucketMap.set(key, bucket);
    }

    for (const tx of filteredTransactions) {
      const key = typeof tx.date === 'string' ? tx.date.slice(0, 10) : '';
      const b = bucketMap.get(key);
      if (b) addTxToBucket(b, tx);
    }

    const trendStartDate = startDate || `${monthStr}-01`;
    return {
      granularity: 'day',
      ...attachRunningBalances(allGroupTransactions, buckets, trendStartDate, memberId),
    };
  }

  // Range mode: choose day / week / month automatically
  const s = parseDateKey(startDate);
  const e = parseDateKey(endDate);
  if (!s || !e || s > e) {
    return { granularity: 'day', buckets: [], openingBalance: 0, closingBalance: 0 };
  }

  const daysCount = getDaysBetween(startDate, endDate);

  if (daysCount <= 31) {
    const buckets = [];
    const bucketMap = new Map();
    const cursor = new Date(s);
    while (cursor <= e) {
      const key = toDateKey(cursor);
      const bucket = {
        key,
        label: cursor.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        fullLabel: cursor.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
        income: 0,
        expense: 0,
        net: 0,
        count: 0,
      };
      buckets.push(bucket);
      bucketMap.set(key, bucket);
      cursor.setDate(cursor.getDate() + 1);
    }
    for (const tx of filteredTransactions) {
      const key = typeof tx.date === 'string' ? tx.date.slice(0, 10) : '';
      const b = bucketMap.get(key);
      if (b) addTxToBucket(b, tx);
    }
    return {
      granularity: 'day',
      ...attachRunningBalances(allGroupTransactions, buckets, startDate, memberId),
    };
  }

  if (daysCount <= 92) {
    const buckets = [];
    const cursor = new Date(s);
    while (cursor <= e) {
      const weekStart = new Date(cursor);
      const weekEnd = new Date(cursor);
      weekEnd.setDate(weekEnd.getDate() + 6);
      if (weekEnd > e) weekEnd.setTime(e.getTime());

      const startKey = toDateKey(weekStart);
      const endKey = toDateKey(weekEnd);
      const shortStart = weekStart.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      const shortEnd = weekEnd.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      buckets.push({
        key: `${startKey}_${endKey}`,
        startKey,
        endKey,
        label: startKey === endKey ? shortStart : `${shortStart}–${shortEnd}`,
        fullLabel: startKey === endKey ? formatDate(startKey) : `${formatDateShort(startKey)} – ${formatDate(endKey)}`,
        income: 0,
        expense: 0,
        net: 0,
        count: 0,
      });
      cursor.setDate(cursor.getDate() + 7);
    }

    for (const tx of filteredTransactions) {
      const txKey = typeof tx.date === 'string' ? tx.date.slice(0, 10) : '';
      const b = buckets.find((w) => txKey >= w.startKey && txKey <= w.endKey);
      if (b) addTxToBucket(b, tx);
    }

    return {
      granularity: 'week',
      ...attachRunningBalances(allGroupTransactions, buckets, startDate, memberId),
    };
  }

  // > 92 days -> monthly buckets
  const buckets = [];
  const bucketMap = new Map();
  const cursor = new Date(s.getFullYear(), s.getMonth(), 1);
  const endMonth = new Date(e.getFullYear(), e.getMonth(), 1);

  while (cursor <= endMonth) {
    const mKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    const bucket = {
      key: mKey,
      monthKey: mKey,
      label: cursor.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
      fullLabel: cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
      income: 0,
      expense: 0,
      net: 0,
      count: 0,
    };
    buckets.push(bucket);
    bucketMap.set(mKey, bucket);
    cursor.setMonth(cursor.getMonth() + 1);
  }

  for (const tx of filteredTransactions) {
    const mKey = typeof tx.date === 'string' ? tx.date.slice(0, 7) : '';
    const b = bucketMap.get(mKey);
    if (b) addTxToBucket(b, tx);
  }

  return {
    granularity: 'month',
    ...attachRunningBalances(allGroupTransactions, buckets, startDate, memberId),
  };
};

/**
 * Group transactions by category for either 'expense' or 'income', with optional budget comparison.
 */
export const buildCategoryBreakdown = (
  transactions = [],
  categories = [],
  type = 'expense',
  monthBudgetsMap = null
) => {
  const map = new Map();
  let total = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const cat = categories.find((c) => c.id === tx.category_id);
    const id = cat?.id || 'uncategorized';
    const name = cat?.name || 'Lainnya';
    const icon = cat?.icon || '📌';
    const color = cat?.color || getCategoryColor(name);
    const amt = Number(tx.amount) || 0;

    total += amt;

    if (!map.has(id)) {
      const budgetAmount = monthBudgetsMap && cat?.id ? (monthBudgetsMap.get(cat.id) ?? null) : null;
      map.set(id, {
        id,
        name,
        icon,
        color,
        amount: 0,
        count: 0,
        avgAmount: 0,
        pct: 0,
        budgetAmount,
        budgetPct: null,
        transactions: [],
      });
    }

    const entry = map.get(id);
    entry.amount += amt;
    entry.count += 1;
    entry.transactions.push(tx);
  }

  const list = Array.from(map.values()).map((item) => {
    const sortedTxs = [...item.transactions].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return {
      ...item,
      avgAmount: item.count > 0 ? Math.round(item.amount / item.count) : 0,
      pct: total > 0 ? Math.round((item.amount / total) * 100) : 0,
      budgetPct: item.budgetAmount && item.budgetAmount > 0 ? Math.round((item.amount / item.budgetAmount) * 100) : null,
      transactions: sortedTxs,
    };
  });

  return list.sort((a, b) => b.amount - a.amount);
};

/**
 * Aggregate income, expense, net, and share per member.
 */
export const buildMemberBreakdown = (transactions = [], groupMembers = [], users = []) => {
  const map = new Map();
  let totalExpense = 0;

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    const userId = tx.user_id || 'unknown';
    const member = groupMembers.find((m) => m.user_id === userId);
    const user = users.find((u) => u.id === userId);
    const name = member?.nickname || user?.name || 'Anggota';
    const amt = Number(tx.amount) || 0;

    if (!map.has(userId)) {
      map.set(userId, {
        userId,
        name,
        income: 0,
        expense: 0,
        net: 0,
        count: 0,
        expensePct: 0,
        transactions: [],
      });
    }

    const entry = map.get(userId);
    if (tx.type === 'income') entry.income += amt;
    else if (tx.type === 'expense') {
      entry.expense += amt;
      totalExpense += amt;
    }
    entry.net = entry.income - entry.expense;
    entry.count += 1;
    entry.transactions.push(tx);
  }

  return Array.from(map.values())
    .map((m) => ({
      ...m,
      expensePct: totalExpense > 0 ? Math.round((m.expense / totalExpense) * 100) : 0,
    }))
    .sort((a, b) => b.expense - a.expense || b.income - a.income);
};

/**
 * Compact IDR axis formatter for Chart.js ticks (supports negative values).
 */
export const formatCompactIdr = (value) => {
  const num = Number(value) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) {
    const v = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}Rp ${v}M`;
  }
  if (abs >= 1_000_000) {
    const v = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}Rp ${v}jt`;
  }
  if (abs >= 1_000) {
    const v = Math.round(abs / 1_000);
    return `${sign}Rp ${v}rb`;
  }
  return `${sign}Rp ${abs}`;
};

const escapeCsv = (val) => {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Build and download a UTF-8 CSV financial report with summary header and transaction rows.
 */
export const exportReportCsv = async ({
  transactions = [],
  categories = [],
  groupMembers = [],
  users = [],
  summary,
  openingBalance = 0,
  closingBalance,
  periodLabel = '',
  filename = 'laporan-keuangan.csv',
}) => {
  const finalClosing = closingBalance !== undefined ? closingBalance : openingBalance + (summary?.net || 0);
  const lines = [
    ['Laporan Keuangan', periodLabel].map(escapeCsv).join(','),
    ['Saldo Awal (Bawaan)', formatCurrency(openingBalance)].map(escapeCsv).join(','),
    ['Total Pemasukan', formatCurrency(summary?.income || 0)].map(escapeCsv).join(','),
    ['Total Pengeluaran', formatCurrency(summary?.expense || 0)].map(escapeCsv).join(','),
    ['Arus Kas Bersih', formatCurrency(summary?.net || 0)].map(escapeCsv).join(','),
    ['Saldo Akhir', formatCurrency(finalClosing)].map(escapeCsv).join(','),
    ['Jumlah Transaksi', summary?.totalCount || transactions.length].map(escapeCsv).join(','),
    '',
    ['Tanggal', 'Tipe', 'Kategori', 'Deskripsi', 'Anggota', 'Nominal'].map(escapeCsv).join(','),
  ];

  const sorted = [...transactions].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  for (const tx of sorted) {
    const cat = categories.find((c) => c.id === tx.category_id);
    const member = groupMembers.find((m) => m.user_id === tx.user_id);
    const user = users.find((u) => u.id === tx.user_id);
    const memberName = member?.nickname || user?.name || 'Anggota';
    const typeLabel = tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran';
    const row = [
      (tx.date || '').slice(0, 10),
      typeLabel,
      cat?.name || 'Lainnya',
      tx.description || '-',
      memberName,
      Number(tx.amount) || 0,
    ];
    lines.push(row.map(escapeCsv).join(','));
  }

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  return exportTextFile({
    filename,
    mimeType: 'text/csv;charset=utf-8',
    content: csvContent,
  });
};

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Build a self-contained printable HTML document for Android native Print/PDF export.
 */
export const buildReportPrintHtml = ({
  groupName = 'Dompet Bersama',
  periodLabel = '',
  openingBalance = 0,
  summary,
  closingBalance,
  categoryBreakdown = [],
  transactions = [],
  categories = [],
  groupMembers = [],
  users = [],
}) => {
  const net = summary?.net || 0;
  const finalClosing = closingBalance !== undefined ? closingBalance : openingBalance + net;
  const sortedTxs = [...transactions].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const categoryRowsHtml = categoryBreakdown
    .map(
      (c) => `
      <tr>
        <td>${escapeHtml(c.name)}</td>
        <td class="num">${c.count}</td>
        <td class="num">${escapeHtml(formatCurrency(c.amount))}</td>
        <td class="num">${c.pct}%</td>
      </tr>`
    )
    .join('');

  const txRowsHtml = sortedTxs
    .map((tx) => {
      const cat = categories.find((c) => c.id === tx.category_id);
      const member = groupMembers.find((m) => m.user_id === tx.user_id);
      const user = users.find((u) => u.id === tx.user_id);
      const memberName = member?.nickname || user?.name || 'Anggota';
      const isIncome = tx.type === 'income';
      return `
      <tr>
        <td>${escapeHtml((tx.date || '').slice(0, 10))}</td>
        <td>${escapeHtml(tx.description || cat?.name || '-')}</td>
        <td>${escapeHtml(cat?.name || 'Lainnya')}</td>
        <td>${escapeHtml(memberName)}</td>
        <td class="num ${isIncome ? 'in' : 'out'}">${isIncome ? '+' : '-'}${escapeHtml(formatCurrency(tx.amount))}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Keuangan — ${escapeHtml(groupName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f1715; background: #fff; margin: 0; padding: 24px; font-size: 12px; line-height: 1.5; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .sub { color: #44514d; margin: 0 0 18px; font-size: 13px; }
    .grid { display: table; width: 100%; border-collapse: separate; border-spacing: 8px 0; margin: 0 -8px 18px; }
    .box { display: table-cell; width: 25%; border: 1px solid #d5dcd7; border-radius: 8px; padding: 10px 12px; background: #f8faf9; vertical-align: top; }
    .box.closing { border-color: #0d7a5f; background: #eef7f4; }
    .box-label { font-size: 10px; text-transform: uppercase; letter-spacing: .04em; color: #44514d; font-weight: 700; }
    .box-val { font-size: 14px; font-weight: 800; margin-top: 4px; }
    h2 { font-size: 14px; margin: 20px 0 8px; border-bottom: 2px solid #0d7a5f; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border-bottom: 1px solid #e2e8e4; padding: 7px 6px; text-align: left; }
    th { font-size: 10px; text-transform: uppercase; color: #44514d; background: #f4f5f2; }
    th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; }
    .in { color: #0d7a5f; font-weight: 700; }
    .out { color: #be123c; font-weight: 700; }
    .footer { margin-top: 24px; font-size: 10px; color: #64748b; text-align: right; }
  </style>
</head>
<body>
  <h1>Laporan Keuangan — ${escapeHtml(groupName)}</h1>
  <p class="sub">Periode: ${escapeHtml(periodLabel)} · ${summary?.totalCount || sortedTxs.length} transaksi</p>

  <div class="grid">
    <div class="box">
      <div class="box-label">Saldo Awal</div>
      <div class="box-val">${escapeHtml(formatCurrency(openingBalance))}</div>
    </div>
    <div class="box">
      <div class="box-label">+ Pemasukan</div>
      <div class="box-val in">${escapeHtml(formatCurrency(summary?.income || 0))}</div>
    </div>
    <div class="box">
      <div class="box-label">− Pengeluaran</div>
      <div class="box-val out">${escapeHtml(formatCurrency(summary?.expense || 0))}</div>
    </div>
    <div class="box closing">
      <div class="box-label">= Saldo Akhir</div>
      <div class="box-val">${escapeHtml(formatCurrency(finalClosing))}</div>
    </div>
  </div>

  ${categoryBreakdown.length > 0 ? `
  <h2>Ringkasan Kategori</h2>
  <table>
    <thead>
      <tr><th>Kategori</th><th class="num">Trx</th><th class="num">Nominal</th><th class="num">Porsi</th></tr>
    </thead>
    <tbody>${categoryRowsHtml}</tbody>
  </table>` : ''}

  <h2>Rincian Transaksi</h2>
  ${sortedTxs.length === 0 ? '<p>Tidak ada transaksi pada periode ini.</p>' : `
  <table>
    <thead>
      <tr><th>Tanggal</th><th>Deskripsi</th><th>Kategori</th><th>Anggota</th><th class="num">Nominal</th></tr>
    </thead>
    <tbody>${txRowsHtml}</tbody>
  </table>`}

  <div class="footer">Dicetak dari Dompet Bersama · ${escapeHtml(new Date().toLocaleString('id-ID'))}</div>
</body>
</html>`;
};

/**
 * Format a clean WhatsApp summary message for a financial report period.
 */
export const formatReportWhatsappText = ({
  groupName = 'Dompet Bersama',
  periodLabel = '',
  openingBalance = 0,
  summary,
  closingBalance,
  topCategories = [],
}) => {
  const net = summary?.net || 0;
  const finalClosing = closingBalance !== undefined ? closingBalance : openingBalance + net;
  const lines = [
    `*Laporan Keuangan — ${groupName}*`,
    `Periode: ${periodLabel}`,
    '',
    `• Saldo Awal: ${formatCurrency(openingBalance)}`,
    `• Pemasukan: +${formatCurrency(summary?.income || 0)} (${summary?.incomeCount || 0} trx)`,
    `• Pengeluaran: -${formatCurrency(summary?.expense || 0)} (${summary?.expenseCount || 0} trx)`,
    `• Arus Kas Bersih: ${net >= 0 ? '+' : '-'}${formatCurrency(Math.abs(net))}`,
    `• *Saldo Akhir: ${formatCurrency(finalClosing)}*`,
  ];

  if (topCategories.length > 0) {
    lines.push('', '*Top Pengeluaran:*');
    topCategories.slice(0, 5).forEach((cat, idx) => {
      lines.push(`${idx + 1}. ${cat.icon || ''} ${cat.name}: ${formatCurrency(cat.amount)} (${cat.pct}%)`);
    });
  }

  return lines.join('\n');
};
