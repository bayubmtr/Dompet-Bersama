import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/appContext.js';
import { Mail, Lock, User, ArrowRight, ShieldCheck, Eye, EyeOff, Smartphone } from 'lucide-react';
import { Capacitor } from '@capacitor/core';

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const { dispatch, showToast } = useApp();
  const navigate = useNavigate();
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const nameRef = useRef(null);

  // Fix Autofill: Sync refs to state
  useEffect(() => {
    const timer = setInterval(() => {
      setForm(prev => {
        const updates = {};
        if (emailRef.current?.value && emailRef.current.value !== prev.email) updates.email = emailRef.current.value;
        if (passwordRef.current?.value && passwordRef.current.value !== prev.password) updates.password = passwordRef.current.value;
        if (nameRef.current?.value && nameRef.current.value !== prev.name) updates.name = nameRef.current.value;
        
        if (Object.keys(updates).length > 0) return { ...prev, ...updates };
        return prev;
      });
    }, 500);
    
    return () => clearInterval(timer);
  }, []);

  // Validasi Dasar
  const isFormValid = useMemo(() => {
    const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email);
    const isPasswordValid = form.password.length >= 6;
    const isNameValid = isLogin || (form.name && form.name.trim().length > 0);
    return isEmailValid && isPasswordValid && isNameValid;
  }, [form, isLogin]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid) return;
    
    setLoading(true);

    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(`${import.meta.env.VITE_API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          name: form.name
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Gagal terhubung ke server');
      }

      // Simpan user & token ke state & localStorage
      dispatch({ type: 'SET_USER', payload: { ...data.user, token: data.token } });
      
      // TARIK DATA GRUP (PENTING!) agar tidak disuruh buat grup baru terus
      try {
          const groupsRes = await fetch(`${import.meta.env.VITE_API_URL}/api/groups/my`, {
            headers: { 
              'Authorization': `Bearer ${data.token}`
            }
        });
        if (groupsRes.ok) {
          const userGroups = await groupsRes.json();
          if (userGroups && userGroups.length > 0) {
            dispatch({ type: 'MERGE_DATA', payload: { groups: userGroups, currentGroup: userGroups[0].id } });
          }
        }
      } catch (e) {
        console.error('Failed to fetch user groups after login:', e);
      }
      
      showToast(isLogin ? `Selamat datang kembali, ${data.user.name}!` : 'Akun Anda berhasil dibuat!');
      navigate('/');
    } catch (err) {
      console.error('Auth error:', err);
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card animate-in">
        <div className="auth-header">
          <img src="/logo.svg" alt="Dompet Bersama" style={{ width: 80, height: 80, display: 'block', margin: '0 auto 16px auto', borderRadius: 20, boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }} />
          <h1>Dompet Bersama</h1>
          <p>{isLogin ? 'Masuk ke akun Anda' : 'Buat akun kolaborasi baru'}</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <div className="form-group">
              <label className="form-label">Nama Lengkap</label>
              <div className="input-with-icon">
                <User size={18} />
                <input 
                  ref={nameRef}
                  name="name"
                  autoComplete="name"
                  type="text" 
                  className="form-input" 
                  placeholder="Nama Anda"
                  value={form.name}
                  onChange={e => setForm({...form, name: e.target.value})}
                  required
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email</label>
            <div className="input-with-icon">
              <Mail size={18} />
              <input 
                ref={emailRef}
                name="email"
                autoComplete="email"
                type="email" 
                className="form-input" 
                placeholder="email@anda.com"
                value={form.email}
                onChange={e => setForm({...form, email: e.target.value})}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div className="input-with-icon">
              <Lock size={18} />
              <input 
                ref={passwordRef}
                name="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                type={showPassword ? "text" : "password"} 
                className="form-input" 
                placeholder="Minimal 6 karakter"
                value={form.password}
                onChange={e => setForm({...form, password: e.target.value})}
                required
              />
              <button 
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            className={`btn btn-primary btn-block ${!isFormValid || loading ? 'opacity-50' : ''}`} 
            disabled={loading || !isFormValid}
          >
            {loading ? 'Memproses...' : (isLogin ? 'Masuk Sekarang' : 'Daftar Gratis')}
            {!loading && <ArrowRight size={18} style={{ marginLeft: 8 }} />}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            {isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'}
            <button onClick={() => setIsLogin(!isLogin)} className="auth-toggle">
              {isLogin ? 'Daftar Disini' : 'Masuk Disini'}
            </button>
          </p>
        </div>

        {!Capacitor.isNativePlatform() && (
          <div className="auth-download-section">
            <div className="divider"><span>ATAU</span></div>
            <a href="/dompet-bersama.apk" download="dompet-bersama.apk" className="btn btn-secondary btn-block download-btn">
              <Smartphone size={18} />
              Download App Android
            </a>
          </div>
        )}

        <div className="auth-security">
          <ShieldCheck size={14} />
          <span>Sinkronisasi aman dengan autentikasi akun</span>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .auth-container {
          min-height: 100vh;
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: radial-gradient(circle at top right, var(--accent-glow), transparent),
                      radial-gradient(circle at bottom left, var(--accent-glow), transparent),
                      var(--bg-main);
          padding: calc(20px + var(--safe-top)) calc(20px + var(--safe-right)) calc(20px + var(--safe-bottom)) calc(20px + var(--safe-left));
        }
        .auth-card {
          width: 100%;
          max-width: 400px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 24px;
          padding: 40px;
          box-shadow: 0 20px 40px rgba(0,0,0,0.2);
        }
        .auth-header {
          text-align: center;
          margin-bottom: 32px;
        }
        .auth-logo {
          font-size: 48px;
          margin-bottom: 16px;
        }
        .auth-header h1 {
          font-size: 1.5rem;
          font-weight: 800;
          margin-bottom: 8px;
          background: var(--accent-gradient);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .auth-header p {
          color: var(--text-muted);
          font-size: 0.9rem;
        }
        .input-with-icon {
          position: relative;
        }
        .input-with-icon svg {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
        }
        .input-with-icon .form-input {
          padding-left: 44px;
        }
        .auth-toggle {
          background: none;
          border: none;
          color: var(--accent);
          font-weight: 700;
          margin-left: 6px;
          cursor: pointer;
        }
        .auth-footer {
          margin-top: 24px;
          text-align: center;
          font-size: 0.9rem;
          color: var(--text-secondary);
        }
        .auth-security {
          margin-top: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          font-size: 0.75rem;
          color: var(--text-muted);
        }
        .password-toggle-btn {
          position: absolute;
          right: 14px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: var(--text-muted);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          transition: color 0.2s;
        }
        .password-toggle-btn:hover {
          color: var(--accent);
        }
        .auth-download-section {
          margin-top: 16px;
        }
        .divider {
          display: flex;
          align-items: center;
          text-align: center;
          margin-bottom: 16px;
          color: var(--text-muted);
          font-size: 0.75rem;
          font-weight: 600;
        }
        .divider::before, .divider::after {
          content: '';
          flex: 1;
          border-bottom: 1px solid var(--border);
        }
        .divider span {
          padding: 0 10px;
        }
        .download-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: rgba(255,255,255,0.05);
          text-decoration: none;
          color: var(--text-main);
          transition: all 0.2s;
        }
        .download-btn:hover {
          background: rgba(255,255,255,0.1);
          transform: translateY(-2px);
        }
        .opacity-50 {
          opacity: 0.5;
        }
      `}} />
    </div>
  );
}
