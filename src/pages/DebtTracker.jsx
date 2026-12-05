import { useState } from 'react';
import { useApp } from '../context/appContext.js';
import Modal from '../components/Modal.jsx';
import CurrencyInput from '../components/CurrencyInput.jsx';
import { formatCurrency, formatDate, getTodayDate } from '../utils/helpers.js';
import { Plus, Trash2, CheckCircle, ArrowUpRight, ArrowDownLeft, Calendar, Pencil } from 'lucide-react';

export default function DebtTracker() {
  const { groupDebts, groupWallets, state, dispatch, showToast } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [editDebt, setEditDebt] = useState(null);
  const [tab, setTab] = useState('active');
  const [payId, setPayId] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [recordTx, setRecordTx] = useState(true);
  const [form, setForm] = useState({ 
    person_name: '', 
    type: 'owe', 
    amount: '', 
    description: '', 
    due_date: '' 
  });

  const active = groupDebts.filter(d => d.status !== 'settled');
  const settled = groupDebts.filter(d => d.status === 'settled');
  const displayed = tab === 'active' ? active : settled;

  const totalOwe = active.filter(d => d.type === 'owe').reduce((s, d) => s + d.remaining_amount, 0);
  const totalOwed = active.filter(d => d.type === 'owed').reduce((s, d) => s + d.remaining_amount, 0);

  const openAdd = () => { 
    setEditDebt(null);
    setForm({ person_name: '', type: 'owe', amount: '', description: '', due_date: '' }); 
    setShowModal(true); 
  };
  const openEdit = (debt) => {
    setEditDebt(debt);
    setForm({
      person_name: debt.person_name || '',
      type: debt.type || 'owe',
      amount: String(debt.amount || ''),
      description: debt.description || '',
      due_date: debt.due_date || '',
    });
    setShowModal(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(form.amount);
    if (!form.person_name.trim() || !form.amount) { 
      showToast('Nama & jumlah wajib diisi', 'error'); 
      return; 
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      showToast('Jumlah harus lebih dari Rp 0', 'error');
      return;
    }
    const payload = { group_id: state.currentGroup, ...form, amount: numericAmount };
    if (editDebt) {
      dispatch({ type: 'UPDATE_DEBT', payload: { ...payload, id: editDebt.id } });
      showToast('Catatan diperbarui');
    } else {
      dispatch({ type: 'ADD_DEBT', payload });
      showToast('Berhasil dicatat');
    }
    setShowModal(false);
  };

  const handlePay = (debt) => {
    const numericPay = parseFloat(payAmount);
    if (!payAmount || Number.isNaN(numericPay) || numericPay <= 0) {
      showToast('Masukkan nominal pembayaran yang valid', 'error');
      return;
    }
    dispatch({ type: 'PAY_DEBT', payload: { debtId: debt.id, amount: numericPay } });
    if (recordTx) {
      dispatch({
        type: 'ADD_TRANSACTION',
        payload: {
          group_id: state.currentGroup,
          user_id: state.currentUser,
          category_id: null,
          wallet_id: groupWallets[0]?.id || null,
          amount: numericPay,
          type: debt.type === 'owe' ? 'expense' : 'income',
          description: `${debt.type === 'owe' ? 'Bayar Hutang' : 'Terima Piutang'}: ${debt.person_name}`,
          date: getTodayDate(),
        },
      });
    }
    showToast(recordTx ? 'Pembayaran dicatat ke arus kas' : 'Pembayaran berhasil'); 
    setPayId(null); 
    setPayAmount('');
  };

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-24">
        <div>
          <h1 className="page-title">Hutang & Piutang</h1>
          <p className="page-subtitle">Kelola tagihan eksternal grup</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={18} /> <span>Tambah</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-12 mb-24">
        <div className="card stat-card owe" style={{ borderLeft: '4px solid var(--danger)', background: 'rgba(239, 68, 68, 0.05)' }}>
          <div className="stat-label">Hutang Kita</div>
          <div className="stat-value text-danger" style={{ fontSize: '1.2rem' }}>{formatCurrency(totalOwe)}</div>
        </div>
        <div className="card stat-card owed" style={{ borderLeft: '4px solid var(--success)', background: 'rgba(16, 185, 129, 0.05)' }}>
          <div className="stat-label">Piutang Kita</div>
          <div className="stat-value text-success" style={{ fontSize: '1.2rem' }}>{formatCurrency(totalOwed)}</div>
        </div>
      </div>

      <div className="tabs mb-20">
        <button className={tab === 'active' ? 'active' : ''} onClick={() => setTab('active')}>Aktif ({active.length})</button>
        <button className={tab === 'settled' ? 'active' : ''} onClick={() => setTab('settled')}>Lunas ({settled.length})</button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {displayed.length === 0 ? (
          <div className="empty-state">
            <h3>Kosong</h3>
            <p>Belum ada catatan hutang/piutang</p>
          </div>
        ) : (
          displayed.map(debt => (
            <div key={debt.id} className="card animate-in" style={{ padding: '16px' }}>
              <div className="flex justify-between items-start">
                <div className="flex gap-12">
                  <div style={{ 
                    width: 44, height: 44, borderRadius: 12, 
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: debt.type === 'owe' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                    color: debt.type === 'owe' ? 'var(--danger)' : 'var(--success)'
                  }}>
                    {debt.type === 'owe' ? <ArrowUpRight size={22} /> : <ArrowDownLeft size={22} />}
                  </div>
                  <div>
                    <h4 className="font-bold" style={{ fontSize: '1.05rem', marginBottom: 4 }}>{debt.person_name}</h4>
                    <div className="flex items-center gap-8 text-xs text-muted">
                      <span className="flex items-center gap-4"><Calendar size={12}/> {formatDate(debt.created_at)}</span>
                      {debt.due_date && <span>· Tempo: {formatDate(debt.due_date)}</span>}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`font-black text-lg ${debt.type === 'owe' ? 'text-danger' : 'text-success'}`}>
                    {formatCurrency(debt.remaining_amount)}
                  </div>
                  {debt.description && <div className="text-xs text-muted mt-4">{debt.description}</div>}
                </div>
              </div>

              {/* Progress Bar (Hanya jika belum lunas) */}
              {debt.status !== 'settled' && (
                <div className="mt-16">
                  <div style={{ height: 6, background: 'var(--bg-input)', borderRadius: 3, overflow: 'hidden', marginBottom: 6 }}>
                    <div style={{ 
                      height: '100%', background: 'var(--accent)', 
                      width: `${debt.amount > 0 ? Math.min(100, ((debt.amount - debt.remaining_amount) / debt.amount) * 100) : 0}%`,
                      transition: 'width 0.5s ease'
                    }} />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-muted uppercase tracking-wider">
                    <span>Terbayar: {formatCurrency(debt.amount - debt.remaining_amount)}</span>
                    <span>Total: {formatCurrency(debt.amount)}</span>
                  </div>
                </div>
              )}
              {debt.status === 'settled' && (
                <div className="mt-20 pt-16 border-t flex gap-10 justify-end">
                  <button className="btn btn-secondary btn-sm" onClick={() => openEdit(debt)}><Pencil size={16} /> Edit</button>
                  <button className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)' }} onClick={() => {
                    if (confirm('Hapus catatan ini?')) {
                      dispatch({ type: 'DELETE_DEBT', payload: debt.id });
                      showToast('Catatan dihapus');
                    }
                  }}><Trash2 size={16} /></button>
                </div>
              )}

              {/* Actions */}
              {debt.status !== 'settled' && (
                <div className="mt-20 pt-16 border-t flex gap-10">
                  {payId === debt.id ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
                      <div className="flex gap-8 w-full animate-in" style={{ flexWrap: 'wrap' }}>
                        <CurrencyInput
                          value={payAmount}
                          onChange={setPayAmount}
                          placeholder="Jumlah cicilan..."
                          style={{ flex: 1, minWidth: 140 }}
                        />
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setPayAmount(String(debt.remaining_amount))}>Lunasi</button>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handlePay(debt)}>Simpan</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setPayId(null); setPayAmount(''); }}>Batal</button>
                      </div>
                      <label className="flex items-center gap-8 text-xs text-muted" style={{ cursor: 'pointer' }}>
                        <input type="checkbox" checked={recordTx} onChange={e => setRecordTx(e.target.checked)} />
                        Catat ke arus kas grup ({debt.type === 'owe' ? 'pengeluaran' : 'pemasukan'})
                      </label>
                    </div>
                  ) : (
                    <>
                      <button 
                        className="btn btn-secondary btn-sm flex-1" 
                        style={{ background: 'rgba(99, 102, 241, 0.05)', color: 'var(--accent)', border: '1px solid rgba(99, 102, 241, 0.1)' }}
                        onClick={() => { setPayId(debt.id); setRecordTx(true); }}
                      >
                        <CheckCircle size={16} /> Cicil / Lunas
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => openEdit(debt)} aria-label={`Edit catatan ${debt.person_name}`}>
                        <Pencil size={16} />
                      </button>
                      <button 
                        className="btn btn-secondary btn-sm" 
                        style={{ color: 'var(--danger)', padding: '8px 12px' }}
                        onClick={() => {
                          if (confirm('Hapus catatan ini?')) {
                            dispatch({ type: 'DELETE_DEBT', payload: debt.id });
                            showToast('Catatan dihapus');
                          }
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editDebt ? 'Edit Hutang/Piutang' : 'Catat Hutang/Piutang'}>
        <form onSubmit={handleSubmit} className="space-y-16">
          <div className="form-group">
            <label className="form-label">Jenis</label>
            <div className="tabs" style={{ marginBottom: 0 }}>
              <button type="button" disabled={!!editDebt} className={form.type === 'owe' ? 'active' : ''} onClick={() => setForm({...form, type: 'owe'})}>Hutang Kita</button>
              <button type="button" disabled={!!editDebt} className={form.type === 'owed' ? 'active' : ''} onClick={() => setForm({...form, type: 'owed'})}>Piutang Kita</button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Nama Pihak Luar</label>
            <input className="form-input" value={form.person_name} onChange={e => setForm({...form, person_name: e.target.value})} placeholder="Nama orang/instansi" />
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div className="form-group">
              <label className="form-label">Jumlah</label>
              <CurrencyInput value={form.amount} onChange={(val) => setForm({...form, amount: val})} />
            </div>
            <div className="form-group">
              <label className="form-label">Jatuh Tempo</label>
              <input type="date" className="form-input" value={form.due_date} onChange={e => setForm({...form, due_date: e.target.value})} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Keterangan</label>
            <textarea className="form-input" value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Untuk keperluan apa?" rows={3} />
          </div>

          <button type="submit" className="btn btn-primary btn-block py-12">{editDebt ? 'Simpan Perubahan' : 'Simpan Catatan'}</button>
        </form>
      </Modal>
    </div>
  );
}
