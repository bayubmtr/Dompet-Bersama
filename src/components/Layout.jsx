import { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/appContext.js';
import { getInitials, getAvatarColor } from '../utils/helpers.js';
import { LayoutDashboard, ArrowLeftRight, PiggyBank, Target, Users, BarChart3, Bell, Settings, HandCoins, ChevronDown, Plus, Check, Cloud, CloudOff, RefreshCw, Wallet, Repeat, ReceiptText } from 'lucide-react';
import Modal from './Modal.jsx';
import PullToRefresh from './PullToRefresh.jsx';

import AddTransactionModal from './AddTransactionModal.jsx';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Beranda' },
  { to: '/transactions', icon: ArrowLeftRight, label: 'Transaksi' },
  { isFab: true },
  { to: '/budget', icon: PiggyBank, label: 'Budget' },
  { to: '/settings', icon: Settings, label: 'Menu' },
];

const sidebarItems = [
  { section: 'UTAMA' },
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/transactions', icon: ArrowLeftRight, label: 'Transaksi' },
  { to: '/budget', icon: PiggyBank, label: 'Anggaran' },
  { section: 'KEUANGAN' },
  { to: '/wallets', icon: Wallet, label: 'Dompet' },
  { to: '/goals', icon: Target, label: 'Tabungan' },
  { to: '/debts', icon: HandCoins, label: 'Hutang/Piutang' },
  { to: '/recurring', icon: Repeat, label: 'Rutin' },
  { to: '/split-bills', icon: ReceiptText, label: 'Patungan' },
  { to: '/reports', icon: BarChart3, label: 'Laporan' },
  { section: 'LAINNYA' },
  { to: '/members', icon: Users, label: 'Anggota' },
  { to: '/settings', icon: Settings, label: 'Pengaturan' },
];

export default function Layout({ children }) {
  const { currentUser, currentGroup, unreadNotifications, state, dispatch, showToast, isOnline, refresh } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [showNotif, setShowNotif] = useState(false);
  const [showGroupSwitcher, setShowGroupSwitcher] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupMode, setNewGroupMode] = useState('local');

  // Minta izin push notifikasi sekali saat app pertama dibuka
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  const notifications = state.notifications || [];
  const groups = state.groups || [];
  const isGroupOnline = currentGroup?.storage_mode === 'online';

  const pageTitle = (() => {
    const p = location.pathname;
    if (p === '/') return 'Dashboard';
    if (p === '/transactions') return 'Transaksi';
    if (p === '/budget') return 'Anggaran';
    if (p === '/goals') return 'Tabungan';
    if (p === '/debts') return 'Hutang/Piutang';
    if (p === '/wallets') return 'Dompet';
    if (p === '/recurring') return 'Transaksi Rutin';
    if (p === '/split-bills') return 'Patungan';
    if (p === '/reports') return 'Laporan';
    if (p === '/members') return 'Anggota';
    if (p === '/settings') return 'Pengaturan';
    return 'Dompet Bersama';
  })();

  const handleSwitchGroup = (groupId) => {
    dispatch({ type: 'SWITCH_GROUP', payload: groupId });
    setShowGroupSwitcher(false);
    showToast('Grup berhasil diubah');
  };

  const handleCreateGroup = (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) { showToast('Nama grup wajib diisi', 'error'); return; }
    dispatch({ type: 'CREATE_GROUP', payload: { name: newGroupName, description: newGroupDesc, storage_mode: newGroupMode } });
    showToast(`Grup ${newGroupMode === 'online' ? 'Online' : 'Lokal'} berhasil dibuat!`);
    setNewGroupName('');
    setNewGroupDesc('');
    setNewGroupMode('local');
    setShowCreateGroup(false);
    setShowGroupSwitcher(false);
  };

  return (
    <div className="app-layout">
      {/* Sidebar (Desktop) */}
      <aside className="sidebar">
        <div className="sidebar-logo">💰 Dompet Bersama</div>

        <div
          onClick={() => setShowGroupSwitcher(true)}
          style={{ padding: '10px 14px', margin: '0 0 8px', background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', cursor: 'pointer', border: '1px solid var(--border)', transition: 'all .2s' }}
        >
          <div style={{ fontSize: '.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, marginBottom: 2 }}>Grup Aktif</div>
          <div className="flex items-center justify-between">
            <span style={{ fontSize: '.85rem', fontWeight: 600 }} className="truncate">{currentGroup?.name || 'Pilih Grup'}</span>
            <ChevronDown size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          </div>
        </div>

        {sidebarItems.map((item, i) =>
          item.section ? (
            <div key={i} className="sidebar-section">{item.section}</div>
          ) : (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => isActive ? 'active' : ''} end={item.to === '/'}>
              <item.icon size={20} />
              {item.label}
            </NavLink>
          )
        )}
      </aside>

      <div className="app-shell">
        <header className="top-header">
          <div style={{ flex: 1, minWidth: 0 }} onClick={() => setShowGroupSwitcher(true)} className="sidebar-hide-desktop" role="button">
            <h1>{pageTitle}</h1>
            <div className="subtitle flex items-center gap-8" style={{ cursor: 'pointer' }}>
              {currentGroup?.name || 'Dompet Bersama'}
              <ChevronDown size={12} className="show-mobile-only" />
              {isGroupOnline ? <Cloud size={10} style={{ color: 'var(--info)' }} /> : <CloudOff size={10} style={{ color: 'var(--text-muted)' }} />}
            </div>
          </div>
          
          <div className="header-actions" style={{ marginLeft: 'auto' }}>
            <div 
              style={{ 
                display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', 
                borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.03)',
                border: `1px solid ${!isOnline ? 'rgba(239,68,68,0.3)' : 'var(--border)'}`,
                fontSize: '.65rem', fontWeight: 600,
                color: !isOnline ? 'var(--danger)' : isGroupOnline ? 'var(--info)' : 'var(--text-muted)',
                transition: 'all .3s'
              }}
              title={!isOnline ? 'Tidak ada koneksi internet' : isGroupOnline ? 'Sinkronisasi Cloud Aktif' : 'Mode Offline'}
            >
              {!isOnline ? (
                <CloudOff size={12} />
              ) : isGroupOnline ? (
                state.syncStatus === 'syncing' ? <RefreshCw size={12} className="animate-spin" /> : <Cloud size={12} />
              ) : (
                <CloudOff size={12} />
              )}
              <span className="sidebar-hide-mobile">
                {!isOnline ? 'NO CONN' : isGroupOnline ? 'ONLINE' : 'OFFLINE'}
              </span>
            </div>
            
            <button onClick={() => { setShowNotif(true); dispatch({ type: 'MARK_NOTIFICATIONS_READ' }); }} className="btn-icon-header" style={{ position: 'relative' }}>
              <Bell size={18} />
              {unreadNotifications > 0 && <span className="notification-badge">{unreadNotifications}</span>}
            </button>

            {currentUser && (
              <div
                className="header-avatar"
                style={{ background: getAvatarColor(currentUser.name), cursor: 'pointer' }}
                onClick={() => navigate('/settings')}
                title="Pengaturan Akun"
              >
                {getInitials(currentUser.name)}
              </div>
            )}
          </div>
        </header>

        <PullToRefresh onRefresh={refresh}>
          <main className="main-content">
            {children}
          </main>
        </PullToRefresh>
      </div>

      <nav className="bottom-nav">
        {navItems.map((item) =>
          item.isFab ? (
            <div key="fab-placeholder" style={{ width: 60 }} />
          ) : (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => isActive ? 'active' : ''} end={item.to === '/'}>
              <item.icon size={22} />
              <span>{item.label}</span>
            </NavLink>
          )
        )}
      </nav>

      {/* Floating Button Mobile */}
      <button className="bottom-nav-fab" onClick={() => setShowQuickAdd(true)}>
        <Plus size={32} />
      </button>

      {/* Floating Button Desktop (Side) */}
      <button className="fab" onClick={() => setShowQuickAdd(true)}>
        <Plus size={24} />
      </button>

      <AddTransactionModal isOpen={showQuickAdd} onClose={() => setShowQuickAdd(false)} />

      {/* Switcher Modal */}
      <Modal isOpen={showGroupSwitcher} onClose={() => setShowGroupSwitcher(false)} title="Pilih Grup">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {groups.map(g => (
            <div
              key={g.id}
              onClick={() => handleSwitchGroup(g.id)}
              style={{
                padding: '14px 16px', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                background: g.id === state.currentGroup ? 'var(--accent-glow)' : 'var(--bg-card)',
                border: `1px solid ${g.id === state.currentGroup ? 'var(--accent)' : 'var(--border)'}`,
                display: 'flex', alignItems: 'center', gap: 12, transition: 'all .2s',
              }}
            >
              <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>
                {g.storage_mode === 'online' ? '🌐' : '🏠'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontWeight: 600 }}>{g.name}</span>
                  <span style={{ fontSize: '.6rem', padding: '2px 6px', borderRadius: 4, background: 'var(--bg-app)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                    {g.storage_mode === 'online' ? 'ONLINE' : 'OFFLINE'}
                  </span>
                  {g.storage_mode !== 'online' && (
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        if(confirm('Ubah grup ini jadi Online? Data akan disimpan di cloud dan Anda bisa mengundang orang lain. (Tidak bisa dikembalikan ke Offline)')) {
                          dispatch({ type: 'UPGRADE_GROUP', payload: g.id });
                          showToast('Grup sedang ditingkatkan...');
                        }
                      }}
                      style={{ fontSize: '.6rem', padding: '2px 6px', borderRadius: 4, background: 'var(--accent)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 }}
                    >
                      UPGRADE
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>{g.description || 'Grup Keuangan'}</div>
              </div>
              {g.id === state.currentGroup && <Check size={18} style={{ color: 'var(--accent)' }} />}
            </div>
          ))}
        </div>
        <button className="btn btn-secondary btn-block mt-20" onClick={() => setShowCreateGroup(true)}>
          <Plus size={16} /> Buat Grup Baru
        </button>

        {showCreateGroup && (
          <form onSubmit={handleCreateGroup} style={{ marginTop: 16, padding: 16, background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
            <div className="form-group">
              <label className="form-label">Nama Grup</label>
              <input className="form-input" value={newGroupName} onChange={e => setNewGroupName(e.target.value)} placeholder="Contoh: Dompet Rumah" />
            </div>
            <div className="form-group">
              <label className="form-label">Mode Penyimpanan</label>
              <div className="toggle-group" style={{ height: 40 }}>
                <button type="button" className={newGroupMode === 'local' ? 'active' : ''} onClick={() => setNewGroupMode('local')}>Offline (Lokal)</button>
                <button type="button" className={newGroupMode === 'online' ? 'active' : ''} onClick={() => setNewGroupMode('online')}>Online (Cloud)</button>
              </div>
            </div>
            <div className="flex gap-8 mt-16">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCreateGroup(false)}>Batal</button>
              <button type="submit" className="btn btn-primary btn-sm btn-block">Buat Grup</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Notification Panel */}
      <Modal 
        isOpen={showNotif} 
        onClose={() => setShowNotif(false)} 
        title="Notifikasi"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {notifications.length > 0 && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <button className="btn btn-secondary btn-sm" style={{ fontSize: '.7rem', flex: 1 }}
                onClick={() => dispatch({ type: 'MARK_NOTIFICATIONS_READ' })}>
                ✓ Baca Semua
              </button>
              <button className="btn btn-secondary btn-sm" style={{ fontSize: '.7rem', color: 'var(--danger)', flex: 1 }}
                onClick={() => dispatch({ type: 'CLEAR_NOTIFICATIONS' })}>
                Hapus
              </button>
            </div>
          )}

          {notifications.length === 0 ? (
            <div className="empty-state" style={{ padding: '32px 0' }}>
              <Bell size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>Belum ada notifikasi</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '.75rem', margin: '4px 0 0' }}>
                Notifikasi sync & aktivitas grup akan muncul di sini
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {notifications.map(n => {
                const icon = n.title?.includes('Transaksi') ? '💰'
                  : n.title?.includes('Anggota') ? '👥'
                  : n.title?.includes('Sync') ? '🔄'
                  : '🔔';
                const timeAgo = (() => {
                  const ts = n.createdAt || n.created_at;
                  if (!ts) return '';
                  const diff = Date.now() - new Date(ts).getTime();
                  if (Number.isNaN(diff) || diff < 0) return '';
                  if (diff < 60_000) return 'Baru saja';
                  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} menit lalu`;
                  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} jam lalu`;
                  return `${Math.floor(diff / 86_400_000)} hari lalu`;
                })();
                return (
                  <div key={n.id} style={{
                    padding: '14px',
                    borderRadius: 16,
                    background: n.read ? 'var(--bg-card)' : 'var(--accent-glow)',
                    border: `1px solid ${n.read ? 'var(--border)' : 'rgba(15,157,120,0.28)'}`,
                    display: 'flex', gap: 12, alignItems: 'flex-start',
                    transition: 'all .2s'
                  }}>
                    <div style={{ fontSize: '1.4rem', lineHeight: 1, flexShrink: 0, marginTop: 2 }}>{icon}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '.9rem', color: 'var(--text-primary)' }}>{n.title}</div>
                      <div style={{ fontSize: '.8rem', color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>{n.message}</div>
                      <div style={{ fontSize: '.7rem', color: 'var(--text-muted)', marginTop: 8 }}>{timeAgo}</div>
                    </div>
                    {!n.read && (
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0, marginTop: 4 }} />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

    </div>
  );
}
