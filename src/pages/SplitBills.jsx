import { useMemo, useState } from 'react';
import { useApp } from '../context/appContext.js';
import Modal from '../components/Modal.jsx';
import CurrencyInput from '../components/CurrencyInput.jsx';
import { formatCurrency, formatDate, getAvatarColor, getInitials, getTodayDate } from '../utils/helpers.js';
import { Plus, ReceiptText, CheckSquare, Square, Trash2 } from 'lucide-react';

export default function SplitBills() {
  const { groupSplitBills, groupMembers, groupWallets, groupCategories, state, dispatch, showToast } = useApp();
  const [tab, setTab] = useState('open'); // 'open' | 'settled'
  const [showModal, setShowModal] = useState(false);

  const memberOptions = useMemo(() => {
    return groupMembers.map((m) => {
      const user = (state.users || []).find((u) => u.id === m.user_id);
      return {
        userId: m.user_id,
        name: m.nickname || user?.name || 'Anggota',
      };
    });
  }, [groupMembers, state.users]);

  const getMemberName = (uid) => memberOptions.find((m) => m.userId === uid)?.name || 'Anggota';

  const [form, setForm] = useState({
    title: '',
    total_amount: '',
    paid_by: '',
    selectedIds: [],
    recordExpense: false,
  });

  const openAdd = () => {
    setForm({
      title: '',
      total_amount: '',
      paid_by: state.currentUser || memberOptions[0]?.userId || '',
      selectedIds: memberOptions.map((m) => m.userId),
      recordExpense: false,
    });
    setShowModal(true);
  };

  const openBills = groupSplitBills.filter((b) => b.status !== 'settled');
  const settledBills = groupSplitBills.filter((b) => b.status === 'settled');
  const displayed = tab === 'open' ? openBills : settledBills;

  const totalPendingAmount = useMemo(() => {
    return openBills.reduce((sum, bill) => {
      const unpaid = (bill.participants || []).filter((p) => !p.paid).reduce((s, p) => s + (Number(p.share) || 0), 0);
      return sum + unpaid;
    }, 0);
  }, [openBills]);

  const toggleParticipantForm = (uid) => {
    setForm((prev) => {
      const exists = prev.selectedIds.includes(uid);
      const next = exists ? prev.selectedIds.filter((id) => id !== uid) : [...prev.selectedIds, uid];
      return { ...prev, selectedIds: next };
    });
  };

  const perPersonShare = useMemo(() => {
    const amt = parseFloat(form.total_amount);
    if (!amt || Number.isNaN(amt) || form.selectedIds.length === 0) return 0;
    return Math.round(amt / form.selectedIds.length);
  }, [form.total_amount, form.selectedIds.length]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericTotal = parseFloat(form.total_amount);
    if (!form.title.trim() || !form.total_amount || !form.paid_by) {
      showToast('Lengkapi judul, nominal, dan pembayar', 'error');
      return;
    }
    if (Number.isNaN(numericTotal) || numericTotal <= 0) {
      showToast('Nominal harus lebih dari Rp 0', 'error');
      return;
    }
    if (form.selectedIds.length === 0) {
      showToast('Pilih minimal 1 peserta patungan', 'error');
      return;
    }

    const count = form.selectedIds.length;
    const baseShare = Math.floor(numericTotal / count);
    const remainder = numericTotal - baseShare * count;

    const participants = form.selectedIds.map((uid, idx) => ({
      user_id: uid,
      share: baseShare + (idx === 0 ? remainder : 0),
      paid: uid === form.paid_by,
    }));

    dispatch({
      type: 'ADD_SPLIT_BILL',
      payload: {
        title: form.title.trim(),
        total_amount: numericTotal,
        paid_by: form.paid_by,
        date: getTodayDate(),
        participants,
      },
    });

    if (form.recordExpense) {
      const defaultCat = groupCategories.find((c) => c.type === 'expense');
      dispatch({
        type: 'ADD_TRANSACTION',
        payload: {
          group_id: state.currentGroup,
          user_id: form.paid_by,
          category_id: defaultCat?.id || 'sys_1',
          wallet_id: groupWallets[0]?.id || null,
          amount: numericTotal,
          type: 'expense',
          description: `Patungan: ${form.title.trim()}`,
          date: getTodayDate(),
        },
      });
    }

    showToast('Patungan berhasil dibuat');
    setShowModal(false);
  };

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-16">
        <div>
          <div className="page-title">Patungan / Split Bill</div>
          <div className="page-subtitle">Bagi tagihan bersama antar anggota grup</div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openAdd}>
          <Plus size={16} /> Buat
        </button>
      </div>

      {/* Summary */}
      <div className="grid-cols-2 mb-20">
        <div className="stat-card expense">
          <div className="stat-label">Belum Terkumpul</div>
          <div className="stat-value text-warning tabular-nums" style={{ fontSize: '1.05rem' }}>
            {formatCurrency(totalPendingAmount)}
          </div>
        </div>
        <div className="stat-card income">
          <div className="stat-label">Patungan Lunas</div>
          <div className="stat-value text-success tabular-nums" style={{ fontSize: '1.05rem' }}>
            {settledBills.length} tagihan
          </div>
        </div>
      </div>

      <div className="tabs mb-20">
        <button className={tab === 'open' ? 'active' : ''} onClick={() => setTab('open')}>
          Aktif ({openBills.length})
        </button>
        <button className={tab === 'settled' ? 'active' : ''} onClick={() => setTab('settled')}>
          Lunas ({settledBills.length})
        </button>
      </div>

      {displayed.length === 0 ? (
        <div className="empty-state">
          <ReceiptText size={56} />
          <h3>Belum ada tagihan {tab === 'open' ? 'aktif' : 'lunas'}</h3>
          <p>Buat split bill untuk membagi tagihan makan atau acara bersama</p>
          {tab === 'open' && <button className="btn btn-primary" onClick={openAdd}>Buat Patungan</button>}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {displayed.map((bill) => {
            const participants = bill.participants || [];
            const paidCount = participants.filter((p) => p.paid).length;
            const pct = participants.length > 0 ? Math.round((paidCount / participants.length) * 100) : 0;

            return (
              <div key={bill.id} className="card" style={{ padding: 16 }}>
                <div className="flex items-center justify-between gap-12 mb-8">
                  <div style={{ minWidth: 0 }}>
                    <div className="font-bold truncate">{bill.title}</div>
                    <div className="text-xs text-muted">
                      Ditalangi oleh <strong>{getMemberName(bill.paid_by)}</strong> · {formatDate(bill.date)}
                    </div>
                  </div>
                  <div className="text-right" style={{ flexShrink: 0 }}>
                    <div className="font-bold text-accent tabular-nums">{formatCurrency(bill.total_amount)}</div>
                    <span className={`badge ${bill.status === 'settled' ? 'badge-success' : 'badge-info'}`}>
                      {paidCount}/{participants.length} lunas
                    </span>
                  </div>
                </div>

                <div className="budget-bar mb-12">
                  <div className={`budget-bar-fill ${bill.status === 'settled' ? 'safe' : 'warn'}`} style={{ width: `${pct}%` }} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                  {participants.map((p) => {
                    const name = getMemberName(p.user_id);
                    return (
                      <div
                        key={p.user_id}
                        onClick={() => dispatch({ type: 'TOGGLE_SPLIT_PARTICIPANT', payload: { billId: bill.id, userId: p.user_id } })}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: 'var(--bg-input)',
                          cursor: 'pointer',
                          border: `1px solid ${p.paid ? 'rgba(16,185,129,0.3)' : 'var(--border)'}`,
                        }}
                      >
                        <div className="flex items-center gap-8">
                          {p.paid ? (
                            <CheckSquare size={16} className="text-success" />
                          ) : (
                            <Square size={16} className="text-muted" />
                          )}
                          <div
                            className="member-avatar"
                            style={{ width: 24, height: 24, fontSize: '.65rem', borderRadius: 6, background: getAvatarColor(name) }}
                          >
                            {getInitials(name)}
                          </div>
                          <span className="text-sm font-semibold">{name}</span>
                        </div>
                        <div className="flex items-center gap-8">
                          <span className={`text-sm font-bold tabular-nums ${p.paid ? 'text-success' : 'text-primary'}`}>
                            {formatCurrency(p.share)}
                          </span>
                          <span className="text-xs text-muted">{p.paid ? 'Lunas' : 'Belum'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end mt-12">
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      if (confirm(`Hapus patungan "${bill.title}"?`)) {
                        dispatch({ type: 'DELETE_SPLIT_BILL', payload: bill.id });
                        showToast('Patungan dihapus');
                      }
                    }}
                  >
                    <Trash2 size={14} /> Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Buat Patungan Baru">
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Judul Tagihan</label>
            <input
              className="form-input"
              placeholder="Contoh: Makan malam tim"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Total Tagihan</label>
            <CurrencyInput
              value={form.total_amount}
              onChange={(val) => setForm({ ...form, total_amount: val })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Ditalangi Oleh</label>
            <select
              className="form-input"
              value={form.paid_by}
              onChange={(e) => setForm({ ...form, paid_by: e.target.value })}
            >
              {memberOptions.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <div className="flex items-center justify-between mb-8">
              <label className="form-label" style={{ marginBottom: 0 }}>
                Peserta ({form.selectedIds.length} orang)
              </label>
              {perPersonShare > 0 && (
                <span className="text-xs font-semibold text-accent tabular-nums">
                  ~{formatCurrency(perPersonShare)} / orang
                </span>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {memberOptions.map((m) => {
                const selected = form.selectedIds.includes(m.userId);
                return (
                  <button
                    key={m.userId}
                    type="button"
                    className={`filter-chip ${selected ? 'active' : ''}`}
                    onClick={() => toggleParticipantForm(m.userId)}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-8 text-xs text-muted mb-16" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.recordExpense}
              onChange={(e) => setForm({ ...form, recordExpense: e.target.checked })}
            />
            Catat juga sebagai transaksi pengeluaran grup
          </label>

          <button type="submit" className="btn btn-primary btn-block">
            Simpan Patungan
          </button>
        </form>
      </Modal>
    </div>
  );
}
