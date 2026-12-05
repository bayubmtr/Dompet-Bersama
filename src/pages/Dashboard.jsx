import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/appContext.js';
import { formatCurrency, formatDateShort, getCurrentMonth, formatMonth, getCategoryColor } from '../utils/helpers.js';
import { TrendingUp, TrendingDown, Wallet, PiggyBank, ArrowRight, Check, RefreshCw, BarChart3 } from 'lucide-react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement } from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

export default function Dashboard() {
  const { groupTransactions, groupCategories, groupMembers, groupGoals, monthTransactions, totalIncome, totalExpense, balance, cumulativeBalance, state, storageMode, syncStatus } = useApp();
  const navigate = useNavigate();
  const month = getCurrentMonth();

  // Previous month comparison
  const prevMonth = useMemo(() => {
    const d = new Date(); d.setMonth(d.getMonth() - 1);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  }, []);
  const prevTxs = groupTransactions.filter(t => t.date?.startsWith(prevMonth));
  const prevExpense = prevTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const prevIncome = prevTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenseChange = prevExpense ? Math.round(((totalExpense - prevExpense) / prevExpense) * 100) : 0;
  const incomeChange = prevIncome ? Math.round(((totalIncome - prevIncome) / prevIncome) * 100) : 0;

  // Category spending for donut
  const catSpending = useMemo(() => {
    const map = {};
    monthTransactions.filter(t => t.type === 'expense').forEach(t => {
      const cat = groupCategories.find(c => c.id === t.category_id);
      const name = cat?.name || 'Lainnya';
      map[name] = (map[name] || 0) + t.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [monthTransactions, groupCategories]);

  const donutData = {
    labels: catSpending.map(([n]) => n),
    datasets: [{
      data: catSpending.map(([, v]) => v),
      backgroundColor: catSpending.map(([n]) => getCategoryColor(n)),
      borderWidth: 0,
      spacing: 2,
      borderRadius: 4,
    }],
  };

  const donutOptions = {
    responsive: true, maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1a1a25', titleColor: '#e8eaf0', bodyColor: '#9498a8',
        borderColor: '#24243080', borderWidth: 1, cornerRadius: 8, padding: 10,
        callbacks: { label: (ctx) => ` ${formatCurrency(ctx.parsed)}` },
      },
    },
  };

  // Recent transactions (last 5)
  const recentTxs = groupTransactions.slice(0, 5);

  // Total savings progress
  const totalSaved = groupGoals.reduce((s, g) => s + g.current_amount, 0);

  return (
    <div>
      <div className="flex justify-between gap-12 mb-4" style={{ alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div className="page-title">Ringkasan Keuangan</div>
          <div className="page-subtitle">{formatMonth(month)}</div>
        </div>
        {storageMode === 'online' && (
          <div
            className={`badge ${syncStatus === 'synced' ? 'badge-success' : 'badge-info animate-pulse'}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              fontSize: '.65rem',
              lineHeight: 1,
              padding: '5px 10px',
              marginTop: 4,
            }}
          >
            {syncStatus === 'synced' ? <Check size={12} /> : <RefreshCw size={12} className="animate-spin" />}
            <span>{syncStatus === 'synced' ? 'CLOUD SYNC' : 'SYNCING...'}</span>
          </div>
        )}
      </div>

      {/* Stat Cards */}
      <div className="stats-grid">
        <div className="stat-card balance animate-in">
          <div className="stat-label">Saldo Kas</div>
          <div className="stat-value tabular-nums" style={{ 
            color: cumulativeBalance >= 0 ? 'var(--success)' : 'var(--danger)',
            fontSize: '0.95rem',
            fontWeight: 700
          }}>{formatCurrency(cumulativeBalance)}</div>
          <div className="text-xs text-muted tabular-nums" style={{ marginTop: 4 }}>
            Bulan ini: {balance >= 0 ? '+' : '-'}{formatCurrency(Math.abs(balance))}
          </div>
        </div>
        
        <div className="stat-card income animate-in">
          <div className="stat-label">Pemasukan</div>
          <div className="stat-value text-success" style={{ fontSize: '0.95rem', fontWeight: 700 }}>{formatCurrency(totalIncome)}</div>
          {incomeChange !== 0 && <div className={`stat-change ${incomeChange > 0 ? 'up' : 'down'}`}><TrendingUp size={12}/> {Math.abs(incomeChange)}%</div>}
        </div>
        
        <div className="stat-card expense animate-in">
          <div className="stat-label">Pengeluaran</div>
          <div className="stat-value text-danger" style={{ fontSize: '0.95rem', fontWeight: 700 }}>{formatCurrency(totalExpense)}</div>
          {expenseChange !== 0 && <div className={`stat-change ${expenseChange > 0 ? 'down' : 'up'}`}>{expenseChange > 0 ? <TrendingUp size={12}/> : <TrendingDown size={12}/>} {Math.abs(expenseChange)}%</div>}
        </div>

        <div className="stat-card savings animate-in">
          <div className="stat-label">Tabungan</div>
          <div className="stat-value text-warning" style={{ fontSize: '0.95rem', fontWeight: 700 }}>{formatCurrency(totalSaved)}</div>
        </div>
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16, marginBottom: 20 }}>
        <div className="card animate-in">
          <div className="card-header">
            <span className="card-title">Pengeluaran per Kategori</span>
          </div>
          {catSpending.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ height: 180, position: 'relative' }}>
                <Doughnut data={donutData} options={donutOptions} />
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                   <span style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Total</span>
                   <span style={{ fontSize: '.9rem', fontWeight: 800 }}>{formatCurrency(totalExpense)}</span>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
                {catSpending.slice(0, 6).map(([name, amount]) => (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--bg-app)', borderRadius: 12 }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: getCategoryColor(name), flexShrink: 0 }} />
                    <span style={{ flex: 1, color: 'var(--text-secondary)', fontSize: '.8rem', fontWeight: 500 }}>{name}</span>
                    <span style={{ fontSize: '.85rem', fontWeight: 700 }}>{formatCurrency(amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center text-muted text-sm" style={{ padding: 40 }}>Belum ada data pengeluaran</div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 20 }}>
        <button className="card animate-in" onClick={() => navigate('/budget')} style={{ border: '1px solid var(--border)', cursor: 'pointer', textAlign: 'center', padding: '12px 6px', color: 'var(--text-primary)' }}>
          <PiggyBank size={22} style={{ color: 'var(--accent)', margin: '0 auto 6px' }} />
          <div style={{ fontSize: '.74rem', fontWeight: 600, color: 'var(--text-primary)' }}>Anggaran</div>
        </button>
        <button className="card animate-in" onClick={() => navigate('/goals')} style={{ border: '1px solid var(--border)', cursor: 'pointer', textAlign: 'center', padding: '12px 6px', color: 'var(--text-primary)' }}>
          <Wallet size={22} style={{ color: 'var(--success)', margin: '0 auto 6px' }} />
          <div style={{ fontSize: '.74rem', fontWeight: 600, color: 'var(--text-primary)' }}>Tabungan</div>
        </button>
        <button className="card animate-in" onClick={() => navigate('/debts')} style={{ border: '1px solid var(--border)', cursor: 'pointer', textAlign: 'center', padding: '12px 6px', color: 'var(--text-primary)' }}>
          <span style={{ fontSize: '1.3rem', lineHeight: '22px', display: 'block', marginBottom: 6 }}>🤝</span>
          <div style={{ fontSize: '.74rem', fontWeight: 600, color: 'var(--text-primary)' }}>Hutang</div>
        </button>
        <button className="card animate-in" onClick={() => navigate('/reports')} style={{ border: '1px solid var(--border)', cursor: 'pointer', textAlign: 'center', padding: '12px 6px', color: 'var(--text-primary)' }}>
          <BarChart3 size={22} style={{ color: 'var(--info)', margin: '0 auto 6px' }} />
          <div style={{ fontSize: '.74rem', fontWeight: 600, color: 'var(--text-primary)' }}>Laporan</div>
        </button>
      </div>

      {/* Savings Goals Preview */}
      {groupGoals.length > 0 && (
        <>
          <div className="section-header">
            <span className="section-title">Target Tabungan</span>
            <span className="section-link" onClick={() => navigate('/goals')}>Lihat Semua <ArrowRight size={14} style={{ verticalAlign: 'middle' }} /></span>
          </div>
          {groupGoals.slice(0, 2).map(goal => {
            const pct = goal.target_amount > 0 ? Math.round((goal.current_amount / goal.target_amount) * 100) : 0;
            return (
              <div key={goal.id} className="goal-card animate-in">
                <div className="goal-header">
                  <div className="goal-icon" style={{ background: `${goal.color}20`, fontSize: '1.2rem' }}>{goal.icon}</div>
                  <div className="goal-info"><h4>{goal.name}</h4><p>{goal.description}</p></div>
                </div>
                <div className="goal-progress">
                  <span className="current">{formatCurrency(goal.current_amount)}</span>
                  <span className="target">/ {formatCurrency(goal.target_amount)}</span>
                </div>
                <div className="goal-bar"><div className="goal-bar-fill" style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                <div className="text-xs text-muted" style={{ marginTop: 4, textAlign: 'right' }}>{pct}%</div>
              </div>
            );
          })}
        </>
      )}

      {/* Recent Transactions */}
      <div className="section-header mt-20">
        <span className="section-title">Transaksi Terakhir</span>
        <span className="section-link" onClick={() => navigate('/transactions')}>Lihat Semua <ArrowRight size={14} style={{ verticalAlign: 'middle' }} /></span>
      </div>
      <div className="tx-list">
        {recentTxs.map(tx => {
          const cat = groupCategories.find(c => c.id === tx.category_id);
          const member = groupMembers.find(m => m.user_id === tx.user_id);
          const user = state.users?.find(u => u.id === tx.user_id);
          const actorName = member?.nickname || user?.name || 'Anggota';
          return (
            <div key={tx.id} className="tx-item animate-in" onClick={() => navigate('/transactions')}>
              <div className="tx-icon" style={{ background: `${cat?.color || '#64748b'}20` }}>{cat?.icon || '📌'}</div>
              <div className="tx-info">
                <h4>{tx.description || cat?.name || 'Transaksi'}</h4>
                <p>{actorName} · {cat?.name || 'Lainnya'}</p>
              </div>
              <div className="tx-amount">
                <div className={`amount ${tx.type}`}>{tx.type === 'expense' ? '-' : '+'}{formatCurrency(tx.amount)}</div>
                <div className="date">{formatDateShort(tx.date)}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
