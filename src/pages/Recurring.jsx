import { useMemo, useState } from 'react';
import { useApp } from '../context/appContext.js';
import Modal from '../components/Modal.jsx';
import CurrencyInput from '../components/CurrencyInput.jsx';
import { formatCurrency, formatDate, getTodayDate } from '../utils/helpers.js';
import { Plus, Repeat, Play, Pencil, Trash2, PauseCircle, PlayCircle } from 'lucide-react';

export default function Recurring() {
  const { groupRecurring, groupCategories, groupWallets, dispatch, showToast } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState({
    type: 'expense',
    amount: '',
    category_id: '',
    wallet_id: '',
    description: '',
    frequency: 'monthly',
    next_run_date: getTodayDate(),
  });

  const today = getTodayDate();

  const monthlyEstimates = useMemo(() => {
    let income = 0;
    let expense = 0;
    groupRecurring
      .filter((r) => r.is_active !== false)
      .forEach((r) => {
        const amt = Number(r.amount) || 0;
        const monthlyFactor = r.frequency === 'weekly' ? 4 : 1;
        if (r.type === 'income') income += amt * monthlyFactor;
        else expense += amt * monthlyFactor;
      });
    return { income, expense };
  }, [groupRecurring]);

  const sortedItems = useMemo(
    () => [...groupRecurring].sort((a, b) => (a.next_run_date || '').localeCompare(b.next_run_date || '')),
    [groupRecurring]
  );

  const openAdd = () => {
    setEditItem(null);
    setForm({
      type: 'expense',
      amount: '',
      category_id: '',
      wallet_id: groupWallets[0]?.id || '',
      description: '',
      frequency: 'monthly',
      next_run_date: getTodayDate(),
    });
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditItem(item);
    setForm({
      type: item.type || 'expense',
      amount: String(item.amount || ''),
      category_id: item.category_id || '',
      wallet_id: item.wallet_id || '',
      description: item.description || '',
      frequency: item.frequency || 'monthly',
      next_run_date: item.next_run_date || getTodayDate(),
    });
    setShowModal(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(form.amount);
    if (!form.description.trim() || !form.category_id || !form.amount || !form.next_run_date) {
      showToast('Lengkapi deskripsi, kategori, nominal, dan jadwal', 'error');
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      showToast('Nominal harus lebih dari Rp 0', 'error');
      return;
    }
    const payload = {
      type: form.type,
      amount: numericAmount,
      category_id: form.category_id,
      wallet_id: form.wallet_id || null,
      description: form.description.trim(),
      frequency: form.frequency,
      next_run_date: form.next_run_date,
    };

    if (editItem) {
      dispatch({ type: 'UPDATE_RECURRING', payload: { ...payload, id: editItem.id } });
      showToast('Transaksi rutin diperbarui');
    } else {
      dispatch({ type: 'ADD_RECURRING', payload });
      showToast('Transaksi rutin ditambahkan');
    }
    setShowModal(false);
  };

  const expenseCats = groupCategories.filter((c) => c.type === 'expense');
  const incomeCats = groupCategories.filter((c) => c.type === 'income');

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-16">
        <div>
          <div className="page-title">Transaksi Rutin</div>
          <div className="page-subtitle">Jadwal gaji, tagihan, dan langganan berkala</div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openAdd}>
          <Plus size={16} /> Tambah
        </button>
      </div>

      {/* Summary */}
      <div className="grid-cols-2 mb-20">
        <div className="stat-card income">
          <div className="stat-label">Estimasi Masuk / Bln</div>
          <div className="stat-value text-success tabular-nums" style={{ fontSize: '1.05rem' }}>
            {formatCurrency(monthlyEstimates.income)}
          </div>
        </div>
        <div className="stat-card expense">
          <div className="stat-label">Estimasi Keluar / Bln</div>
          <div className="stat-value text-danger tabular-nums" style={{ fontSize: '1.05rem' }}>
            {formatCurrency(monthlyEstimates.expense)}
          </div>
        </div>
      </div>

      {/* List */}
      {sortedItems.length === 0 ? (
        <div className="empty-state">
          <Repeat size={56} />
          <h3>Belum ada transaksi rutin</h3>
          <p>Catat tagihan bulanan, gaji, atau langganan agar tidak terlewat</p>
          <button className="btn btn-primary" onClick={openAdd}>Buat Jadwal Rutin</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {sortedItems.map((item) => {
            const cat = groupCategories.find((c) => c.id === item.category_id);
            const wallet = groupWallets.find((w) => w.id === item.wallet_id);
            const isActive = item.is_active !== false;
            const isDue = isActive && item.next_run_date && item.next_run_date <= today;

            return (
              <div
                key={item.id}
                className="card"
                style={{
                  padding: '14px 16px',
                  opacity: isActive ? 1 : 0.65,
                  borderColor: isDue ? 'rgba(245, 158, 11, 0.5)' : 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-12">
                  <div className="flex items-center gap-12" style={{ minWidth: 0 }}>
                    <div
                      className="tx-icon"
                      style={{ background: `${cat?.color || '#64748b'}20` }}
                    >
                      {cat?.icon || '🔁'}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="font-semibold truncate">{item.description}</div>
                      <div className="text-xs text-muted">
                        {item.frequency === 'weekly' ? 'Mingguan' : 'Bulanan'} · {cat?.name || 'Lainnya'}
                        {wallet ? ` · ${wallet.name}` : ''}
                      </div>
                      <div className="flex items-center gap-6 mt-4" style={{ flexWrap: 'wrap' }}>
                        <span className={`badge ${isDue ? 'badge-danger' : 'badge-secondary'}`}>
                          {isDue ? 'Jatuh Tempo: ' : 'Berikutnya: '}
                          {formatDate(item.next_run_date)}
                        </span>
                        {!isActive && <span className="badge badge-secondary">Dijeda</span>}
                      </div>
                    </div>
                  </div>

                  <div className="text-right" style={{ flexShrink: 0 }}>
                    <div className={`font-bold tabular-nums ${item.type === 'income' ? 'text-success' : 'text-danger'}`}>
                      {item.type === 'income' ? '+' : '-'}
                      {formatCurrency(item.amount)}
                    </div>
                  </div>
                </div>

                <div className="flex gap-8 mt-12 pt-12 border-t" style={{ paddingTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    disabled={!isActive}
                    onClick={() => {
                      dispatch({ type: 'RUN_RECURRING', payload: item.id });
                      showToast(`"${item.description}" dicatat & jadwal berikutnya diperbarui`);
                    }}
                  >
                    <Play size={14} /> Catat Sekarang
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    title={isActive ? 'Jeda jadwal' : 'Aktifkan jadwal'}
                    onClick={() => {
                      dispatch({ type: 'UPDATE_RECURRING', payload: { id: item.id, is_active: !isActive } });
                      showToast(isActive ? 'Jadwal dijeda' : 'Jadwal diaktifkan');
                    }}
                  >
                    {isActive ? <PauseCircle size={15} /> : <PlayCircle size={15} />}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label={`Edit ${item.description}`}
                    onClick={() => openEdit(item)}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    aria-label={`Hapus ${item.description}`}
                    onClick={() => {
                      if (confirm(`Hapus jadwal "${item.description}"?`)) {
                        dispatch({ type: 'DELETE_RECURRING', payload: item.id });
                        showToast('Transaksi rutin dihapus');
                      }
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editItem ? 'Edit Transaksi Rutin' : 'Tambah Transaksi Rutin'}
      >
        <form onSubmit={handleSubmit}>
          <div className="toggle-group mb-16">
            <button
              type="button"
              className={form.type === 'expense' ? 'active' : ''}
              onClick={() => setForm({ ...form, type: 'expense', category_id: '' })}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              className={form.type === 'income' ? 'active' : ''}
              onClick={() => setForm({ ...form, type: 'income', category_id: '' })}
            >
              Pemasukan
            </button>
          </div>

          <div className="form-group">
            <label className="form-label">Deskripsi</label>
            <input
              className="form-input"
              placeholder="Contoh: Tagihan Internet / Gaji Bulanan"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Nominal</label>
            <CurrencyInput
              value={form.amount}
              onChange={(val) => setForm({ ...form, amount: val })}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Kategori</label>
              <select
                className="form-input"
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              >
                <option value="">Pilih kategori</option>
                {(form.type === 'expense' ? expenseCats : incomeCats).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Frekuensi</label>
              <select
                className="form-input"
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
              >
                <option value="monthly">Bulanan</option>
                <option value="weekly">Mingguan</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Jadwal Berikutnya</label>
              <input
                type="date"
                className="form-input"
                value={form.next_run_date}
                onChange={(e) => setForm({ ...form, next_run_date: e.target.value })}
              />
            </div>

            {groupWallets.length > 0 && (
              <div className="form-group">
                <label className="form-label">Dompet</label>
                <select
                  className="form-input"
                  value={form.wallet_id}
                  onChange={(e) => setForm({ ...form, wallet_id: e.target.value })}
                >
                  <option value="">Tanpa dompet spesifik</option>
                  {groupWallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.icon} {w.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-block mt-20">
            {editItem ? 'Simpan Perubahan' : 'Simpan Jadwal'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
