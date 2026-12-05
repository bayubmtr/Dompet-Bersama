import { useState } from 'react';
import { useApp } from '../context/appContext.js';
import { Plus, Users, ArrowRight, Loader2 } from 'lucide-react';

export default function Onboarding() {
  const { state, dispatch, showToast } = useApp();
  const [view, setView] = useState('choice'); // 'choice', 'create', 'join'
  const [groupName, setGroupName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = (e) => {
    e.preventDefault();
    if (!groupName.trim()) return showToast('Nama grup wajib diisi', 'error');
    dispatch({ 
      type: 'CREATE_GROUP', 
      payload: { name: groupName, description: 'Grup utama saya' } 
    });
    showToast('Grup berhasil dibuat! Selamat datang.');
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (!code) return showToast('Kode undangan wajib diisi', 'error');
    if (code.length !== 6) return showToast('Kode undangan harus 6 karakter', 'error');

    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/groups/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${state.token}`,
        },
        body: JSON.stringify({ invite_code: code }),
      });

      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || 'Kode undangan tidak valid', 'error');
        return;
      }

      // Simpan grup ke state lokal dan aktifkan
      const group = data.group;
      dispatch({ type: 'UPSERT_GROUP', payload: { ...group, storage_mode: group.storage_mode || 'online' } });
      dispatch({ type: 'SWITCH_GROUP', payload: group.id });
      showToast(`Berhasil bergabung ke "${group.name}"! 🎉`);

    } catch {
      showToast('Tidak dapat terhubung ke server', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onboarding-container">
      <div className="onboarding-card animate-in">
        {view === 'choice' && (
          <>
            <div className="onboarding-header">
              <div className="onboarding-icon">🚀</div>
              <h1>Selamat Datang!</h1>
              <p>Mari mulai kelola keuangan kolaboratif Anda dengan langkah mudah.</p>
            </div>
            
            <div className="choice-grid">
              <button className="choice-card" onClick={() => setView('create')}>
                <div className="choice-icon create"><Plus size={24} /></div>
                <div className="choice-content">
                  <h3>Buat Grup Baru</h3>
                  <p>Mulai proyek baru atau kelola keuangan tim Anda sendiri.</p>
                </div>
                <ArrowRight size={18} className="arrow" />
              </button>

              <button className="choice-card" onClick={() => setView('join')}>
                <div className="choice-icon join"><Users size={24} /></div>
                <div className="choice-content">
                  <h3>Gabung Grup</h3>
                  <p>Punya kode undangan? Gabung ke tim yang sudah ada.</p>
                </div>
                <ArrowRight size={18} className="arrow" />
              </button>
            </div>
          </>
        )}

        {view === 'create' && (
          <form onSubmit={handleCreate}>
            <button type="button" onClick={() => setView('choice')} className="back-link">← Kembali</button>
            <h2>Nama Grup Anda</h2>
            <p className="mb-20">Gunakan nama tim, proyek, atau partner Anda.</p>
            <div className="form-group">
              <input 
                type="text" 
                className="form-input large" 
                placeholder="Contoh: Tim Creative"
                value={groupName}
                onChange={e => setGroupName(e.target.value)}
                autoFocus
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block py-16">
              Selesai & Mulai
            </button>
          </form>
        )}

        {view === 'join' && (
          <form onSubmit={handleJoin}>
            <button type="button" onClick={() => setView('choice')} className="back-link">← Kembali</button>
            <h2>Gabung Tim</h2>
            <p className="mb-20">Masukkan kode undangan yang dibagikan rekan Anda.</p>
            <div className="form-group">
              <input 
                type="text" 
                className="form-input large text-center uppercase" 
                placeholder="X7Y2Z9"
                value={inviteCode}
                onChange={e => setInviteCode(e.target.value.toUpperCase())}
                maxLength={6}
                autoFocus
                disabled={loading}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block py-16" disabled={loading}>
              {loading ? (
                <><Loader2 size={18} className="animate-spin" /> Mencari Grup...</>
              ) : 'Gabung Sekarang'}
            </button>
          </form>
        )}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .onboarding-container {
          min-height: 100vh;
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: calc(24px + var(--safe-top)) calc(24px + var(--safe-right)) calc(24px + var(--safe-bottom)) calc(24px + var(--safe-left));
          background: var(--bg-main);
        }
        .onboarding-card {
          width: 100%;
          max-width: 540px;
        }
        .onboarding-header {
          text-align: center;
          margin-bottom: 40px;
        }
        .onboarding-icon {
          font-size: 56px;
          margin-bottom: 20px;
        }
        .onboarding-card h1 {
          font-size: 2rem;
          font-weight: 800;
          margin-bottom: 12px;
          color: var(--text-primary);
        }
        .onboarding-card h2 {
          font-size: 1.5rem;
          font-weight: 800;
          margin-bottom: 8px;
          color: var(--text-primary);
        }
        .onboarding-card p {
          color: var(--text-secondary);
        }
        .choice-grid {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .choice-card {
          display: flex;
          align-items: center;
          gap: 20px;
          padding: 24px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 20px;
          text-align: left;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          width: 100%;
        }
        .choice-card:hover {
          border-color: var(--accent);
          transform: translateY(-2px);
          box-shadow: 0 12px 30px rgba(15, 157, 120, 0.12);
        }
        .choice-icon {
          width: 52px;
          height: 52px;
          border-radius: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .choice-icon.create { background: rgba(15, 157, 120, 0.12); color: var(--accent); }
        .choice-icon.join { background: rgba(16, 185, 129, 0.1); color: var(--success); }
        .choice-content { flex: 1; }
        .choice-content h3 { margin: 0 0 4px; font-size: 1.1rem; font-weight: 700; color: var(--text-primary); }
        .choice-content p { margin: 0; font-size: 0.85rem; color: var(--text-muted); line-height: 1.4; }
        .choice-card .arrow { opacity: 0; transform: translateX(-10px); transition: all 0.3s; color: var(--accent); }
        .choice-card:hover .arrow { opacity: 1; transform: translateX(0); }
        .form-input.large {
          font-size: 1.25rem;
          padding: 16px 20px;
          border-radius: 16px;
          background: var(--bg-card);
        }
        .back-link {
          background: none;
          border: none;
          color: var(--text-muted);
          font-size: 0.9rem;
          margin-bottom: 16px;
          cursor: pointer;
          padding: 0;
        }
      `}} />
    </div>
  );
}
