import { useMemo, useState } from 'react';
import { useApp } from '../context/appContext.js';
import Modal from '../components/Modal.jsx';
import CurrencyInput from '../components/CurrencyInput.jsx';
import { formatCurrency, formatDateShort, getTodayDate } from '../utils/helpers.js';
import { Plus, ArrowLeftRight, Pencil, Trash2, Wallet } from 'lucide-react';

const WALLET_TYPES = [
  { id: 'cash', label: 'Tunai / Kas', icon: '💵' },
  { id: 'bank', label: 'Rekening Bank', icon: '🏦' },
  { id: 'ewallet', label: 'E-Wallet', icon: '📱' },
];

const WALLET_ICONS = ['💵', '🏦', '📱', '💳', '🪙', '💼', '🐷', '💎'];

export default function Wallets() {
  const { groupWallets, walletBalances, groupTransactions, state, dispatch, showToast } = useApp();
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [editWallet, setEditWallet] = useState(null);

  const [walletForm, setWalletForm] = useState({
    name: '',
    type: 'bank',
    icon: '🏦',
    initial_balance: '',
  });

  const [transferForm, setTransferForm] = useState({
    from_wallet_id: '',
    to_wallet_id: '',
    amount: '',
    description: '',
    date: getTodayDate(),
  });

  const totalBalance = useMemo(
    () => groupWallets.reduce((s, w) => s + (walletBalances[w.id] ?? 0), 0),
    [groupWallets, walletBalances]
  );

  const recentTransfers = useMemo(
    () => groupTransactions.filter((t) => t.type === 'transfer').slice(0, 8),
    [groupTransactions]
  );

  const openAddWallet = () => {
    setEditWallet(null);
    setWalletForm({ name: '', type: 'bank', icon: '🏦', initial_balance: '' });
    setShowWalletModal(true);
  };

  const openEditWallet = (w) => {
    setEditWallet(w);
    setWalletForm({
      name: w.name || '',
      type: w.type || 'bank',
      icon: w.icon || '🏦',
      initial_balance: String(w.initial_balance ?? 0),
    });
    setShowWalletModal(true);
  };

  const openTransfer = () => {
    if (groupWallets.length < 2) {
      showToast('Tambahkan minimal 2 dompet untuk melakukan transfer', 'error');
      return;
    }
    setTransferForm({
      from_wallet_id: groupWallets[0]?.id || '',
      to_wallet_id: groupWallets[1]?.id || '',
      amount: '',
      description: '',
      date: getTodayDate(),
    });
    setShowTransferModal(true);
  };

  const handleWalletSubmit = (e) => {
    e.preventDefault();
    if (!walletForm.name.trim()) {
      showToast('Nama dompet wajib diisi', 'error');
      return;
    }
    const payload = {
      name: walletForm.name.trim(),
      type: walletForm.type,
      icon: walletForm.icon,
      initial_balance: Number(walletForm.initial_balance) || 0,
    };
    if (editWallet) {
      dispatch({ type: 'UPDATE_WALLET', payload: { ...payload, id: editWallet.id } });
      showToast('Dompet diperbarui');
    } else {
      dispatch({ type: 'ADD_WALLET', payload });
      showToast('Dompet ditambahkan');
    }
    setShowWalletModal(false);
  };

  const handleTransferSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(transferForm.amount);
    if (!transferForm.from_wallet_id || !transferForm.to_wallet_id) {
      showToast('Pilih dompet asal dan tujuan', 'error');
      return;
    }
    if (transferForm.from_wallet_id === transferForm.to_wallet_id) {
      showToast('Dompet asal dan tujuan tidak boleh sama', 'error');
      return;
    }
    if (!transferForm.amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      showToast('Nominal transfer harus lebih dari Rp 0', 'error');
      return;
    }
    const fromW = groupWallets.find((w) => w.id === transferForm.from_wallet_id);
    const toW = groupWallets.find((w) => w.id === transferForm.to_wallet_id);
    dispatch({
      type: 'ADD_TRANSACTION',
      payload: {
        group_id: state.currentGroup,
        user_id: state.currentUser,
        category_id: null,
        wallet_id: transferForm.from_wallet_id,
        to_wallet_id: transferForm.to_wallet_id,
        amount: numericAmount,
        type: 'transfer',
        description: transferForm.description.trim() || `Transfer ${fromW?.name || ''} → ${toW?.name || ''}`,
        date: transferForm.date || getTodayDate(),
      },
    });
    showToast('Transfer antar dompet berhasil dicatat');
    setShowTransferModal(false);
  };

  const getTypeLabel = (typeId) => WALLET_TYPES.find((t) => t.id === typeId)?.label || 'Dompet';

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between gap-12 mb-16" style={{ flexWrap: 'wrap' }}>
        <div>
          <div className="page-title">Dompet & Rekening</div>
          <div className="page-subtitle">Pantau saldo tunai, bank, dan e-wallet</div>
        </div>
        <div className="flex gap-8">
          <button className="btn btn-secondary btn-sm" onClick={openTransfer}>
            <ArrowLeftRight size={15} /> Transfer
          </button>
          <button className="btn btn-primary btn-sm" onClick={openAddWallet}>
            <Plus size={16} /> Tambah
          </button>
        </div>
      </div>

      {/* Total Balance Summary */}
      <div className="card mb-20">
        <div className="flex items-center justify-between mb-8">
          <span className="text-sm text-muted">Total Saldo Semua Dompet</span>
          <span className="badge badge-info">{groupWallets.length} dompet</span>
        </div>
        <div
          className={`font-bold tabular-nums ${totalBalance >= 0 ? 'text-success' : 'text-danger'}`}
          style={{ fontSize: '1.5rem' }}
        >
          {formatCurrency(totalBalance)}
        </div>
        <div className="text-xs text-muted mt-8">
          Transfer antar dompet tidak memengaruhi total pemasukan atau pengeluaran.
        </div>
      </div>

      {/* Wallet List */}
      {groupWallets.length === 0 ? (
        <div className="empty-state">
          <Wallet size={56} />
          <h3>Belum ada dompet</h3>
          <p>Tambahkan rekening bank, uang tunai, atau e-wallet agar saldo terlacak per sumber dana</p>
          <button className="btn btn-primary" onClick={openAddWallet}>Tambah Dompet</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
          {groupWallets.map((w) => {
            const bal = walletBalances[w.id] ?? 0;
            return (
              <div key={w.id} className="card flex items-center justify-between gap-12" style={{ padding: '14px 16px' }}>
                <div className="flex items-center gap-12" style={{ minWidth: 0 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: 'var(--bg-input)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.35rem',
                      flexShrink: 0,
                    }}
                  >
                    {w.icon || '💳'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="font-semibold truncate">{w.name}</div>
                    <div className="text-xs text-muted">{getTypeLabel(w.type)}</div>
                  </div>
                </div>

                <div className="flex items-center gap-8" style={{ flexShrink: 0 }}>
                  <div className="text-right">
                    <div className={`font-bold tabular-nums ${bal >= 0 ? 'text-success' : 'text-danger'}`}>
                      {formatCurrency(bal)}
                    </div>
                    <div className="text-xs text-muted tabular-nums">
                      Awal: {formatCurrency(w.initial_balance || 0)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon"
                    style={{ width: 32, height: 32 }}
                    aria-label={`Edit ${w.name}`}
                    onClick={() => openEditWallet(w)}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-icon"
                    style={{ width: 32, height: 32 }}
                    aria-label={`Hapus ${w.name}`}
                    onClick={() => {
                      if (confirm(`Hapus dompet "${w.name}"? Riwayat transaksi lama tetap tersimpan.`)) {
                        dispatch({ type: 'DELETE_WALLET', payload: w.id });
                        showToast('Dompet dihapus');
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Transfers */}
      {recentTransfers.length > 0 && (
        <>
          <div className="section-header">
            <span className="section-title">Riwayat Transfer Antar Dompet</span>
          </div>
          <div className="tx-list">
            {recentTransfers.map((tx) => {
              const fromW = groupWallets.find((w) => w.id === tx.wallet_id);
              const toW = groupWallets.find((w) => w.id === tx.to_wallet_id);
              return (
                <div key={tx.id} className="tx-item" style={{ cursor: 'default' }}>
                  <div className="tx-icon" style={{ background: 'rgba(59,130,246,0.15)', color: 'var(--info)' }}>
                    <ArrowLeftRight size={18} />
                  </div>
                  <div className="tx-info">
                    <h4>{tx.description}</h4>
                    <p>
                      {fromW?.name || 'Dompet'} → {toW?.name || 'Dompet'}
                    </p>
                  </div>
                  <div className="tx-amount">
                    <div className="amount tabular-nums text-info">{formatCurrency(tx.amount)}</div>
                    <div className="date">{formatDateShort(tx.date)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Wallet Modal */}
      <Modal
        isOpen={showWalletModal}
        onClose={() => setShowWalletModal(false)}
        title={editWallet ? 'Edit Dompet' : 'Tambah Dompet'}
      >
        <form onSubmit={handleWalletSubmit}>
          <div className="form-group">
            <label className="form-label">Ikon</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {WALLET_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setWalletForm({ ...walletForm, icon: ic })}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 8,
                    border: walletForm.icon === ic ? '2px solid var(--accent)' : '1px solid var(--border)',
                    background: walletForm.icon === ic ? 'var(--accent-glow)' : 'transparent',
                    fontSize: '1.2rem',
                    cursor: 'pointer',
                  }}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Nama Dompet / Rekening</label>
            <input
              className="form-input"
              placeholder="Contoh: Bank BCA / Tunai / OVO"
              value={walletForm.name}
              onChange={(e) => setWalletForm({ ...walletForm, name: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Jenis</label>
            <select
              className="form-input"
              value={walletForm.type}
              onChange={(e) => setWalletForm({ ...walletForm, type: e.target.value })}
            >
              {WALLET_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.icon} {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Saldo Awal</label>
            <CurrencyInput
              value={walletForm.initial_balance}
              onChange={(val) => setWalletForm({ ...walletForm, initial_balance: val })}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block mt-20">
            {editWallet ? 'Simpan Perubahan' : 'Tambah Dompet'}
          </button>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        title="Transfer Antar Dompet"
      >
        <form onSubmit={handleTransferSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Dari Dompet</label>
              <select
                className="form-input"
                value={transferForm.from_wallet_id}
                onChange={(e) => setTransferForm({ ...transferForm, from_wallet_id: e.target.value })}
              >
                {groupWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.icon} {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Ke Dompet</label>
              <select
                className="form-input"
                value={transferForm.to_wallet_id}
                onChange={(e) => setTransferForm({ ...transferForm, to_wallet_id: e.target.value })}
              >
                {groupWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.icon} {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Nominal Transfer</label>
            <CurrencyInput
              value={transferForm.amount}
              onChange={(val) => setTransferForm({ ...transferForm, amount: val })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Tanggal</label>
            <input
              type="date"
              className="form-input"
              value={transferForm.date}
              onChange={(e) => setTransferForm({ ...transferForm, date: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Catatan (opsional)</label>
            <input
              className="form-input"
              placeholder="Contoh: Tarik tunai / Top up e-wallet"
              value={transferForm.description}
              onChange={(e) => setTransferForm({ ...transferForm, description: e.target.value })}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block mt-20">
            Catat Transfer
          </button>
        </form>
      </Modal>
    </div>
  );
}
