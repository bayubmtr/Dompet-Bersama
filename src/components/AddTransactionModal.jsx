import { useState, useRef } from 'react';
import { useApp } from '../context/appContext.js';
import Modal from './Modal.jsx';
import CurrencyInput from './CurrencyInput.jsx';
import { Camera, Loader2 } from 'lucide-react';
import { getTodayDate } from '../utils/helpers.js';
import Tesseract from 'tesseract.js';

export default function AddTransactionModal({ isOpen, onClose }) {
  const { groupCategories, groupWallets, state, dispatch, showToast } = useApp();
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({ 
    type: 'expense', 
    category_id: '', 
    wallet_id: '',
    amount: '', 
    description: '', 
    date: getTodayDate() 
  });

  const handleScanReceipt = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsScanning(true);
    showToast('Sedang memproses struk...', 'info');
    try {
      const { data: { text } } = await Tesseract.recognize(file, 'ind');
      const amountMatch = text.match(/(?:TOTAL|JUMLAH|Rp|IDR)\s*[:.]?\s*([\d.,]+)/i) || 
                          text.match(/([\d.,]+)\s*(?:TOTAL|JUMLAH|Rp|IDR)/i);
      if (amountMatch && amountMatch[1]) {
        const extractedAmount = amountMatch[1].replace(/[.,]/g, '');
        if (!isNaN(extractedAmount)) setForm(prev => ({ ...prev, amount: extractedAmount }));
      }
      const lines = text.split('\n').filter(line => line.trim().length > 3);
      if (lines.length > 0) setForm(prev => ({ ...prev, description: lines[0].trim() }));
      showToast('Scan berhasil!');
    } catch {
      showToast('Gagal memproses struk', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(form.amount);
    if (!form.amount || !form.category_id || !form.date) { showToast('Lengkapi semua field', 'error'); return; }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) { showToast('Nominal harus lebih dari Rp 0', 'error'); return; }
    dispatch({ 
      type: 'ADD_TRANSACTION', 
      payload: {
        group_id: state.currentGroup, 
        user_id: state.currentUser, 
        category_id: form.category_id,
        wallet_id: form.wallet_id || groupWallets[0]?.id || null,
        amount: numericAmount, 
        type: form.type, 
        description: form.description, 
        date: form.date,
      }
    });
    showToast('Transaksi ditambahkan');
    onClose();
    setForm({ type: 'expense', category_id: '', wallet_id: '', amount: '', description: '', date: getTodayDate() });
  };

  const expenseCats = groupCategories.filter(c => c.type === 'expense');
  const incomeCats = groupCategories.filter(c => c.type === 'income');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tambah Transaksi">
      <form onSubmit={handleSubmit}>
        <div className="toggle-group mb-16">
          <button type="button" className={form.type === 'expense' ? 'active' : ''} onClick={() => setForm({...form, type: 'expense', category_id: ''})}>Pengeluaran</button>
          <button type="button" className={form.type === 'income' ? 'active' : ''} onClick={() => setForm({...form, type: 'income', category_id: ''})}>Pemasukan</button>
        </div>

        <div className="form-group">
          <div className="flex items-center justify-between mb-8">
            <label className="form-label" style={{ marginBottom: 0 }}>Jumlah (Rp)</label>
            {form.type === 'expense' && (
              <button type="button" className="btn btn-secondary btn-sm" style={{ gap: 4 }} onClick={() => fileInputRef.current.click()} disabled={isScanning}>
                {isScanning ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                Scan
              </button>
            )}
            <input type="file" ref={fileInputRef} onChange={handleScanReceipt} accept="image/*" style={{ display: 'none' }} />
          </div>
          <CurrencyInput value={form.amount} onChange={(val) => setForm({...form, amount: val})} style={{ fontSize: '1.5rem' }} />
        </div>

        <div className="form-group">
          <label className="form-label">Kategori</label>
          <div className="cat-grid" style={{ maxHeight: '180px' }}>
            {(form.type === 'expense' ? expenseCats : incomeCats).map(cat => (
              <div key={cat.id} className={`cat-item ${form.category_id === cat.id ? 'selected' : ''}`} onClick={() => setForm({...form, category_id: cat.id})}>
                <div className="cat-icon" style={{ background: `${cat.color}20` }}>{cat.icon}</div>
                <span className="cat-name">{cat.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Deskripsi</label>
          <input className="form-input" type="text" placeholder="Contoh: Belanja" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
        </div>

        <div className="form-group">
          <label className="form-label">Tanggal</label>
          <input className="form-input" type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
        </div>

        {groupWallets.length > 0 && (
          <div className="form-group">
            <label className="form-label">Dompet / Sumber Dana</label>
            <select
              className="form-input"
              value={form.wallet_id || groupWallets[0]?.id || ''}
              onChange={e => setForm({ ...form, wallet_id: e.target.value })}
            >
              {groupWallets.map(w => (
                <option key={w.id} value={w.id}>{w.icon} {w.name}</option>
              ))}
            </select>
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-block mt-20" disabled={isScanning}>
          {isScanning ? 'Memproses...' : 'Tambah Transaksi'}
        </button>
      </form>
    </Modal>
  );
}
