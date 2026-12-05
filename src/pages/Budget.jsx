import { useMemo, useState } from 'react';
import { useApp } from '../context/appContext.js';
import Modal from '../components/Modal.jsx';
import CurrencyInput from '../components/CurrencyInput.jsx';
import { formatCurrency, getCurrentMonth, formatMonth } from '../utils/helpers.js';
import { shiftMonth } from '../utils/reportUtils.js';
import { Plus, Trash2, ChevronLeft, ChevronRight, Copy } from 'lucide-react';

export default function Budget() {
  const { groupBudgets, groupCategories, groupTransactions, dispatch, showToast, state } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const currentMonth = getCurrentMonth();
  const [month, setMonth] = useState(currentMonth);
  const [form, setForm] = useState({ category_id: '', amount: '' });

  const selectedMonthTransactions = useMemo(
    () => groupTransactions.filter(t => t.date?.startsWith(month)),
    [groupTransactions, month]
  );

  const currentBudgets = groupBudgets.filter(b => b.month === month);
  const prevMonth = shiftMonth(month, -1);
  const missingPrevBudgets = useMemo(
    () => groupBudgets.filter(b => b.month === prevMonth && !currentBudgets.some(cb => cb.category_id === b.category_id)),
    [groupBudgets, prevMonth, currentBudgets]
  );

  const handleCopyPrevMonth = () => {
    if (missingPrevBudgets.length === 0) return;
    missingPrevBudgets.forEach(b => {
      dispatch({
        type: 'ADD_BUDGET',
        payload: { group_id: state.currentGroup, category_id: b.category_id, amount: b.amount, month },
      });
    });
    showToast(`${missingPrevBudgets.length} anggaran dari ${formatMonth(prevMonth)} disalin`);
  };
  const expenseCats = groupCategories.filter(c => c.type === 'expense');
  const availableCats = expenseCats.filter(c => !currentBudgets.find(b => b.category_id === c.id) || editItem);

  const budgetData = currentBudgets.map(b => {
      const cat = groupCategories.find(c => c.id === b.category_id);
      const spent = selectedMonthTransactions.filter(t => t.type === 'expense' && t.category_id === b.category_id).reduce((s, t) => s + t.amount, 0);
      const pct = b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0;
      return { ...b, cat, spent, pct, status: pct >= 100 ? 'danger' : pct >= 80 ? 'warn' : 'safe' };
    }).sort((a, b) => b.pct - a.pct);

  const totalBudget = currentBudgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = budgetData.reduce((s, b) => s + b.spent, 0);
  const totalPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
  const remainingTotal = totalBudget - totalSpent;

  const openAdd = () => { setForm({ category_id: '', amount: '' }); setEditItem(null); setShowModal(true); };
  const openEdit = (b) => { setForm({ category_id: b.category_id, amount: String(b.amount) }); setEditItem(b); setShowModal(true); };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(form.amount);
    if (!form.category_id || !form.amount) { showToast('Lengkapi semua field', 'error'); return; }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) { showToast('Limit anggaran harus lebih dari Rp 0', 'error'); return; }
    if (editItem) {
      dispatch({ type: 'UPDATE_BUDGET', payload: { id: editItem.id, amount: numericAmount } });
      showToast('Budget diperbarui');
    } else {
      dispatch({ type: 'ADD_BUDGET', payload: { group_id: state.currentGroup, category_id: form.category_id, amount: numericAmount, month } });
      showToast('Budget ditambahkan');
    }
    setShowModal(false);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-8 mb-8" style={{ flexWrap: 'wrap' }}>
        <div><div className="page-title">Anggaran</div><div className="page-subtitle">{formatMonth(month)}</div></div>
        <div className="flex gap-8">
          {missingPrevBudgets.length > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyPrevMonth}>
              <Copy size={14} /> Salin Bulan Lalu
            </button>
          )}
          <button className="btn btn-primary btn-sm" onClick={openAdd}><Plus size={16}/> Tambah</button>
        </div>
      </div>

      {/* Month Navigator */}
      <div className="report-month-nav mb-16">
        <button
          type="button"
          className="btn btn-secondary btn-icon"
          aria-label="Bulan sebelumnya"
          onClick={() => setMonth(shiftMonth(month, -1))}
        >
          <ChevronLeft size={18} />
        </button>
        <div className="report-month-center">
          <span className="report-month-label">{formatMonth(month)}</span>
          {month !== currentMonth && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ padding: '2px 10px', fontSize: '.7rem' }}
              onClick={() => setMonth(currentMonth)}
            >
              Bulan Ini
            </button>
          )}
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-icon"
          aria-label="Bulan berikutnya"
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Overall Progress */}
      <div className="card mb-20 animate-in">
        <div className="flex items-center justify-between mb-8">
          <span className="text-sm text-muted">Total Anggaran {formatMonth(month)}</span>
          <span className={`badge ${totalPct >= 100 ? 'badge-danger' : 'badge-info'}`}>{totalPct}%</span>
        </div>
        <div className="flex items-center justify-between mb-8">
          <span className="font-bold text-lg tabular-nums">{formatCurrency(totalSpent)}</span>
          <span className="text-sm text-muted tabular-nums">dari {formatCurrency(totalBudget)}</span>
        </div>
        <div className="budget-bar"><div className={`budget-bar-fill ${totalPct >= 100 ? 'danger' : totalPct >= 80 ? 'warn' : 'safe'}`} style={{ width: `${Math.min(totalPct, 100)}%` }} /></div>
        <div className={`text-xs mt-8 ${remainingTotal < 0 ? 'text-danger font-semibold' : 'text-muted'}`}>
          {remainingTotal >= 0
            ? `Sisa: ${formatCurrency(remainingTotal)}`
            : `Melebihi anggaran: ${formatCurrency(Math.abs(remainingTotal))}`}
        </div>
      </div>

      {/* Budget Cards */}
      {budgetData.length === 0 ? (
        <div className="empty-state"><h3>Belum ada anggaran</h3><p>Atur anggaran per kategori untuk kontrol keuangan</p><button className="btn btn-primary" onClick={openAdd}>Atur Anggaran</button></div>
      ) : (
        budgetData.map(b => (
          <div key={b.id} className="budget-card animate-in" onClick={() => openEdit(b)} style={{ cursor: 'pointer' }}>
            <div className="budget-header">
              <div className="budget-category">
                <div className="icon" style={{ background: `${b.cat?.color || '#64748b'}20` }}>{b.cat?.icon || '📌'}</div>
                <span className="name">{b.cat?.name || 'Unknown'}</span>
              </div>
              <div className="budget-amounts">
                <div className="spent" style={{ color: b.status === 'danger' ? 'var(--danger)' : b.status === 'warn' ? 'var(--warning)' : 'var(--text-primary)' }}>{formatCurrency(b.spent)}</div>
                <div className="limit">dari {formatCurrency(b.amount)}</div>
              </div>
            </div>
            <div className="budget-bar"><div className={`budget-bar-fill ${b.status}`} style={{ width: `${Math.min(b.pct, 100)}%` }} /></div>
            <div className="budget-percent">{b.pct}% {b.pct >= 100 ? '⚠️ Melebihi budget!' : b.pct >= 80 ? '⚠️ Hampir limit' : ''}</div>
          </div>
        ))
      )}



      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'Edit Anggaran' : 'Tambah Anggaran'}>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Kategori</label>
            <select className="form-input" value={form.category_id} onChange={e => setForm({...form, category_id: e.target.value})} disabled={!!editItem}>
              <option value="">Pilih kategori</option>
              {(editItem ? expenseCats : availableCats).map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Limit Anggaran</label>
            <CurrencyInput value={form.amount} onChange={(val) => setForm({...form, amount: val})} />
          </div>
          <div className="flex gap-8 mt-20">
            {editItem && <button type="button" className="btn btn-danger" onClick={() => { dispatch({ type: 'DELETE_BUDGET', payload: editItem.id }); setShowModal(false); showToast('Budget dihapus'); }}><Trash2 size={16}/></button>}
            <button type="submit" className="btn btn-primary btn-block">{editItem ? 'Simpan' : 'Tambah'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
