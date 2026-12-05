import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '../context/appContext.js';
import { Users, CheckCircle2, AlertCircle, Loader2, ArrowLeft } from 'lucide-react';

export default function JoinGroup() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { state, dispatch, showToast } = useApp();
  const [groupInfo, setGroupInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    const lookupGroup = async () => {
      if (!code || code.length !== 6) {
        setError('Kode undangan tidak valid atau sudah kadaluarsa.');
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(
          `${import.meta.env.VITE_API_URL}/api/groups/preview/${code.toUpperCase()}`,
          { headers: { 'Authorization': `Bearer ${state.token}` } }
        );
        if (res.ok) {
          setGroupInfo(await res.json());
        } else if (res.status === 404) {
          setError('Kode undangan tidak ditemukan atau sudah tidak aktif.');
        } else {
          setGroupInfo({ invite_code: code.toUpperCase() });
        }
      } catch {
        setGroupInfo({ invite_code: code.toUpperCase() });
      } finally {
        setLoading(false);
      }
    };
    lookupGroup();
  }, [code, state.token]);

  const handleJoin = async () => {
    if (!state.currentUser) {
      localStorage.setItem('pending_invite_code', code);
      showToast('Silakan login dulu untuk bergabung', 'info');
      navigate('/auth');
      return;
    }
    setJoining(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/groups/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${state.token}`,
        },
        body: JSON.stringify({ invite_code: code.toUpperCase() }),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || 'Gagal bergabung ke grup', 'error'); return; }
      const group = data.group;
      dispatch({ type: 'UPSERT_GROUP', payload: { ...group, storage_mode: group.storage_mode || 'online' } });
      dispatch({ type: 'SWITCH_GROUP', payload: group.id });
      showToast(`Berhasil bergabung ke "${group.name}"! 🎉`);
      navigate('/');
    } catch {
      showToast('Tidak dapat terhubung ke server', 'error');
    } finally {
      setJoining(false);
    }
  };

  // Shared wrapper style
  const wrapper = {
    minHeight: '100dvh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'calc(24px + var(--safe-top)) calc(16px + var(--safe-right)) calc(24px + var(--safe-bottom)) calc(16px + var(--safe-left))',
    background: 'var(--bg-main)',
  };

  if (loading) return (
    <div style={{ ...wrapper, gap: 16, textAlign: 'center' }}>
      <Loader2 size={44} style={{ color: 'var(--info)', animation: 'spin 1s linear infinite' }} />
      <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
        Memverifikasi Undangan...
      </h2>
      <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '.875rem' }}>
        Kami sedang memeriksa kode undangan Anda.
      </p>
    </div>
  );

  if (error) return (
    <div style={{ ...wrapper, gap: 16, textAlign: 'center' }}>
      <div style={{ padding: 20, borderRadius: '50%', background: 'rgba(239,68,68,0.1)', color: 'var(--danger)' }}>
        <AlertCircle size={52} />
      </div>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
        Kode Tidak Valid
      </h2>
      <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '.875rem', maxWidth: 320 }}>{error}</p>
      <button className="btn btn-primary" style={{ marginTop: 8, minWidth: 160 }} onClick={() => navigate('/')}>
        Kembali ke Beranda
      </button>
    </div>
  );

  return (
    <div style={wrapper}>
      <div style={{
        width: '100%', maxWidth: 420,
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: 24,
        padding: '32px 24px',
        display: 'flex', flexDirection: 'column', gap: 20,
      }}>
        {/* Icon */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div style={{
            width: 80, height: 80, borderRadius: 24,
            background: 'rgba(15,157,120,0.12)', color: 'var(--accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Users size={44} />
          </div>
        </div>

        {/* Title */}
        <div style={{ textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 6px' }}>
            Undangan Diterima!
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '.875rem', margin: 0 }}>
            {groupInfo?.name ? `Anda diundang bergabung ke:` : 'Masukkan kode undangan:'}
          </p>
        </div>

        {/* Group Info Card */}
        <div style={{
          background: 'rgba(15,157,120,0.08)',
          border: '1px solid rgba(15,157,120,0.25)',
          borderRadius: 16, padding: '16px',
          textAlign: 'center',
        }}>
          {groupInfo?.name && (
            <div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 4 }}>
              {groupInfo.name}
            </div>
          )}
          {groupInfo?.member_count > 0 && (
            <div style={{ fontSize: '.75rem', color: 'var(--text-muted)', marginBottom: 10 }}>
              👥 {groupInfo.member_count} anggota aktif
            </div>
          )}
          <div style={{
            fontFamily: 'monospace', fontWeight: 800,
            fontSize: '1.6rem', letterSpacing: '.25em',
            color: 'var(--accent)',
          }}>
            {code?.toUpperCase()}
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            className="btn btn-primary btn-block"
            onClick={handleJoin}
            disabled={joining}
            style={{ padding: '14px 0', fontSize: '1rem', fontWeight: 700, gap: 10 }}
          >
            {joining
              ? <><Loader2 size={18} className="animate-spin" /> Sedang Bergabung...</>
              : <><CheckCircle2 size={18} /> Gabung Sekarang</>}
          </button>

          <button
            className="btn btn-secondary btn-block"
            onClick={() => navigate('/')}
            disabled={joining}
            style={{ padding: '14px 0', gap: 8 }}
          >
            <ArrowLeft size={16} /> Nanti Saja
          </button>
        </div>

        <p style={{ fontSize: '.72rem', color: 'var(--text-muted)', textAlign: 'center', margin: 0 }}>
          Dengan bergabung, Anda dapat melihat dan mengelola pengeluaran bersama anggota lainnya.
        </p>
      </div>
    </div>
  );
}
