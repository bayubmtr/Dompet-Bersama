import { useState, useMemo, useRef } from 'react';
import { useApp } from '../context/appContext.js';
import Modal from '../components/Modal.jsx';
import CurrencyInput from '../components/CurrencyInput.jsx';
import { formatCurrency, formatDateShort, formatMonth, getTodayDate } from '../utils/helpers.js';
import { Plus, Search, Trash2, Camera, Loader2, Cloud, CloudCheck, CloudOff, ArrowLeftRight } from 'lucide-react';
import Tesseract from 'tesseract.js';

export default function Transactions() {
  const { groupTransactions, groupCategories, groupMembers, groupWallets, currentGroup, state, dispatch, showToast } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRef = useRef(null);

  const isOnline = currentGroup?.storage_mode === 'online';

  // Form state
  const [form, setForm] = useState({ type: 'expense', category_id: '', wallet_id: '', to_wallet_id: '', amount: '', description: '', date: getTodayDate() });

  const resetForm = () => setForm({ type: 'expense', category_id: '', wallet_id: groupWallets[0]?.id || '', to_wallet_id: '', amount: '', description: '', date: getTodayDate() });

  const openAdd = () => { resetForm(); setEditTx(null); setShowModal(true); };
  const openEdit = (tx) => {
    setForm({
      type: tx.type,
      category_id: tx.category_id || '',
      wallet_id: tx.wallet_id || groupWallets[0]?.id || '',
      to_wallet_id: tx.to_wallet_id || '',
      amount: String(tx.amount),
      description: tx.description || '',
      date: tx.date,
    });
    setEditTx(tx);
    setShowModal(true);
  };

  const handleScanReceipt = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsScanning(true);
    showToast('Sedang memproses struk...', 'info');

    try {
      const { data: { text } } = await Tesseract.recognize(file, 'ind', {
        logger: m => console.log(m)
      });

      console.log('OCR Text:', text);

      // Simple regex to find amount (Total / Jumlah / Rp)
      const amountMatch = text.match(/(?:TOTAL|JUMLAH|Rp|IDR)\s*[:.]?\s*([\d.,]+)/i) || 
                          text.match(/([\d.,]+)\s*(?:TOTAL|JUMLAH|Rp|IDR)/i);
      
      if (amountMatch && amountMatch[1]) {
        const extractedAmount = amountMatch[1].replace(/[.,]/g, '');
        if (!isNaN(extractedAmount)) {
          setForm(prev => ({ ...prev, amount: extractedAmount }));
          showToast('Jumlah berhasil diekstrak!');
        }
      }

      // Try to find merchant name (usually first lines)
      const lines = text.split('\n').filter(line => line.trim().length > 3);
      if (lines.length > 0) {
        setForm(prev => ({ ...prev, description: lines[0].trim() }));
      }

    } catch (error) {
      console.error('OCR Error:', error);
      showToast('Gagal memproses struk', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(form.amount);
    const isTransfer = form.type === 'transfer';
    if (!form.amount || (!isTransfer && !form.category_id) || !form.date) { showToast('Lengkapi semua field', 'error'); return; }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) { showToast('Nominal harus lebih dari Rp 0', 'error'); return; }
    const payload = {
      group_id: state.currentGroup,
      user_id: state.currentUser,
      category_id: isTransfer ? null : form.category_id,
      wallet_id: form.wallet_id || groupWallets[0]?.id || null,
      ...(isTransfer && form.to_wallet_id ? { to_wallet_id: form.to_wallet_id } : {}),
      amount: numericAmount,
      type: form.type,
      description: form.description,
      date: form.date,
    };
    if (editTx) {
      dispatch({ type: 'UPDATE_TRANSACTION', payload: { ...payload, id: editTx.id } });
      showToast('Transaksi diperbarui');
    } else {
      dispatch({ type: 'ADD_TRANSACTION', payload });
      showToast('Transaksi ditambahkan');
    }
    setShowModal(false); resetForm();
  };

  const handleDelete = (id) => {
    if (confirm('Hapus transaksi ini?')) {
      dispatch({ type: 'DELETE_TRANSACTION', payload: id });
      showToast('Transaksi dihapus');
    }
  };

  const availableMonths = useMemo(() => {
    const set = new Set();
    groupTransactions.forEach(t => {
      if (typeof t.date === 'string' && t.date.length >= 7) set.add(t.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [groupTransactions]);

  // Filtered transactions
  const filtered = useMemo(() => {
    let txs = [...groupTransactions];
    if (filter !== 'all') txs = txs.filter(t => t.type === filter);
    if (catFilter !== 'all') txs = txs.filter(t => t.category_id === catFilter);
    if (monthFilter !== 'all') txs = txs.filter(t => t.date?.startsWith(monthFilter));
    if (search) txs = txs.filter(t => t.description?.toLowerCase().includes(search.toLowerCase()));
    return txs;
  }, [groupTransactions, filter, catFilter, monthFilter, search]);

  const filteredSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    filtered.forEach(t => {
      const amt = Number(t.amount) || 0;
      if (t.type === 'income') income += amt;
      else if (t.type === 'expense') expense += amt;
    });
    return { income, expense, net: income - expense };
  }, [filtered]);

  // Group by date
  const grouped = useMemo(() => {
    const map = {};
    filtered.forEach(t => {
      const d = t.date;
      if (!map[d]) map[d] = [];
      map[d].push(t);
    });
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const expenseCats = groupCategories.filter(c => c.type === 'expense');
  const incomeCats = groupCategories.filter(c => c.type === 'income');

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="page-title">Transaksi</div>
          <div className="page-subtitle">{filtered.length} transaksi</div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openAdd}><Plus size={16}/> Tambah</button>
      </div>

      {/* Search */}
      <div className="search-bar">
        <Search />
        <input type="text" placeholder="Cari transaksi..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Filters */}
      <div className="filter-chips">
        {['all','expense','income'].map(f => (
          <button key={f} className={`filter-chip ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? 'Semua' : f === 'expense' ? '💸 Pengeluaran' : '💰 Pemasukan'}
          </button>
        ))}
      </div>
      <div className="form-row mb-16">
        <select className="form-input" value={catFilter} onChange={event => setCatFilter(event.target.value)} aria-label="Filter kategori">
          <option value="all">Semua kategori</option>
          {groupCategories.map(category => <option key={category.id} value={category.id}>{category.icon} {category.name}</option>)}
        </select>
        <select className="form-input" value={monthFilter} onChange={event => setMonthFilter(event.target.value)} aria-label="Filter bulan">
          <option value="all">Semua bulan</option>
          {availableMonths.map(m => <option key={m} value={m}>{formatMonth(m)}</option>)}
        </select>
      </div>

      {/* Ringkasan Filter */}
      {filtered.length > 0 && (
        <div className="card mb-16" style={{ padding: '12px 14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center' }}>
            <div>
              <div className="text-xs text-muted">Masuk</div>
              <div className="text-sm font-bold text-success tabular-nums">{formatCurrency(filteredSummary.income)}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Keluar</div>
              <div className="text-sm font-bold text-danger tabular-nums">{formatCurrency(filteredSummary.expense)}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Selisih</div>
              <div className={`text-sm font-bold tabular-nums ${filteredSummary.net >= 0 ? 'text-success' : 'text-danger'}`}>
                {filteredSummary.net > 0 ? '+' : ''}{formatCurrency(filteredSummary.net)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transaction List */}
      {grouped.length === 0 ? (
        <div className="empty-state">
          <ArrowLeftRightIcon size={64} />
          <h3>Belum ada transaksi</h3>
          <p>Tambahkan transaksi pertama Anda</p>
          <button className="btn btn-primary" onClick={openAdd}>Tambah Transaksi</button>
        </div>
      ) : (
        grouped.map(([date, txs]) => {
          const dayNet = txs.reduce((s, t) => {
            if (t.type === 'income') return s + (Number(t.amount) || 0);
            if (t.type === 'expense') return s - (Number(t.amount) || 0);
            return s;
          }, 0);
          return (
          <div key={date} style={{ marginBottom: 16 }}>
            <div className="flex items-center justify-between" style={{ fontSize: '.75rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8, textTransform: 'uppercase' }}>
              <span>{formatDateShort(date)}</span>
              <span className={`tabular-nums ${dayNet >= 0 ? 'text-success' : 'text-danger'}`}>
                {dayNet > 0 ? '+' : ''}{formatCurrency(dayNet)}
              </span>
            </div>
            <div className="tx-list">
              {txs.map(tx => {
                const isTransfer = tx.type === 'transfer';
                const cat = groupCategories.find(c => c.id === tx.category_id);
                const member = groupMembers.find(m => m.user_id === tx.user_id);
                const user = state.users?.find(u => u.id === tx.user_id);
                const actorName = member?.nickname || user?.name || 'Anggota';
                const fromWallet = groupWallets.find(w => w.id === tx.wallet_id);
                const toWallet = groupWallets.find(w => w.id === tx.to_wallet_id);
                return (
                  <div key={tx.id} className="tx-item animate-in" onClick={() => openEdit(tx)}>
                    <div
                      className="tx-icon"
                      style={{
                        background: isTransfer ? 'rgba(59,130,246,0.15)' : `${cat?.color || '#64748b'}20`,
                        color: isTransfer ? 'var(--info)' : undefined,
                      }}
                    >
                      {isTransfer ? <ArrowLeftRight size={18} /> : (cat?.icon || '📌')}
                    </div>
                    <div className="tx-info">
                      <h4>{tx.description || (isTransfer ? 'Transfer Dompet' : cat?.name)}</h4>
                      <p>
                        {isTransfer
                          ? `Transfer: ${fromWallet?.name || 'Dompet'} → ${toWallet?.name || 'Dompet'}`
                          : `${actorName} · ${cat?.name || 'Lainnya'}${fromWallet ? ` · ${fromWallet.name}` : ''}`}
                      </p>
                    </div>
                    <div className="tx-amount" style={{ textAlign: 'right' }}>
                      <div className={`amount tabular-nums ${isTransfer ? 'text-info' : tx.type}`}>
                        {isTransfer ? '' : tx.type === 'expense' ? '-' : '+'}
                        {formatCurrency(tx.amount)}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 4 }}>
                        {!isOnline ? (
                          <span title="Grup Offline" style={{ color: 'var(--text-muted)' }}><CloudOff size={12}/></span>
                        ) : tx._syncStatus === 'synced' ? (
                          <span title="Tersimpan di Cloud" style={{ color: '#10b981' }}><CloudCheck size={12}/></span>
                        ) : (
                          <span title="Menunggu Sinkronisasi" style={{ color: '#f59e0b' }}><Cloud size={12} className="animate-pulse"/></span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          );
        })
      )}

      {/* Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editTx ? 'Edit Transaksi' : 'Tambah Transaksi'}>
        <form onSubmit={handleSubmit}>
          {form.type !== 'transfer' && (
            <div className="toggle-group mb-16">
              <button type="button" className={form.type === 'expense' ? 'active' : ''} onClick={() => setForm({...form, type: 'expense', category_id: ''})}>Pengeluaran</button>
              <button type="button" className={form.type === 'income' ? 'active' : ''} onClick={() => setForm({...form, type: 'income', category_id: ''})}>Pemasukan</button>
            </div>
          )}

          <div className="form-group">
            <div className="flex items-center justify-between mb-8">
              <label className="form-label" style={{ marginBottom: 0 }}>Jumlah (Rp)</label>
              {form.type === 'expense' && (
                <button 
                  type="button" 
                  className="btn btn-secondary btn-sm" 
                  style={{ gap: 4 }}
                  onClick={() => fileInputRef.current.click()}
                  disabled={isScanning}
                >
                  {isScanning ? <Loader2 size={14} className="animate-pulse" /> : <Camera size={14} />}
                  Scan Struk
                </button>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleScanReceipt} 
                accept="image/*" 
                style={{ display: 'none' }} 
              />
            </div>
            <CurrencyInput
              value={form.amount}
              onChange={(val) => setForm({...form, amount: val})}
              className="form-input"
              style={{ fontSize: '1.5rem' }}
            />
          </div>

          {form.type !== 'transfer' && (
            <div className="form-group">
              <label className="form-label">Kategori</label>
              <div className="cat-grid" style={{ maxHeight: '180px', overflowY: 'auto', paddingRight: '4px' }}>
                {(form.type === 'expense' ? expenseCats : incomeCats).map(cat => (
                  <div key={cat.id} className={`cat-item ${form.category_id === cat.id ? 'selected' : ''}`} onClick={() => setForm({...form, category_id: cat.id})}>
                    <div className="cat-icon" style={{ background: `${cat.color}20` }}>{cat.icon}</div>
                    <span className="cat-name">{cat.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {groupWallets.length > 0 && form.type !== 'transfer' && (
            <div className="form-group">
              <label className="form-label">Dompet / Sumber Dana</label>
              <select className="form-input" value={form.wallet_id || groupWallets[0]?.id || ''} onChange={e => setForm({...form, wallet_id: e.target.value})}>
                {groupWallets.map(w => (
                  <option key={w.id} value={w.id}>{w.icon} {w.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Deskripsi</label>
            <input className="form-input" type="text" placeholder="Contoh: Belanja bulanan" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
          </div>

          <div className="form-group">
            <label className="form-label">Tanggal</label>
            <input className="form-input" type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
          </div>

          <div className="flex gap-8 mt-20">
            {editTx && <button type="button" className="btn btn-danger" onClick={() => { handleDelete(editTx.id); setShowModal(false); }}><Trash2 size={16}/></button>}
            <button type="submit" className="btn btn-primary btn-block" disabled={isScanning}>
              {isScanning ? 'Memproses...' : editTx ? 'Simpan' : 'Tambah'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ArrowLeftRightIcon(props) {
  return <svg xmlns="http://www.w3.org/2000/svg" width={props.size||24} height={props.size||24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>;
}
