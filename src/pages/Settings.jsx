import { useApp } from '../context/appContext.js';
import { getInitials, getAvatarColor } from '../utils/helpers.js';
import { createDemoData } from '../data/demoData.js';
import { exportTextFile } from '../services/nativeExport.js';
import { useNavigate } from 'react-router-dom';
import {
  Download, Upload, Cloud, CloudOff, Trash2, LogOut, ChevronRight,
  User, Shield, Tag, RefreshCw, CheckCircle2, Clock,
  Pencil, Plus, X, AlertTriangle, Copy, Info,
  Target, HandCoins, BarChart3, Sparkles, Wallet, Repeat, ReceiptText, MessageCircle
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { useEffect, useState } from 'react';
import {
  CURRENT_WEB_BUILD,
  CURRENT_WEB_VERSION,
  checkForAppUpdate,
  fetchWebVersionManifest,
  getInstalledAppInfo,
} from '../services/appVersion.js';

function SettingRow({ icon, iconBg = 'rgba(15,157,120,0.14)', iconColor = 'var(--accent)', label, sub, right, onClick, danger }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 14, padding: '13px 16px',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'background .15s',
        borderRadius: 0,
      }}
      className={onClick ? 'settings-row-clickable' : ''}
    >
      <div style={{
        width: 34, height: 34, borderRadius: 9, flexShrink: 0,
        background: danger ? 'rgba(239,68,68,0.12)' : iconBg,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: danger ? 'var(--danger)' : iconColor
      }}>
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '.875rem', fontWeight: 500, color: danger ? 'var(--danger)' : 'var(--text-primary)' }}>{label}</div>
        {sub && <div style={{ fontSize: '.72rem', color: 'var(--text-muted)', marginTop: 1 }}>{sub}</div>}
      </div>
      {right && <div style={{ flexShrink: 0, fontSize: '.8rem', color: 'var(--text-muted)' }}>{right}</div>}
      {onClick && <ChevronRight size={15} style={{ flexShrink: 0, color: 'var(--text-muted)', opacity: 0.5 }} />}
    </div>
  );
}

function SettingsSection({ title, children }) {
  return (
    <div style={{ marginBottom: 28 }}>
      {title && (
        <div style={{ fontSize: '.68rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '.08em', textTransform: 'uppercase', padding: '0 4px 8px' }}>
          {title}
        </div>
      )}
      <div style={{
        background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)', overflow: 'hidden'
      }}>
        {Array.isArray(children) ? children.map((child, i) => (
          <div key={i}>
            {child}
            {i < children.filter(Boolean).length - 1 && (
              <div style={{ height: 1, background: 'var(--border)', marginLeft: 62 }} />
            )}
          </div>
        )) : children}
      </div>
    </div>
  );
}

export default function Settings() {
  const { currentUser, currentGroup, isAdmin, currentMember, state, dispatch, showToast, isOnline, lastSyncTime } = useApp();
  const navigate = useNavigate();
  const [modal, setModal] = useState(null); // 'edit-group' | 'category' | 'changelog'
  const [groupForm, setGroupForm] = useState({ name: '', description: '' });
  const [catForm, setCatForm] = useState({ name: '', icon: '📌', type: 'expense' });
  const [editCategory, setEditCategory] = useState(null);
  const [installedInfo, setInstalledInfo] = useState({
    platform: 'web',
    version: CURRENT_WEB_VERSION,
    build: CURRENT_WEB_BUILD,
  });
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckResult, setUpdateCheckResult] = useState(null);
  const [releaseNotes, setReleaseNotes] = useState(null);

  useEffect(() => {
    let active = true;
    getInstalledAppInfo().then((info) => {
      if (active) setInstalledInfo(info);
    }).catch(() => {});
    fetchWebVersionManifest().then((manifest) => {
      if (active && manifest) setReleaseNotes(manifest);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const result = await checkForAppUpdate({ ignoreDismissed: true });
      setUpdateCheckResult(result);
      if (result?.hasUpdate) {
        window.dispatchEvent(new CustomEvent('dompet:open-update', { detail: { ...result, openAsModal: true } }));
      } else {
        showToast(`Aplikasi sudah menggunakan versi terbaru (v${installedInfo.version})`);
      }
    } catch {
      showToast('Gagal memeriksa pembaruan', 'error');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const isGroupOnline = currentGroup?.storage_mode === 'online';
  const pendingSync = state.syncQueue?.length || 0;
  const customCats = state.categories?.filter(c => c.group_id === state.currentGroup && !c.is_deleted) || [];

  const openEditGroup = () => {
    setGroupForm({ name: currentGroup?.name || '', description: currentGroup?.description || '' });
    setModal('edit-group');
  };

  const handleUpdateGroup = (e) => {
    e.preventDefault();
    if (!groupForm.name.trim()) return;
    dispatch({ type: 'UPDATE_GROUP', payload: { ...currentGroup, ...groupForm } });
    setModal(null);
    showToast('Info grup diperbarui');
  };

  const openAddCategory = () => {
    setEditCategory(null);
    setCatForm({ name: '', icon: '📌', type: 'expense' });
    setModal('category');
  };

  const openEditCategory = (category) => {
    setEditCategory(category);
    setCatForm({ name: category.name, icon: category.icon || '📌', type: category.type || 'expense' });
    setModal('category');
  };

  const handleCategorySubmit = (e) => {
    e.preventDefault();
    if (!catForm.name.trim()) return;
    if (editCategory) {
      dispatch({ type: 'UPDATE_CATEGORY', payload: { ...editCategory, ...catForm, updated_at: new Date().toISOString() } });
    } else {
      dispatch({ type: 'ADD_CATEGORY', payload: catForm });
    }
    setCatForm({ name: '', icon: '📌', type: 'expense' });
    setEditCategory(null);
    setModal(null);
    showToast(editCategory ? 'Kategori diperbarui' : 'Kategori ditambahkan');
  };

  const handleExport = async () => {
    try {
      const backupData = {
        ...state,
        exportedAt: new Date().toISOString(),
        version: installedInfo.version || '1.4.0'
      };
      const res = await exportTextFile({
        filename: `dompet-backup-${Date.now()}.json`,
        mimeType: 'application/json',
        content: JSON.stringify(backupData, null, 2),
      });
      if (res?.platform === 'android') {
        showToast(res.savedToDownloads ? 'Backup tersimpan di Download & siap dibagikan' : 'Backup siap disimpan / dibagikan');
      } else {
        showToast('Backup berhasil diunduh');
      }
    } catch {
      showToast('Gagal mengekspor backup', 'error');
    }
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const imported = JSON.parse(evt.target.result);
          // Validasi: pastikan ini file backup yang valid
          if (!imported.transactions && !imported.groups) {
            showToast('File backup tidak valid', 'error');
            return;
          }
          if (!confirm(`Restore data dari backup tertanggal ${imported.exportedAt ? new Date(imported.exportedAt).toLocaleString('id-ID') : 'tidak diketahui'}?\n\nData saat ini akan ditimpa.`)) return;
          // Merge data backup ke state (pertahankan token & user saat ini)
          dispatch({ 
            type: 'MERGE_DATA', 
            payload: {
              transactions: imported.transactions || [],
              groups: imported.groups || [],
              members: imported.members || [],
              categories: imported.categories || [],
              budgets: imported.budgets || [],
              savingsGoals: imported.savingsGoals || [],
              debtRecords: imported.debtRecords || [],
              wallets: imported.wallets || [],
              recurringTransactions: imported.recurringTransactions || [],
              splitBills: imported.splitBills || [],
            }
          });
          showToast('Data berhasil di-restore dari backup!');
        } catch {
          showToast('Gagal membaca file backup', 'error');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const copyInvite = () => {
    navigator.clipboard?.writeText(currentGroup?.invite_code || '');
    showToast('Kode undangan disalin');
  };

  return (
    <div style={{ paddingBottom: 80 }}>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>Lainnya</div>
        <div style={{ fontSize: '.85rem', color: 'var(--text-muted)', marginTop: 2 }}>Akses fitur dan pengaturan aplikasi</div>
      </div>

      <div style={{ fontSize: '.68rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '.08em', textTransform: 'uppercase', padding: '0 4px 12px' }}>
        Menu Utama
      </div>
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(2, 1fr)', 
        gap: 12, 
        marginBottom: 32 
      }}>
        <div 
          onClick={() => navigate('/goals')}
          className="card animate-in" 
          style={{ padding: 16, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(245,158,11,0.15)', color: 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <Target size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: '.9rem' }}>Tabungan</div>
          <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Target & progress</div>
        </div>

        <div 
          onClick={() => navigate('/debts')}
          className="card animate-in" 
          style={{ padding: 16, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(16,185,129,0.15)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <HandCoins size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: '.9rem' }}>Hutang</div>
          <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Catat pinjaman</div>
        </div>

        <div 
          onClick={() => navigate('/wallets')}
          className="card animate-in" 
          style={{ padding: 16, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(15,157,120,0.15)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <Wallet size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: '.9rem' }}>Dompet</div>
          <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Rekening & transfer</div>
        </div>

        <div 
          onClick={() => navigate('/recurring')}
          className="card animate-in" 
          style={{ padding: 16, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(13,148,136,0.15)', color: '#2dd4bf', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <Repeat size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: '.9rem' }}>Rutin</div>
          <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Jadwal berkala</div>
        </div>

        <div 
          onClick={() => navigate('/split-bills')}
          className="card animate-in" 
          style={{ padding: 16, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(236,72,153,0.15)', color: '#f472b6', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <ReceiptText size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: '.9rem' }}>Patungan</div>
          <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Split bill anggota</div>
        </div>

        <div 
          onClick={() => navigate('/reports')}
          className="card animate-in" 
          style={{ padding: 16, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(59,130,246,0.15)', color: 'var(--info)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <BarChart3 size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: '.9rem' }}>Laporan</div>
          <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>Analisis & ekspor</div>
        </div>
      </div>

      {/* Account Section */}
      {currentUser && (
        <div style={{ marginBottom: 28 }}>
          {/* Profile Card */}
          <div style={{
            background: 'rgba(15,157,120,0.1)',
            border: '1px solid rgba(15,157,120,0.25)', borderRadius: 'var(--radius-lg)',
            padding: '20px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 16
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16,
              background: getAvatarColor(currentUser.name),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: '1.3rem', color: '#fff', flexShrink: 0
            }}>
              {getInitials(currentUser.name)}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{currentUser.name}</div>
              <div style={{ fontSize: '.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{currentUser.email}</div>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 8,
                fontSize: '.65rem', fontWeight: 700, padding: '3px 8px', borderRadius: 20,
                background: 'rgba(16,185,129,0.12)', color: 'var(--success)'
              }}>
                <CheckCircle2 size={10} /> Akun Terverifikasi
              </div>
            </div>
          </div>

          <SettingsSection title="Akun">
            <SettingRow
              icon={<LogOut size={16} />}
              iconBg="rgba(239,68,68,0.12)" iconColor="var(--danger)"
              label="Keluar dari Akun"
              sub="Sesi Anda akan diakhiri"
              danger
              onClick={() => {
                if (confirm('Yakin ingin keluar?')) {
                  dispatch({ type: 'LOGOUT' });
                }
              }}
            />
          </SettingsSection>
        </div>
      )}

      {/* Active Group */}
      {currentGroup && (
        <SettingsSection title="Grup Aktif">
          <div style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 34, height: 34, borderRadius: 9, flexShrink: 0,
              background: isGroupOnline ? 'rgba(59,130,246,0.15)' : 'rgba(107,114,128,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.1rem'
            }}>
              {isGroupOnline ? '🌐' : '🏠'}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 700 }}>{currentGroup.name}</span>
                <span style={{
                  fontSize: '.58rem', fontWeight: 800, padding: '2px 7px', borderRadius: 20,
                  background: isGroupOnline ? 'rgba(59,130,246,0.15)' : 'rgba(107,114,128,0.15)',
                  color: isGroupOnline ? 'var(--info)' : 'var(--text-muted)'
                }}>
                  {isGroupOnline ? 'ONLINE' : 'OFFLINE'}
                </span>
              </div>
              <div style={{ fontSize: '.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {currentGroup.description || 'Tanpa deskripsi'}
              </div>
            </div>
            {isAdmin && (
              <button className="btn btn-secondary btn-sm" onClick={openEditGroup} style={{ gap: 6 }}>
                <Pencil size={13} /> Info
              </button>
            )}
          </div>

          <div style={{ height: 1, background: 'var(--border)', marginLeft: 62 }} />
          <SettingRow
            icon={<User size={16} />}
            iconBg="rgba(15,157,120,0.14)" iconColor="var(--accent)"
            label="Kelola Anggota"
            sub={`${state.members?.filter(m => m.group_id === state.currentGroup && m.is_active && !m.is_deleted)?.length || 0} orang bergabung`}
            onClick={() => navigate('/members')}
          />

          <div style={{ height: 1, background: 'var(--border)', marginLeft: 62 }} />
          <SettingRow
            icon={<LogOut size={16} />}
            iconBg="rgba(239,68,68,0.12)" iconColor="var(--danger)"
            label="Keluar dari Grup"
            sub="Anda tidak lagi memiliki akses ke data grup ini"
            danger
            onClick={() => {
              if (currentMember?.role === 'owner') {
                showToast('Alihkan peran pemilik ke anggota lain sebelum keluar', 'error');
                navigate('/members');
                return;
              }
              if (confirm('Yakin ingin keluar dari grup ini?')) {
                dispatch({ type: 'UPDATE_MEMBER', payload: { ...currentMember, is_active: false, is_deleted: true } });
                showToast('Berhasil keluar dari grup');
                // Redirect ke Dashboard akan otomatis switch group jika tersedia
              }
            }}
          />

          {isGroupOnline && (
            <>
              <div style={{ height: 1, background: 'var(--border)', marginLeft: 62 }} />
              <div
                onClick={copyInvite}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 16px', cursor: 'pointer' }}
                className="settings-row-clickable"
              >
                <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>Kode Undangan</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '.95rem', color: 'var(--accent)', letterSpacing: '.1em' }}>
                    {currentGroup.invite_code}
                  </span>
                  <Copy size={13} style={{ color: 'var(--text-muted)' }} />
                </div>
              </div>
            </>
          )}
        </SettingsSection>
      )}

      {/* Sync Status */}
      <SettingsSection title="Status Sinkronisasi">
        <div style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 34, height: 34, borderRadius: 9, flexShrink: 0,
            background: !isGroupOnline
              ? 'rgba(107,114,128,0.15)'
              : !isOnline
                ? 'rgba(245,158,11,0.15)'
                : pendingSync > 0
                  ? 'rgba(245,158,11,0.15)'
                  : 'rgba(16,185,129,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: !isGroupOnline
              ? 'var(--text-muted)'
              : !isOnline
                ? 'var(--warning)'
                : pendingSync > 0
                  ? 'var(--warning)'
                  : 'var(--success)'
          }}>
            {!isGroupOnline
              ? <CloudOff size={16} />
              : !isOnline
                ? <AlertTriangle size={16} />
                : pendingSync > 0
                  ? <RefreshCw size={16} className="animate-spin" />
                  : <CheckCircle2 size={16} />}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: '.875rem' }}>
              {!isGroupOnline
                ? 'Mode Offline'
                : !isOnline
                  ? 'Tidak Ada Koneksi'
                  : pendingSync > 0
                    ? 'Sedang Menyinkronkan'
                    : 'Data Tersinkronisasi'}
            </div>
            <div style={{ fontSize: '.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {!isGroupOnline
                ? 'Data hanya tersimpan di perangkat ini'
                : !isOnline
                  ? `Sinkronisasi ditunda${pendingSync > 0 ? ` • ${pendingSync} item mengantre` : ''}`
                  : pendingSync > 0
                    ? `${pendingSync} item sedang mengantre`
                    : 'Semua data aman tersimpan di Cloud'}
            </div>
          </div>
          {lastSyncTime && isGroupOnline && isOnline && (
            <div style={{ fontSize: '.65rem', color: 'var(--text-muted)', textAlign: 'right' }}>
              <Clock size={10} style={{ display: 'inline', marginRight: 3 }} />
              {new Date(lastSyncTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
        </div>
      </SettingsSection>

      {/* Category Management */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px 8px' }}>
          <div style={{ fontSize: '.68rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '.08em', textTransform: 'uppercase' }}>
            Kategori Kustom
          </div>
          {isAdmin && (
            <button className="btn btn-secondary btn-sm" onClick={openAddCategory} style={{ gap: 4, fontSize: '.72rem' }}>
              <Plus size={13} /> Tambah
            </button>
          )}
        </div>
        <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', padding: 16 }}>
          {customCats.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '.8rem' }}>
              <Tag size={28} style={{ opacity: 0.3, marginBottom: 8 }} />
              <p>Belum ada kategori kustom</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {customCats.map(cat => (
                <div key={cat.id} style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px',
                  borderRadius: 20, background: 'var(--bg-app)', border: '1px solid var(--border)',
                  fontSize: '.78rem'
                }}>
                  <span>{cat.icon}</span>
                  <span style={{ fontWeight: 500 }}>{cat.name}</span>
                  <span style={{
                    fontSize: '.6rem', padding: '1px 5px', borderRadius: 10,
                    background: cat.type === 'income' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.1)',
                    color: cat.type === 'income' ? 'var(--success)' : 'var(--danger)'
                  }}>{cat.type === 'income' ? 'Masuk' : 'Keluar'}</span>
                  {isAdmin && <button
                    onClick={() => openEditCategory(cat)}
                    style={{ border: 'none', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'flex', marginLeft: 2 }}
                    aria-label={`Edit kategori ${cat.name}`}
                  >
                    <Pencil size={13} />
                  </button>}
                  {isAdmin && <button
                    onClick={() => {
                      if (confirm(`Hapus kategori "${cat.name}"?`)) {
                        dispatch({ type: 'UPDATE_CATEGORY', payload: { ...cat, is_deleted: true } });
                      }
                    }}
                    style={{ border: 'none', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'flex', marginLeft: 2 }}
                  >
                    <X size={13} />
                  </button>}
                </div>
              ))}
            </div>
          )}
          <p style={{ fontSize: '.65rem', color: 'var(--text-muted)', marginTop: 12 }}>
            <Info size={11} style={{ display: 'inline', marginRight: 4 }} />
            Kategori sistem (Makan, Transport, dll) tidak dapat diubah.
          </p>
        </div>
      </div>

      {/* Data & Utilities */}
      <SettingsSection title="Data & Backup">
        <SettingRow
          icon={<Download size={16} />}
          iconBg="rgba(15,157,120,0.12)" iconColor="var(--accent)"
          label="Cadangkan Data"
          sub="Unduh seluruh data sebagai file JSON"
          onClick={handleExport}
        />
        <SettingRow
          icon={<Upload size={16} />}
          iconBg="rgba(16,185,129,0.12)" iconColor="var(--success)"
          label="Pulihkan dari Backup"
          sub="Muat data dari file backup JSON"
          onClick={handleImport}
        />
        {currentGroup?.id === 'g_demo_project' && (
          <SettingRow
            icon={<RefreshCw size={16} />}
            iconBg="rgba(245,158,11,0.12)" iconColor="var(--warning)"
            label="Muat Ulang Data Demo"
            sub="Kembalikan data simulasi 6 bulan ke kondisi awal"
            onClick={() => {
              if (confirm('Muat ulang data simulasi? Perubahan demo saat ini akan direset.')) {
                dispatch({ type: 'MERGE_DATA', payload: createDemoData() });
                showToast('Data simulasi demo berhasil dimuat ulang');
              }
            }}
          />
        )}
        <SettingRow
          icon={<Trash2 size={16} />}
          iconBg="rgba(239,68,68,0.12)" iconColor="var(--danger)"
          label="Bersihkan Cache & Keluar"
          sub="Hapus data lokal, data cloud tetap aman"
          danger
          onClick={() => {
            if (confirm('Bersihkan cache? Anda akan keluar. Data Cloud tetap aman.')) {
              localStorage.clear(); window.location.reload();
            }
          }}
        />
      </SettingsSection>

      {/* Version & Update Manager */}
      <SettingsSection title="Versi & Pembaruan">
        <SettingRow
          icon={<Sparkles size={16} />}
          iconBg="rgba(15,157,120,0.14)" iconColor="var(--accent)"
          label="Versi Aplikasi"
          sub={`v${installedInfo.version}${installedInfo.build ? ` (Build ${installedInfo.build})` : ''}`}
          right={
            <span className="badge badge-secondary" style={{ fontSize: '.62rem' }}>
              {installedInfo.platform === 'android' ? 'ANDROID' : 'WEB / PWA'}
            </span>
          }
        />
        <SettingRow
          icon={<RefreshCw size={16} className={checkingUpdate ? 'animate-spin' : ''} />}
          iconBg="rgba(16,185,129,0.12)" iconColor="var(--success)"
          label={checkingUpdate ? 'Memeriksa pembaruan...' : 'Cek Pembaruan'}
          sub={
            updateCheckResult?.hasUpdate
              ? `Tersedia v${updateCheckResult.latestVersion} — ketuk untuk update in-app`
              : 'Periksa versi terbaru & terapkan langsung di aplikasi'
          }
          right={
            updateCheckResult?.hasUpdate ? (
              <span className="badge badge-success" style={{ fontSize: '.62rem' }}>BARU</span>
            ) : null
          }
          onClick={handleCheckUpdate}
        />
        <SettingRow
          icon={<Info size={16} />}
          iconBg="rgba(59,130,246,0.12)" iconColor="var(--info)"
          label="Apa yang Baru?"
          sub="Catatan rilis & daftar pembaruan versi terbaru"
          onClick={() => setModal('changelog')}
        />
        <SettingRow
          icon={<MessageCircle size={16} />}
          iconBg="rgba(16,185,129,0.14)" iconColor="var(--success)"
          label="Bantuan & Dukungan (WhatsApp)"
          sub="Hubungi +62 813-7000-1274 jika ada kendala"
          onClick={() => {
            window.open(
              'https://wa.me/6281370001274?text=Halo%2C%20saya%20butuh%20bantuan%20terkait%20Dompet%20Bersama.',
              '_blank',
              'noopener,noreferrer'
            );
          }}
        />
      </SettingsSection>

      {/* Footer */}
      <div style={{ textAlign: 'center', padding: '20px 0 40px', color: 'var(--text-muted)', fontSize: '.72rem' }}>
        <Shield size={14} style={{ marginBottom: 6 }} />
        <div style={{ fontWeight: 600 }}>Dompet Bersama v{installedInfo.version}</div>
        <div style={{ marginTop: 2 }}>Data Anda terenkripsi & aman</div>
      </div>

      {/* === MODALS === */}
      <Modal isOpen={modal === 'edit-group'} onClose={() => setModal(null)} title="Edit Info Grup">
        <form onSubmit={handleUpdateGroup}>
          <div className="form-group">
            <label className="form-label">Nama Grup</label>
            <input className="form-input" value={groupForm.name} onChange={e => setGroupForm({ ...groupForm, name: e.target.value })} placeholder="Nama grup" />
          </div>
          <div className="form-group">
            <label className="form-label">Deskripsi</label>
            <input className="form-input" value={groupForm.description} onChange={e => setGroupForm({ ...groupForm, description: e.target.value })} placeholder="Deskripsi singkat" />
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn btn-secondary btn-block" onClick={() => setModal(null)}>Batal</button>
            <button type="submit" className="btn btn-primary btn-block">Simpan</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={modal === 'category'} onClose={() => setModal(null)} title={editCategory ? 'Edit Kategori Kustom' : 'Tambah Kategori Kustom'}>
        <form onSubmit={handleCategorySubmit}>
          <div className="form-group">
            <label className="form-label">Emoji Ikon</label>
            <input className="form-input" value={catForm.icon} onChange={e => setCatForm({ ...catForm, icon: e.target.value })} placeholder="📌" style={{ fontSize: '1.5rem', textAlign: 'center' }} />
          </div>
          <div className="form-group">
            <label className="form-label">Nama Kategori</label>
            <input className="form-input" value={catForm.name} onChange={e => setCatForm({ ...catForm, name: e.target.value })} placeholder="Contoh: Ngopi Bareng" />
          </div>
          <div className="form-group">
            <label className="form-label">Jenis</label>
            <div className="toggle-group" style={{ height: 40 }}>
              <button type="button" className={catForm.type === 'expense' ? 'active' : ''} onClick={() => setCatForm({ ...catForm, type: 'expense' })}>Pengeluaran</button>
              <button type="button" className={catForm.type === 'income' ? 'active' : ''} onClick={() => setCatForm({ ...catForm, type: 'income' })}>Pemasukan</button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn btn-secondary btn-block" onClick={() => setModal(null)}>Batal</button>
            <button type="submit" className="btn btn-primary btn-block">Simpan</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={modal === 'changelog'} onClose={() => setModal(null)} title={`Catatan Rilis v${releaseNotes?.version || installedInfo.version}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {releaseNotes?.title && (
            <div style={{ fontWeight: 700, fontSize: '.95rem', color: 'var(--text-primary)' }}>
              {releaseNotes.title}
            </div>
          )}
          {releaseNotes?.releasedAt && (
            <div className="text-xs text-muted">
              Dirilis: {new Date(releaseNotes.releasedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
          )}
          {Array.isArray(releaseNotes?.changelog) && releaseNotes.changelog.length > 0 ? (
            <ul className="update-gate-changelog" style={{ margin: 0, maxHeight: 240 }}>
              {releaseNotes.changelog.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : (
            <div className="text-sm text-muted">Belum ada catatan rilis tambahan untuk versi ini.</div>
          )}
          <div className="flex gap-8 mt-8">
            <button type="button" className="btn btn-secondary btn-block" onClick={() => setModal(null)}>Tutup</button>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => {
                setModal(null);
                handleCheckUpdate();
              }}
            >
              <RefreshCw size={15} /> Cek Update
            </button>
          </div>
        </div>
      </Modal>

      <style dangerouslySetInnerHTML={{ __html: `
        .settings-row-clickable:hover {
          background: rgba(255,255,255,0.03);
        }
        .settings-row-clickable:active {
          background: rgba(255,255,255,0.06);
        }
      `}} />
    </div>
  );
}
