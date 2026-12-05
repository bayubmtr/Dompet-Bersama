import { useMemo, useState } from 'react';
import { useApp } from '../context/appContext.js';
import {
  formatCurrency,
  formatDateShort,
  formatMonth,
  getCurrentMonth,
  getInitials,
  getAvatarColor,
  percentChange,
} from '../utils/helpers.js';
import {
  getMonthBounds,
  shiftMonth,
  getPresetRange,
  getPreviousPeriodBounds,
  getDaysBetween,
  filterTransactions,
  computeOpeningBalance,
  computeSummary,
  buildTrendBuckets,
  buildCategoryBreakdown,
  buildMemberBreakdown,
  formatCompactIdr,
  exportReportCsv,
  formatReportWhatsappText,
  buildReportPrintHtml,
} from '../utils/reportUtils.js';
import { printHtmlDocument } from '../services/nativeExport.js';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronUp,
  Users,
  Filter,
  BarChart3,
  Table2,
  Receipt,
  ArrowUpDown,
  Share2,
  Printer,
} from 'lucide-react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

const RANGE_PRESETS = [
  { id: '7d', label: '7 Hari' },
  { id: '30d', label: '30 Hari' },
  { id: '3m', label: '3 Bulan' },
  { id: '6m', label: '6 Bulan' },
  { id: 'ytd', label: 'Tahun Ini' },
  { id: 'all', label: 'Semua' },
  { id: 'custom', label: 'Kustom' },
];

const PAGE_SIZE = 10;

export default function Reports() {
  const {
    groupTransactions,
    groupCategories,
    groupMembers,
    groupBudgets,
    currentGroup,
    state,
    showToast,
  } = useApp();

  const currentMonth = getCurrentMonth();
  const initialRange = useMemo(() => getPresetRange('30d', groupTransactions), [groupTransactions]);

  // Filter state
  const [mode, setMode] = useState('month'); // 'month' | 'range'
  const [monthStr, setMonthStr] = useState(currentMonth);
  const [preset, setPreset] = useState('30d');
  const [customStart, setCustomStart] = useState(initialRange.startDate);
  const [customEnd, setCustomEnd] = useState(initialRange.endDate);
  const [memberId, setMemberId] = useState('all');

  // View state
  const [chartView, setChartView] = useState('period'); // 'period' | 'six_months'
  const [trendDisplay, setTrendDisplay] = useState('chart'); // 'chart' | 'table'
  const [catType, setCatType] = useState('expense'); // 'expense' | 'income'
  const [expandedCatId, setExpandedCatId] = useState(null);
  const [txTypeFilter, setTxTypeFilter] = useState('all'); // 'all' | 'expense' | 'income'
  const [txSort, setTxSort] = useState('newest'); // 'newest' | 'amount_desc' | 'oldest'
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const users = useMemo(() => state.users || [], [state.users]);

  // Resolve member display list
  const memberOptions = useMemo(() => {
    return groupMembers.map((m) => {
      const user = users.find((u) => u.id === m.user_id);
      return {
        userId: m.user_id,
        name: m.nickname || user?.name || 'Anggota',
      };
    });
  }, [groupMembers, users]);

  const getMemberName = (uid) => {
    const m = groupMembers.find((gm) => gm.user_id === uid);
    const u = users.find((usr) => usr.id === uid);
    return m?.nickname || u?.name || 'Anggota';
  };

  // Active period bounds
  const hasSwappedCustomRange = mode === 'range' && preset === 'custom' && customStart && customEnd && customStart > customEnd;

  const periodInfo = useMemo(() => {
    if (mode === 'month') {
      const b = getMonthBounds(monthStr);
      return {
        startDate: b.startDate,
        endDate: b.endDate,
        daysCount: b.daysCount,
        label: b.label,
        shortRange: `${formatDateShort(b.startDate)} – ${formatDateShort(b.endDate)}`,
      };
    }

    if (preset !== 'custom') {
      const r = getPresetRange(preset, groupTransactions);
      return {
        startDate: r.startDate,
        endDate: r.endDate,
        daysCount: getDaysBetween(r.startDate, r.endDate),
        label: r.label,
        shortRange: `${formatDateShort(r.startDate)} – ${formatDateShort(r.endDate)}`,
      };
    }

    const s = customStart && customEnd && customStart > customEnd ? customEnd : customStart;
    const e = customStart && customEnd && customStart > customEnd ? customStart : customEnd;
    return {
      startDate: s,
      endDate: e,
      daysCount: getDaysBetween(s, e),
      label: `${formatDateShort(s)} – ${formatDateShort(e)}`,
      shortRange: `${formatDateShort(s)} – ${formatDateShort(e)}`,
    };
  }, [mode, monthStr, preset, customStart, customEnd, groupTransactions]);

  // Filtered transactions for active period (+ member filter)
  const filteredTxs = useMemo(() => {
    return filterTransactions(groupTransactions, {
      startDate: periodInfo.startDate,
      endDate: periodInfo.endDate,
      memberId,
    });
  }, [groupTransactions, periodInfo.startDate, periodInfo.endDate, memberId]);

  // Unfiltered by member (for member breakdown card so user sees all members in the period)
  const periodAllMemberTxs = useMemo(() => {
    return filterTransactions(groupTransactions, {
      startDate: periodInfo.startDate,
      endDate: periodInfo.endDate,
      memberId: 'all',
    });
  }, [groupTransactions, periodInfo.startDate, periodInfo.endDate]);

  // Previous period comparison
  const prevBounds = useMemo(() => {
    return getPreviousPeriodBounds(
      mode,
      monthStr,
      periodInfo.startDate,
      periodInfo.endDate,
      mode === 'range' ? preset : null
    );
  }, [mode, monthStr, periodInfo.startDate, periodInfo.endDate, preset]);

  const prevTxs = useMemo(() => {
    if (!prevBounds) return [];
    return filterTransactions(groupTransactions, {
      startDate: prevBounds.prevStart,
      endDate: prevBounds.prevEnd,
      memberId,
    });
  }, [groupTransactions, prevBounds, memberId]);

  const summary = useMemo(
    () => computeSummary(filteredTxs, periodInfo.daysCount),
    [filteredTxs, periodInfo.daysCount]
  );

  const openingInfo = useMemo(
    () => computeOpeningBalance(groupTransactions, { startDate: periodInfo.startDate, memberId }),
    [groupTransactions, periodInfo.startDate, memberId]
  );

  const closingBalance = openingInfo.balance + summary.net;

  const prevSummary = useMemo(
    () => (prevBounds ? computeSummary(prevTxs, periodInfo.daysCount) : null),
    [prevBounds, prevTxs, periodInfo.daysCount]
  );

  const incomeDelta = prevSummary && prevSummary.income > 0 ? percentChange(summary.income, prevSummary.income) : null;
  const expenseDelta = prevSummary && prevSummary.expense > 0 ? percentChange(summary.expense, prevSummary.expense) : null;

  // Trend buckets (Chart + Table)
  const trendData = useMemo(() => {
    return buildTrendBuckets(groupTransactions, filteredTxs, {
      mode,
      monthStr,
      startDate: periodInfo.startDate,
      endDate: periodInfo.endDate,
      chartView,
      memberId,
    });
  }, [groupTransactions, filteredTxs, mode, monthStr, periodInfo.startDate, periodInfo.endDate, chartView, memberId]);

  const trendTotals = useMemo(() => {
    return trendData.buckets.reduce(
      (acc, b) => ({
        income: acc.income + b.income,
        expense: acc.expense + b.expense,
        net: acc.net + b.net,
        count: acc.count + b.count,
      }),
      { income: 0, expense: 0, net: 0, count: 0 }
    );
  }, [trendData.buckets]);

  // Month budgets map for category budget comparison in month mode
  const monthBudgetsMap = useMemo(() => {
    if (mode !== 'month') return null;
    const map = new Map();
    groupBudgets
      .filter((b) => b.month === monthStr)
      .forEach((b) => map.set(b.category_id, Number(b.amount) || 0));
    return map;
  }, [mode, groupBudgets, monthStr]);

  // Category breakdown
  const categoryBreakdown = useMemo(() => {
    return buildCategoryBreakdown(filteredTxs, groupCategories, catType, catType === 'expense' ? monthBudgetsMap : null);
  }, [filteredTxs, groupCategories, catType, monthBudgetsMap]);

  const categoryTotal = useMemo(
    () => categoryBreakdown.reduce((s, c) => s + c.amount, 0),
    [categoryBreakdown]
  );

  // Member breakdown (shows all members in period so user can click to filter)
  const memberBreakdown = useMemo(() => {
    return buildMemberBreakdown(periodAllMemberTxs, groupMembers, users);
  }, [periodAllMemberTxs, groupMembers, users]);

  // Detailed transaction list
  const detailedTransactions = useMemo(() => {
    let list = filteredTxs;
    if (txTypeFilter !== 'all') {
      list = list.filter((t) => t.type === txTypeFilter);
    }
    const copy = [...list];
    if (txSort === 'amount_desc') {
      copy.sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0));
    } else if (txSort === 'oldest') {
      copy.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    } else {
      copy.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }
    return copy;
  }, [filteredTxs, txTypeFilter, txSort]);

  const visibleTransactions = detailedTransactions.slice(0, visibleCount);

  // Handlers
  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setExpandedCatId(null);
    setVisibleCount(PAGE_SIZE);
  };

  const handleMonthChange = (nextMonth) => {
    if (!nextMonth) return;
    setMonthStr(nextMonth);
    setExpandedCatId(null);
    setVisibleCount(PAGE_SIZE);
  };

  const handlePresetSelect = (nextPreset) => {
    setPreset(nextPreset);
    if (nextPreset !== 'custom') {
      const r = getPresetRange(nextPreset, groupTransactions);
      setCustomStart(r.startDate);
      setCustomEnd(r.endDate);
    }
    setExpandedCatId(null);
    setVisibleCount(PAGE_SIZE);
  };

  const handleMemberSelect = (nextMemberId) => {
    setMemberId(nextMemberId);
    setExpandedCatId(null);
    setVisibleCount(PAGE_SIZE);
  };

  const handleBucketRowClick = (bucket) => {
    if (!bucket.monthKey) return;
    setMode('month');
    setMonthStr(bucket.monthKey);
    setChartView('period');
    setExpandedCatId(null);
    setVisibleCount(PAGE_SIZE);
  };

  const handleExportCsv = async () => {
    if (filteredTxs.length === 0) {
      showToast('Tidak ada transaksi untuk diekspor pada periode ini', 'error');
      return;
    }
    const safeGroup = (currentGroup?.name || 'dompet-bersama').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const fileKey = mode === 'month' ? monthStr : `${periodInfo.startDate}_sd_${periodInfo.endDate}`;
    try {
      const res = await exportReportCsv({
        transactions: filteredTxs,
        categories: groupCategories,
        groupMembers,
        users,
        summary,
        openingBalance: openingInfo.balance,
        closingBalance,
        periodLabel: `${currentGroup?.name || 'Grup'} (${periodInfo.label})`,
        filename: `laporan-${safeGroup}-${fileKey}.csv`,
      });
      if (res?.platform === 'android') {
        showToast(res.savedToDownloads ? 'CSV tersimpan di Download & siap dibagikan' : 'CSV siap disimpan / dibagikan');
      } else {
        showToast('Laporan CSV berhasil diunduh');
      }
    } catch (error) {
      console.error('CSV export error:', error);
      showToast('Gagal mengekspor laporan CSV', 'error');
    }
  };

  const handleShareWhatsapp = () => {
    const expenseTop = buildCategoryBreakdown(filteredTxs, groupCategories, 'expense', null);
    const text = formatReportWhatsappText({
      groupName: currentGroup?.name || 'Dompet Bersama',
      periodLabel: periodInfo.label,
      openingBalance: openingInfo.balance,
      summary,
      closingBalance,
      topCategories: expenseTop,
    });
    navigator.clipboard?.writeText(text).catch(() => {});
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
    showToast('Ringkasan disalin & membuka WhatsApp');
  };

  const handlePrintPdf = async () => {
    try {
      const html = buildReportPrintHtml({
        groupName: currentGroup?.name || 'Dompet Bersama',
        periodLabel: periodInfo.label,
        openingBalance: openingInfo.balance,
        summary,
        closingBalance,
        trendData,
        categoryBreakdown,
        memberBreakdown,
        transactions: filteredTxs,
        categories: groupCategories,
        groupMembers,
        users,
      });
      await printHtmlDocument({
        title: `Laporan ${currentGroup?.name || 'Dompet Bersama'} (${periodInfo.label})`,
        html,
      });
    } catch (error) {
      console.error('PDF print error:', error);
      showToast('Gagal membuka dialog cetak PDF', 'error');
    }
  };

  // Chart.js data & options
  const barData = {
    labels: trendData.buckets.map((b) => b.label),
    datasets: [
      {
        label: 'Pemasukan',
        data: trendData.buckets.map((b) => b.income),
        backgroundColor: '#10b981',
        borderRadius: 5,
        barPercentage: 0.72,
      },
      {
        label: 'Pengeluaran',
        data: trendData.buckets.map((b) => b.expense),
        backgroundColor: '#ef4444',
        borderRadius: 5,
        barPercentage: 0.72,
      },
    ],
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#a1a1aa',
          font: { size: 11 },
          padding: 14,
          usePointStyle: true,
          pointStyle: 'circle',
        },
      },
      tooltip: {
        backgroundColor: '#1a1a25',
        titleColor: '#ffffff',
        bodyColor: '#d4d4d8',
        footerColor: '#a5b4fc',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
        cornerRadius: 10,
        padding: 12,
        callbacks: {
          title: (items) => {
            const idx = items?.[0]?.dataIndex;
            return trendData.buckets[idx]?.fullLabel || items?.[0]?.label || '';
          },
          label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`,
          afterBody: (items) => {
            const idx = items?.[0]?.dataIndex;
            const b = trendData.buckets[idx];
            if (!b) return [];
            const prefix = b.net >= 0 ? '+' : '-';
            return [`Selisih: ${prefix}${formatCurrency(Math.abs(b.net))} (${b.count} trx)`];
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: '#71717a',
          font: { size: 10 },
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: trendData.granularity === 'day' ? 10 : 12,
        },
      },
      y: {
        grid: { color: 'rgba(255,255,255,0.06)' },
        ticks: {
          color: '#71717a',
          font: { size: 10 },
          callback: (v) => formatCompactIdr(v),
        },
      },
    },
  };

  const donutData = {
    labels: categoryBreakdown.map((c) => c.name),
    datasets: [
      {
        data: categoryBreakdown.map((c) => c.amount),
        backgroundColor: categoryBreakdown.map((c) => c.color),
        borderWidth: 0,
        spacing: 2,
        borderRadius: 4,
      },
    ],
  };

  const donutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1a1a25',
        titleColor: '#ffffff',
        bodyColor: '#d4d4d8',
        borderColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
        cornerRadius: 8,
        padding: 10,
        callbacks: {
          label: (ctx) => {
            const item = categoryBreakdown[ctx.dataIndex];
            return ` ${formatCurrency(ctx.parsed)} (${item?.pct || 0}%)`;
          },
        },
      },
    },
  };

  const trendTitle =
    mode === 'month'
      ? chartView === 'six_months'
        ? `Trend 6 Bulan (s/d ${formatMonth(monthStr)})`
        : `Arus Kas Harian · ${formatMonth(monthStr)}`
      : `Arus Kas (${
          trendData.granularity === 'day'
            ? 'Harian'
            : trendData.granularity === 'week'
            ? 'Mingguan'
            : 'Bulanan'
        })`;

  const savingBadge =
    summary.savingRate === null
      ? { text: 'Belum ada pemasukan', cls: 'badge-secondary' }
      : summary.savingRate >= 20
      ? { text: 'Sehat', cls: 'badge-success' }
      : summary.savingRate >= 0
      ? { text: 'Cukup', cls: 'badge-info' }
      : { text: 'Defisit', cls: 'badge-danger' };

  return (
    <div>
      {/* Header */}
      <div className="report-header">
        <div>
          <div className="page-title">Laporan Keuangan</div>
          <div className="page-subtitle">
            {currentGroup?.name ? `${currentGroup.name} · ` : ''}
            {periodInfo.label}
          </div>
        </div>
        <div className="report-export-actions no-print">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleShareWhatsapp}>
            <Share2 size={15} /> Share WA
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrintPdf}>
            <Printer size={15} /> PDF
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
            <Download size={15} /> CSV
          </button>
        </div>
      </div>

      {/* Period & Member Filter Card */}
      <div className="card mb-20 animate-in report-filter-card no-print">
        <div className="toggle-group" role="tablist" aria-label="Mode Periode">
          <button
            type="button"
            className={mode === 'month' ? 'active' : ''}
            onClick={() => handleModeChange('month')}
          >
            Per Bulan
          </button>
          <button
            type="button"
            className={mode === 'range' ? 'active' : ''}
            onClick={() => handleModeChange('range')}
          >
            Rentang Periode
          </button>
        </div>

        {mode === 'month' ? (
          <div className="report-month-nav">
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label="Bulan sebelumnya"
              onClick={() => handleMonthChange(shiftMonth(monthStr, -1))}
            >
              <ChevronLeft size={18} />
            </button>
            <div className="report-month-center">
              <span className="report-month-label">{formatMonth(monthStr)}</span>
              <div className="report-month-input-row">
                <input
                  type="month"
                  className="report-native-input"
                  aria-label="Pilih bulan"
                  value={monthStr}
                  onChange={(e) => handleMonthChange(e.target.value)}
                />
                {monthStr !== currentMonth && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ padding: '4px 10px', fontSize: '.72rem' }}
                    onClick={() => handleMonthChange(currentMonth)}
                  >
                    Bulan Ini
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label="Bulan berikutnya"
              onClick={() => handleMonthChange(shiftMonth(monthStr, 1))}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="report-preset-chips">
              {RANGE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`filter-chip ${preset === p.id ? 'active' : ''}`}
                  onClick={() => handlePresetSelect(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {preset === 'custom' && (
              <div className="report-date-grid">
                <div>
                  <label className="form-label" htmlFor="report-start-date">Dari Tanggal</label>
                  <input
                    id="report-start-date"
                    type="date"
                    className="form-input"
                    value={customStart}
                    onChange={(e) => {
                      setCustomStart(e.target.value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                  />
                </div>
                <div>
                  <label className="form-label" htmlFor="report-end-date">Sampai Tanggal</label>
                  <input
                    id="report-end-date"
                    type="date"
                    className="form-input"
                    value={customEnd}
                    onChange={(e) => {
                      setCustomEnd(e.target.value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                  />
                </div>
              </div>
            )}

            {hasSwappedCustomRange && (
              <div className="text-xs text-warning">
                Tanggal mulai lebih besar dari tanggal akhir — rentang otomatis disesuaikan.
              </div>
            )}
          </div>
        )}

        <div className="report-meta-strip">
          <div className="report-period-pill">
            <Calendar size={13} />
            <span>{periodInfo.shortRange}</span>
            <span>·</span>
            <span>{periodInfo.daysCount} hari</span>
            <span>·</span>
            <span className="font-semibold text-primary">{summary.totalCount} transaksi</span>
          </div>

          <div className="report-member-select-wrap">
            <Filter size={14} className="text-muted" style={{ flexShrink: 0 }} />
            <select
              className="form-input"
              aria-label="Filter anggota"
              value={memberId}
              onChange={(e) => handleMemberSelect(e.target.value)}
            >
              <option value="all">Semua Anggota ({memberOptions.length})</option>
              {memberOptions.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Posisi Kas / Rekonsiliasi Saldo */}
      <div className="card mb-20 animate-in">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className="card-title">Posisi Kas (Rekonsiliasi Saldo)</span>
          <span className="text-xs text-muted">Saldo Awal + Pemasukan − Pengeluaran = Saldo Akhir</span>
        </div>
        <div className="report-reconcile-grid">
          <div className="report-reconcile-item">
            <span className="report-reconcile-label">Saldo Awal (Bawaan)</span>
            <span
              className={`report-reconcile-value ${
                openingInfo.balance > 0
                  ? 'text-success'
                  : openingInfo.balance < 0
                  ? 'text-danger'
                  : 'text-primary'
              }`}
            >
              {openingInfo.balance > 0 ? '+' : ''}
              {formatCurrency(openingInfo.balance)}
            </span>
            <span className="report-reconcile-sub">
              {openingInfo.count > 0
                ? `Dari ${openingInfo.count} trx sebelum ${formatDateShort(periodInfo.startDate)}`
                : 'Awal pencatatan'}
            </span>
          </div>

          <div className="report-reconcile-item">
            <span className="report-reconcile-label">+ Pemasukan</span>
            <span className="report-reconcile-value text-success">
              {formatCurrency(summary.income)}
            </span>
            <span className="report-reconcile-sub">{summary.incomeCount} transaksi periode ini</span>
          </div>

          <div className="report-reconcile-item">
            <span className="report-reconcile-label">− Pengeluaran</span>
            <span className="report-reconcile-value text-danger">
              {formatCurrency(summary.expense)}
            </span>
            <span className="report-reconcile-sub">{summary.expenseCount} transaksi periode ini</span>
          </div>

          <div className="report-reconcile-item closing">
            <span className="report-reconcile-label">= Saldo Akhir</span>
            <span
              className={`report-reconcile-value ${
                closingBalance >= 0 ? 'text-success' : 'text-danger'
              }`}
            >
              {closingBalance > 0 ? '+' : ''}
              {formatCurrency(closingBalance)}
            </span>
            <span className="report-reconcile-sub">
              {closingBalance >= 0 ? 'Sisa kas tersedia' : 'Defisit kas kumulatif'}
            </span>
          </div>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="report-kpi-grid">
        <div className="stat-card income animate-in">
          <div className="stat-label">Pemasukan</div>
          <div className="report-kpi-value text-success tabular-nums">
            {formatCurrency(summary.income)}
          </div>
          <div className="report-kpi-sub">{summary.incomeCount} transaksi</div>
          {incomeDelta !== null && incomeDelta !== 0 && (
            <div className={`stat-change ${incomeDelta > 0 ? 'up' : 'down'}`}>
              {incomeDelta > 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {incomeDelta > 0 ? '+' : ''}
              {incomeDelta}% vs lalu
            </div>
          )}
        </div>

        <div className="stat-card expense animate-in">
          <div className="stat-label">Pengeluaran</div>
          <div className="report-kpi-value text-danger tabular-nums">
            {formatCurrency(summary.expense)}
          </div>
          <div className="report-kpi-sub">
            Rata-rata {formatCurrency(summary.avgDailyExpense)}/hari
          </div>
          {expenseDelta !== null && expenseDelta !== 0 && (
            <div className={`stat-change ${expenseDelta > 0 ? 'down' : 'up'}`}>
              {expenseDelta > 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {expenseDelta > 0 ? '+' : ''}
              {expenseDelta}% vs lalu
            </div>
          )}
        </div>

        <div className="stat-card balance animate-in">
          <div className="stat-label">Arus Kas Bersih</div>
          <div
            className={`report-kpi-value tabular-nums ${
              summary.net >= 0 ? 'text-success' : 'text-danger'
            }`}
          >
            {summary.net > 0 ? '+' : ''}
            {formatCurrency(summary.net)}
          </div>
          <div className="report-kpi-sub">
            {summary.net >= 0 ? 'Surplus periode ini' : 'Defisit periode ini'}
          </div>
        </div>

        <div className="stat-card savings animate-in">
          <div className="stat-label">Rasio Tabungan</div>
          <div className="report-kpi-value text-warning tabular-nums">
            {summary.savingRate !== null ? `${summary.savingRate}%` : '—'}
          </div>
          <div style={{ marginTop: 6 }}>
            <span className={`badge ${savingBadge.cls}`}>{savingBadge.text}</span>
          </div>
        </div>
      </div>

      {/* Cashflow Trend & Period Summary Table */}
      <div className="card mb-20 animate-in">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <span className="card-title">{trendTitle}</span>
          <div className="report-card-controls">
            {mode === 'month' && (
              <div className="report-mini-toggle">
                <button
                  type="button"
                  className={chartView === 'period' ? 'active' : ''}
                  onClick={() => setChartView('period')}
                >
                  Harian
                </button>
                <button
                  type="button"
                  className={chartView === 'six_months' ? 'active' : ''}
                  onClick={() => setChartView('six_months')}
                >
                  6 Bulan
                </button>
              </div>
            )}
            <div className="report-mini-toggle">
              <button
                type="button"
                className={trendDisplay === 'chart' ? 'active' : ''}
                onClick={() => setTrendDisplay('chart')}
              >
                <BarChart3 size={13} /> Grafik
              </button>
              <button
                type="button"
                className={trendDisplay === 'table' ? 'active' : ''}
                onClick={() => setTrendDisplay('table')}
              >
                <Table2 size={13} /> Tabel
              </button>
            </div>
          </div>
        </div>

        {trendDisplay === 'chart' ? (
          trendData.buckets.every((b) => b.income === 0 && b.expense === 0) ? (
            <div className="text-center text-muted text-sm" style={{ padding: 32 }}>
              Belum ada aktivitas arus kas pada periode ini
            </div>
          ) : (
            <div style={{ height: 260 }}>
              <Bar data={barData} options={barOptions} />
            </div>
          )
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Periode</th>
                  <th className="num">Pemasukan</th>
                  <th className="num">Pengeluaran</th>
                  <th className="num">Selisih</th>
                  <th className="num">Saldo</th>
                  <th className="num">Trx</th>
                </tr>
              </thead>
              <tbody>
                <tr className="opening-row">
                  <td>Saldo Awal (bawaan)</td>
                  <td className="num">—</td>
                  <td className="num">—</td>
                  <td className="num">—</td>
                  <td
                    className={`num font-semibold ${
                      trendData.openingBalance >= 0 ? 'text-success' : 'text-danger'
                    }`}
                  >
                    {trendData.openingBalance > 0 ? '+' : ''}
                    {formatCurrency(trendData.openingBalance)}
                  </td>
                  <td className="num">—</td>
                </tr>
                {trendData.buckets.map((b) => {
                  const isClickable = Boolean(b.monthKey);
                  return (
                    <tr
                      key={b.key}
                      className={isClickable ? 'clickable' : ''}
                      onClick={isClickable ? () => handleBucketRowClick(b) : undefined}
                      title={isClickable ? `Buka rincian ${b.fullLabel}` : undefined}
                    >
                      <td>
                        <span className="font-semibold">{b.fullLabel}</span>
                      </td>
                      <td className="num text-success">{formatCurrency(b.income)}</td>
                      <td className="num text-danger">{formatCurrency(b.expense)}</td>
                      <td className={`num font-semibold ${b.net >= 0 ? 'text-success' : 'text-danger'}`}>
                        {b.net > 0 ? '+' : ''}
                        {formatCurrency(b.net)}
                      </td>
                      <td className={`num font-semibold ${b.runningBalance >= 0 ? 'text-success' : 'text-danger'}`}>
                        {b.runningBalance > 0 ? '+' : ''}
                        {formatCurrency(b.runningBalance)}
                      </td>
                      <td className="num text-muted">{b.count}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="num text-success">{formatCurrency(trendTotals.income)}</td>
                  <td className="num text-danger">{formatCurrency(trendTotals.expense)}</td>
                  <td className={`num ${trendTotals.net >= 0 ? 'text-success' : 'text-danger'}`}>
                    {trendTotals.net > 0 ? '+' : ''}
                    {formatCurrency(trendTotals.net)}
                  </td>
                  <td className={`num ${trendData.closingBalance >= 0 ? 'text-success' : 'text-danger'}`}>
                    {trendData.closingBalance > 0 ? '+' : ''}
                    {formatCurrency(trendData.closingBalance)}
                  </td>
                  <td className="num">{trendTotals.count}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Category Breakdown with Doughnut & Expandable Drill-Down */}
      <div className="card mb-20 animate-in">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <span className="card-title">Rincian per Kategori</span>
          <div className="report-mini-toggle">
            <button
              type="button"
              className={catType === 'expense' ? 'active' : ''}
              onClick={() => {
                setCatType('expense');
                setExpandedCatId(null);
              }}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              className={catType === 'income' ? 'active' : ''}
              onClick={() => {
                setCatType('income');
                setExpandedCatId(null);
              }}
            >
              Pemasukan
            </button>
          </div>
        </div>

        {categoryBreakdown.length === 0 ? (
          <div className="text-center text-muted text-sm" style={{ padding: 28 }}>
            Belum ada data {catType === 'expense' ? 'pengeluaran' : 'pemasukan'} pada periode ini
          </div>
        ) : (
          <div className="report-split-grid">
            <div style={{ height: 210, position: 'relative' }}>
              <Doughnut data={donutData} options={donutOptions} />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                  padding: 16,
                  textAlign: 'center',
                }}
              >
                <span className="text-xs text-muted">
                  Total {catType === 'expense' ? 'Keluar' : 'Masuk'}
                </span>
                <span className="font-bold tabular-nums" style={{ fontSize: '.92rem' }}>
                  {formatCurrency(categoryTotal)}
                </span>
              </div>
            </div>

            <div className="report-cat-list">
              {categoryBreakdown.map((cat) => {
                const isExpanded = expandedCatId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className={`report-cat-row ${isExpanded ? 'expanded' : ''}`}
                    onClick={() => setExpandedCatId(isExpanded ? null : cat.id)}
                  >
                    <div className="flex items-center justify-between gap-8 mb-8">
                      <div className="flex items-center gap-8" style={{ minWidth: 0 }}>
                        <span
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 8,
                            background: `${cat.color}22`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '.95rem',
                            flexShrink: 0,
                          }}
                        >
                          {cat.icon}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div className="text-sm font-semibold truncate">{cat.name}</div>
                          <div className="text-xs text-muted">
                            {cat.count} trx · rata-rata {formatCurrency(cat.avgAmount)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-8" style={{ flexShrink: 0 }}>
                        <div className="text-right">
                          <div className="text-sm font-bold tabular-nums">{formatCurrency(cat.amount)}</div>
                          <div className="text-xs text-muted tabular-nums">
                            {cat.pct}%
                            {cat.budgetPct !== null && (
                              <span
                                style={{
                                  marginLeft: 6,
                                  color:
                                    cat.budgetPct >= 100
                                      ? 'var(--danger)'
                                      : cat.budgetPct >= 80
                                      ? 'var(--warning)'
                                      : 'var(--success)',
                                  fontWeight: 700,
                                }}
                              >
                                · {cat.budgetPct}% budget
                              </span>
                            )}
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp size={16} className="text-muted" />
                        ) : (
                          <ChevronDown size={16} className="text-muted" />
                        )}
                      </div>
                    </div>

                    <div className="budget-bar">
                      <div
                        className="budget-bar-fill"
                        style={{ width: `${cat.pct}%`, background: cat.color }}
                      />
                    </div>

                    {isExpanded && (
                      <div
                        className="report-cat-drilldown"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {cat.transactions.map((tx) => (
                          <div key={tx.id} className="report-cat-tx">
                            <div style={{ minWidth: 0 }}>
                              <div className="font-semibold truncate">{tx.description || cat.name}</div>
                              <div className="text-xs text-muted">
                                {formatDateShort(tx.date)} · {getMemberName(tx.user_id)}
                              </div>
                            </div>
                            <div
                              className={`font-bold tabular-nums ${
                                tx.type === 'income' ? 'text-success' : 'text-danger'
                              }`}
                              style={{ flexShrink: 0 }}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatCurrency(tx.amount)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Member Breakdown */}
      <div className="card mb-20 animate-in">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="flex items-center gap-8">
            <Users size={16} className="text-muted" />
            <span className="card-title">Analisis per Anggota</span>
          </div>
          {memberId !== 'all' && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ padding: '4px 10px', fontSize: '.74rem' }}
              onClick={() => handleMemberSelect('all')}
            >
              Reset Filter Anggota
            </button>
          )}
        </div>

        {memberBreakdown.length === 0 ? (
          <div className="text-center text-muted text-sm" style={{ padding: 24 }}>
            Belum ada transaksi anggota pada periode ini
          </div>
        ) : (
          <div className="report-member-list">
            {memberBreakdown.map((m) => {
              const isSelected = memberId === m.userId;
              return (
                <div
                  key={m.userId}
                  className={`report-member-card ${isSelected ? 'active' : ''}`}
                  onClick={() => handleMemberSelect(isSelected ? 'all' : m.userId)}
                >
                  <div className="flex items-center justify-between gap-12">
                    <div className="flex items-center gap-12" style={{ minWidth: 0 }}>
                      <div
                        className="member-avatar"
                        style={{ background: getAvatarColor(m.name), width: 36, height: 36, fontSize: '.8rem' }}
                      >
                        {getInitials(m.name)}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="text-sm font-semibold truncate">{m.name}</div>
                        <div className="text-xs text-muted">{m.count} transaksi</div>
                      </div>
                    </div>
                    <span className="badge badge-secondary tabular-nums">
                      {m.expensePct}% pengeluaran
                    </span>
                  </div>

                  <div className="report-member-metrics">
                    <div>
                      <div className="report-member-metric-label">Pemasukan</div>
                      <div className="report-member-metric-val text-success">
                        {formatCurrency(m.income)}
                      </div>
                    </div>
                    <div>
                      <div className="report-member-metric-label">Pengeluaran</div>
                      <div className="report-member-metric-val text-danger">
                        {formatCurrency(m.expense)}
                      </div>
                    </div>
                    <div>
                      <div className="report-member-metric-label">Selisih</div>
                      <div
                        className={`report-member-metric-val ${
                          m.net >= 0 ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {m.net > 0 ? '+' : ''}
                        {formatCurrency(m.net)}
                      </div>
                    </div>
                  </div>

                  <div className="budget-bar" style={{ marginTop: 2 }}>
                    <div
                      className="budget-bar-fill"
                      style={{ width: `${m.expensePct}%`, background: getAvatarColor(m.name) }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detailed Transaction List for Selected Period */}
      <div className="card mb-20 animate-in">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="flex items-center gap-8">
            <Receipt size={16} className="text-muted" />
            <span className="card-title">
              Rincian Transaksi ({detailedTransactions.length})
            </span>
          </div>

          <div className="report-card-controls">
            <div className="report-mini-toggle">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'expense', label: 'Keluar' },
                { id: 'income', label: 'Masuk' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={txTypeFilter === opt.id ? 'active' : ''}
                  onClick={() => {
                    setTxTypeFilter(opt.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-6">
              <ArrowUpDown size={13} className="text-muted" />
              <select
                className="report-native-input"
                aria-label="Urutkan transaksi"
                value={txSort}
                onChange={(e) => {
                  setTxSort(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                <option value="newest">Terbaru</option>
                <option value="amount_desc">Nominal Terbesar</option>
                <option value="oldest">Terlama</option>
              </select>
            </div>
          </div>
        </div>

        {visibleTransactions.length === 0 ? (
          <div className="text-center text-muted text-sm" style={{ padding: 28 }}>
            Tidak ada transaksi yang sesuai filter
          </div>
        ) : (
          <>
            <div className="tx-list">
              {visibleTransactions.map((tx) => {
                const cat = groupCategories.find((c) => c.id === tx.category_id);
                const catColor = cat?.color || '#64748b';
                return (
                  <div
                    key={tx.id}
                    className="tx-item"
                    style={{ cursor: 'default', background: 'var(--bg-input)' }}
                  >
                    <div className="tx-icon" style={{ background: `${catColor}20` }}>
                      {cat?.icon || '📌'}
                    </div>
                    <div className="tx-info">
                      <h4>{tx.description || cat?.name || 'Transaksi'}</h4>
                      <p>
                        {getMemberName(tx.user_id)} · {cat?.name || 'Lainnya'}
                      </p>
                    </div>
                    <div className="tx-amount">
                      <div className={`amount tabular-nums ${tx.type}`}>
                        {tx.type === 'expense' ? '-' : '+'}
                        {formatCurrency(tx.amount)}
                      </div>
                      <div className="date">{formatDateShort(tx.date)}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {detailedTransactions.length > visibleCount && (
              <div className="text-center mt-16">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                >
                  Tampilkan lebih banyak ({detailedTransactions.length - visibleCount} tersisa)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
