import { useState } from 'react';
import { useApp } from '../context/appContext.js';
import Modal from '../components/Modal.jsx';
import CurrencyInput from '../components/CurrencyInput.jsx';
import { formatCurrency, formatDate } from '../utils/helpers.js';
import { Plus, Trash2, PlusCircle, Pencil } from 'lucide-react';

export default function SavingsGoals() {
  const { groupGoals, dispatch, showToast, state } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [editGoal, setEditGoal] = useState(null);
  const [showAddFund, setShowAddFund] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', icon: '🎯', target_amount: '', deadline: '' });
  const [fundAmount, setFundAmount] = useState('');

  const GOAL_ICONS = ['🎯', '✈️', '🏠', '🚗', '💻', '📱', '🎓', '💍', '🛡️', '🎮', '👶', '🏥'];

  const openAdd = () => {
    setEditGoal(null);
    setForm({ name: '', description: '', icon: '🎯', target_amount: '', deadline: '' });
    setShowModal(true);
  };
  const openEdit = (goal) => {
    setEditGoal(goal);
    setForm({
      name: goal.name || '',
      description: goal.description || '',
      icon: goal.icon || '🎯',
      target_amount: String(goal.target_amount || ''),
      deadline: goal.deadline || '',
    });
    setShowModal(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name || !form.target_amount) { showToast('Lengkapi nama dan target', 'error'); return; }
    const payload = { group_id: state.currentGroup, ...form, target_amount: parseFloat(form.target_amount), color: editGoal?.color || '#6366f1' };
    if (editGoal) {
      dispatch({ type: 'UPDATE_GOAL', payload: { ...payload, id: editGoal.id } });
      showToast('Target tabungan diperbarui');
    } else {
      dispatch({ type: 'ADD_GOAL', payload });
      showToast('Target tabungan ditambahkan');
    }
    setShowModal(false);
  };

  const handleAddFund = (goalId) => {
    if (!fundAmount || parseFloat(fundAmount) <= 0) return;
    dispatch({ type: 'ADD_TO_GOAL', payload: { goalId, amount: parseFloat(fundAmount) } });
    showToast('Dana ditambahkan');
    setFundAmount(''); setShowAddFund(null);
  };

  const totalSaved = groupGoals.reduce((s, g) => s + g.current_amount, 0);
  const totalTarget = groupGoals.reduce((s, g) => s + g.target_amount, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div><div className="page-title">Target Tabungan</div><div className="page-subtitle">{groupGoals.length} target aktif</div></div>
        <button className="btn btn-primary btn-sm" onClick={openAdd}><Plus size={16}/> Tambah</button>
      </div>

      {/* Summary */}
      <div className="card mb-20 animate-in">
        <div className="flex items-center justify-between mb-8">
          <span className="text-sm text-muted">Total Progress Tabungan</span>
          <span className="badge badge-success">{totalTarget ? Math.round((totalSaved/totalTarget)*100) : 0}%</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-bold text-lg text-accent">{formatCurrency(totalSaved)}</span>
          <span className="text-sm text-muted">dari {formatCurrency(totalTarget)}</span>
        </div>
      </div>

      {/* Goal Cards */}
      {groupGoals.length === 0 ? (
        <div className="empty-state"><h3>Belum ada target tabungan</h3><p>Buat target tabungan untuk keluarga</p><button className="btn btn-primary" onClick={openAdd}>Buat Target</button></div>
      ) : (
        groupGoals.map(goal => {
          const pct = Math.round((goal.current_amount / goal.target_amount) * 100);
          return (
            <div key={goal.id} className="goal-card animate-in">
              <div className="goal-header">
                <div className="goal-icon" style={{ background: `${goal.color || '#6366f1'}20` }}>{goal.icon}</div>
                <div className="goal-info" style={{ flex: 1 }}>
                  <h4>{goal.name}</h4>
                  <p>{goal.description}</p>
                </div>
                {goal.is_completed && <span className="badge badge-success">✅ Tercapai</span>}
              </div>
              <div className="goal-progress">
                <span className="current">{formatCurrency(goal.current_amount)}</span>
                <span className="target">/ {formatCurrency(goal.target_amount)}</span>
              </div>
              <div className="goal-bar"><div className="goal-bar-fill" style={{ width: `${Math.min(pct, 100)}%` }} /></div>
              <div className="flex items-center justify-between mt-8">
                <span className="text-xs text-muted">{pct}% tercapai</span>
                {goal.deadline && <span className="text-xs text-muted">Deadline: {formatDate(goal.deadline)}</span>}
              </div>
              <div className="flex gap-8 mt-16">
                {!goal.is_completed && (
                  showAddFund === goal.id ? (
                    <>
                      <CurrencyInput value={fundAmount} onChange={setFundAmount} style={{ flex: 1 }} />
                      <button className="btn btn-primary btn-sm" onClick={() => handleAddFund(goal.id)}>Simpan</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => setShowAddFund(null)}>Batal</button>
                    </>
                  ) : (
                    <button className="btn btn-primary btn-sm btn-block" onClick={() => setShowAddFund(goal.id)}><PlusCircle size={14}/> Tambah Dana</button>
                  )
                )}
                {showAddFund !== goal.id && <button className="btn btn-secondary btn-sm" onClick={() => openEdit(goal)} aria-label={`Edit ${goal.name}`}><Pencil size={14}/></button>}
                {showAddFund !== goal.id && <button className="btn btn-danger btn-sm" onClick={() => {
                  if (confirm(`Hapus target "${goal.name}"?`)) {
                    dispatch({ type: 'DELETE_GOAL', payload: goal.id });
                    showToast('Target dihapus');
                  }
                }} aria-label={`Hapus ${goal.name}`}><Trash2 size={14}/></button>}
              </div>
            </div>
          );
        })
      )}

      <button className="fab" onClick={openAdd}><Plus size={24}/></button>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editGoal ? 'Edit Target Tabungan' : 'Target Tabungan Baru'}>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Ikon</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {GOAL_ICONS.map(icon => (
                <button key={icon} type="button" onClick={() => setForm({...form, icon})}
                  style={{ width: 40, height: 40, borderRadius: 8, border: form.icon === icon ? '2px solid var(--accent)' : '1px solid var(--border)', background: form.icon === icon ? 'var(--accent-glow)' : 'transparent', fontSize: '1.2rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {icon}
                </button>
              ))}
            </div>
          </div>
          <div className="form-group"><label className="form-label">Nama Target</label><input className="form-input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Contoh: Liburan Bali" /></div>
          <div className="form-group"><label className="form-label">Deskripsi</label><input className="form-input" value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Deskripsi singkat" /></div>
          <div className="form-group"><label className="form-label">Target Tabungan</label><CurrencyInput value={form.target_amount} onChange={(val) => setForm({...form, target_amount: val})} /></div>
          <div className="form-group"><label className="form-label">Deadline</label><input className="form-input" type="date" value={form.deadline} onChange={e => setForm({...form, deadline: e.target.value})} /></div>
          <button type="submit" className="btn btn-primary btn-block mt-20">{editGoal ? 'Simpan Perubahan' : 'Buat Target'}</button>
        </form>
      </Modal>
    </div>
  );
}
