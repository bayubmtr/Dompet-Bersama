import { useMemo } from 'react';
import { useApp } from '../context/appContext.js';
import { formatCurrency, CATEGORY_COLORS } from '../utils/helpers.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement } from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

export default function Reports() {
  const { groupTransactions, groupCategories, state } = useApp();

  // Monthly trend (last 6 months)
  const monthlyTrend = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      const label = d.toLocaleDateString('id-ID', { month: 'short' });
      const txs = groupTransactions.filter(t => t.date?.startsWith(key));
      const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      months.push({ key, label, income, expense });
    }
    return months;
  }, [groupTransactions]);

  const barData = {
    labels: monthlyTrend.map(m => m.label),
    datasets: [
      { label: 'Pemasukan', data: monthlyTrend.map(m => m.income), backgroundColor: '#10b981', borderRadius: 6, barPercentage: 0.6 },
      { label: 'Pengeluaran', data: monthlyTrend.map(m => m.expense), backgroundColor: '#ef4444', borderRadius: 6, barPercentage: 0.6 },
    ],
  };
  const barOptions = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#9498a8', font: { size: 11 }, padding: 16, usePointStyle: true, pointStyle: 'circle' } },
      tooltip: { backgroundColor: '#1a1a25', titleColor: '#e8eaf0', bodyColor: '#9498a8', borderColor: '#24243080', borderWidth: 1, cornerRadius: 8, padding: 10, callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}` } },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#5c6070', font: { size: 11 } } },
      y: { grid: { color: '#24243020' }, ticks: { color: '#5c6070', font: { size: 10 }, callback: v => v >= 1000000 ? `${v/1000000}jt` : v >= 1000 ? `${v/1000}rb` : v } },
    },
  };

  // Top spending categories (current month)
  const now = new Date();
  const cm = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const topSpending = useMemo(() => {
    const map = {};
    groupTransactions.filter(t => t.date?.startsWith(cm) && t.type === 'expense').forEach(t => {
      const cat = groupCategories.find(c => c.id === t.category_id);
      const name = cat?.name || 'Lainnya';
      map[name] = (map[name] || 0) + t.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [groupTransactions, groupCategories, cm]);

  const totalExpense = topSpending.reduce((s, [, v]) => s + v, 0);

  // Per-member spending
  const memberSpending = useMemo(() => {
    const map = {};
    groupTransactions.filter(t => t.date?.startsWith(cm) && t.type === 'expense').forEach(t => {
      const user = state.users?.find(u => u.id === t.user_id);
      const name = user?.name || 'Unknown';
      map[name] = (map[name] || 0) + t.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [groupTransactions, state.users, cm]);

  return (
    <div>
      <div className="page-title">Laporan Keuangan</div>
      <div className="page-subtitle">Analisis pengeluaran dan pemasukan</div>

      {/* Monthly Trend */}
      <div className="card mb-20 animate-in">
        <div className="card-header"><span className="card-title">Trend 6 Bulan Terakhir</span></div>
        <div style={{ height: 250 }}><Bar data={barData} options={barOptions} /></div>
      </div>

      {/* Top Categories */}
      <div className="card mb-20 animate-in">
        <div className="card-header"><span className="card-title">Top Pengeluaran Bulan Ini</span></div>
        {topSpending.length === 0 ? (
          <div className="text-center text-muted text-sm" style={{ padding: 24 }}>Belum ada data</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {topSpending.map(([name, amount]) => {
              const pct = totalExpense ? Math.round((amount / totalExpense) * 100) : 0;
              return (
                <div key={name}>
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-8">
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: CATEGORY_COLORS[name] || '#64748b' }} />
                      <span className="text-sm font-semibold">{name}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold">{formatCurrency(amount)}</span>
                      <span className="text-xs text-muted" style={{ marginLeft: 6 }}>{pct}%</span>
                    </div>
                  </div>
                  <div className="budget-bar"><div className="budget-bar-fill safe" style={{ width: `${pct}%`, background: CATEGORY_COLORS[name] || '#64748b' }} /></div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Per Member */}
      <div className="card mb-20 animate-in">
        <div className="card-header"><span className="card-title">Pengeluaran per Anggota</span></div>
        {memberSpending.map(([name, amount]) => (
          <div key={name} className="flex items-center justify-between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
            <span className="text-sm font-semibold">{name}</span>
            <span className="text-sm font-bold text-danger">{formatCurrency(amount)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
