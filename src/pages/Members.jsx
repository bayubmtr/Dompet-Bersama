import { useApp } from '../context/appContext.js';
import { getInitials, getAvatarColor } from '../utils/helpers.js';
import { Crown, Shield, User, Copy, Smartphone, CloudOff, Trash2 } from 'lucide-react';

export default function Members() {
  const { groupMembers, currentGroup, isAdmin, isOwner, state, dispatch, showToast } = useApp();

  const roleIcon = { owner: <Crown size={14}/>, admin: <Shield size={14}/>, member: <User size={14}/> };

  const copyInvite = () => {
    navigator.clipboard?.writeText(currentGroup?.invite_code || '');
    showToast('Kode undangan disalin');
  };

  const shareWA = () => {
    const feUrl = 'https://dompet.bayubmtr.my.id';
    const inviteLink = `${feUrl}/join/${currentGroup?.invite_code}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(
      `Halo! Yuk kelola keuangan bersama di Dompet Bersama. Klik link ini untuk gabung ke grup "${currentGroup?.name}":\n\n${inviteLink}`
    )}`;
    window.open(waUrl, '_blank');
  };

  return (
    <div>
      <div className="page-title">Anggota Grup</div>
      <div className="page-subtitle">{currentGroup?.name} · {groupMembers.length} anggota</div>

      {/* Invite Code - Only for Online Groups */}
      {currentGroup?.storage_mode === 'online' ? (
        <div className="card mb-20 animate-in" style={{ background: 'linear-gradient(135deg, rgba(99,102,241,.1), rgba(139,92,246,.1))', borderColor: 'rgba(99,102,241,.2)' }}>
          <div className="text-xs text-muted font-semibold mb-8">UNDANG ANGGOTA</div>
          <div className="flex items-center justify-between mb-16">
            <span style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '.1em', color: 'var(--accent)' }}>{currentGroup?.invite_code || 'N/A'}</span>
            <button className="btn btn-secondary btn-sm" onClick={copyInvite}><Copy size={14}/> Salin</button>
          </div>
          
          <button 
            className="btn btn-primary w-full flex items-center justify-center gap-8"
            onClick={shareWA}
          >
            <Smartphone size={18} />
            Bagikan Link WhatsApp
          </button>
        </div>
      ) : (
        <div className="card mb-20 animate-in" style={{ borderStyle: 'dashed', textAlign: 'center', padding: '24px' }}>
          <div style={{ color: 'var(--text-muted)', marginBottom: 12 }}>
            <CloudOff size={32} style={{ opacity: 0.5, marginBottom: 8 }} />
            <p style={{ fontSize: '.85rem' }}>Grup ini dalam mode <strong>Offline (Lokal)</strong>. Anda tidak bisa mengundang orang lain.</p>
          </div>
          <p style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>Klik menu "Grup" di pojok kiri atas dan pilih <strong>UPGRADE</strong> untuk mengaktifkan fitur kolaborasi.</p>
        </div>
      )}

      {/* Member List */}
      <div className="tx-list">
        {groupMembers.map(member => {
          const user = state.users?.find(u => u.id === member.user_id);
          if (!user) return null;
          const isMe = user.id === state.currentUser;
          const canDelete = isAdmin && !isMe && member.role !== 'owner';

          return (
            <div key={member.id} className="member-item animate-in" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: 'var(--bg-card)', borderRadius: 12, border: '1px solid var(--border)', marginBottom: 8 }}>
              <div className="member-avatar" style={{ background: getAvatarColor(user.name), width: 42, height: 42, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff', flexShrink: 0 }}>{getInitials(user.name)}</div>
              <div className="member-info" style={{ flex: 1 }}>
                <h4 style={{ fontSize: '.9rem', fontWeight: 600 }}>{user.name} {isMe ? '(Anda)' : ''}</h4>
                <p style={{ fontSize: '.72rem', color: 'var(--text-muted)' }}>{user.email}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                   <span className={`member-role ${member.role}`} style={{ fontSize: '.6rem', padding: '2px 8px', borderRadius: 20, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {roleIcon[member.role]} {member.role.toUpperCase()}
                  </span>
                </div>
              </div>
              {isOwner && !isMe && (
                <select className="form-input" style={{ width: 105, padding: '6px 8px', fontSize: '.72rem' }} value={member.role} onChange={event => {
                  const role = event.target.value;
                  dispatch({ type: 'UPDATE_MEMBER', payload: { ...member, role, updated_at: new Date().toISOString() } });
                  showToast(role === 'owner' ? `${user.name} sekarang menjadi pemilik` : `Peran ${user.name} diperbarui`);
                }} aria-label={`Ubah peran ${user.name}`}>
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                  <option value="owner">Pemilik</option>
                </select>
              )}
              {canDelete && (
                <button 
                  className="btn btn-icon btn-sm" 
                  style={{ color: 'var(--danger)', background: 'rgba(239,68,68,0.1)', border: 'none' }}
                  onClick={() => {
                    if (confirm(`Hapus ${user.name} dari grup?`)) {
                      dispatch({ type: 'UPDATE_MEMBER', payload: { ...member, is_active: false, is_deleted: true } });
                      showToast(`${user.name} berhasil dihapus`);
                    }
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
