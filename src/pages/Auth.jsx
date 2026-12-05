import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/appContext.js';
import { Mail, Lock, User, ArrowRight, ShieldCheck, Eye, EyeOff, Smartphone, Sparkles } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { createGoogleNonce, loadGoogleIdentityServices, signInWithGoogleNative } from '../services/googleAuth.js';
import { createDemoData } from '../data/demoData.js';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;

async function readApiResponse(response) {
  const rawBody = await response.text();
  try {
    return JSON.parse(rawBody);
  } catch {
    console.error('Invalid API response', {
      status: response.status,
      contentType: response.headers.get('content-type'),
      bodyLength: rawBody.length,
    });
    throw new Error(response.status === 404
      ? 'Layanan login belum tersedia. Silakan coba beberapa saat lagi.'
      : 'Server mengirim respons yang tidak valid. Silakan coba lagi.');
  }
}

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
  const googleButtonRef = useRef(null);

  const finishLogin = useCallback(async (data, successMessage) => {
    dispatch({ type: 'SET_USER', payload: { ...data.user, token: data.token } });

    try {
      const groupsRes = await fetch(`${import.meta.env.VITE_API_URL}/api/groups/my`, {
        headers: { Authorization: `Bearer ${data.token}` },
      });
      if (groupsRes.ok) {
        const userGroups = await groupsRes.json();
        if (Array.isArray(userGroups) && userGroups.length > 0) {
          dispatch({ type: 'MERGE_DATA', payload: { groups: userGroups, currentGroup: userGroups[0].id } });
        }
      }
    } catch (error) {
      console.error('Failed to fetch user groups after login:', error);
    }

    showToast(successMessage || `Selamat datang, ${data.user.name}!`);
    const pendingInvite = localStorage.getItem('pending_invite_code');
    if (pendingInvite) {
      localStorage.removeItem('pending_invite_code');
      navigate(`/join/${pendingInvite}`, { replace: true });
      return;
    }
    navigate('/');
  }, [dispatch, navigate, showToast]);

  const exchangeGoogleCredential = useCallback(async (credential, nonce) => {
    setLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, nonce }),
      });
      const data = await readApiResponse(response);
      if (!response.ok) {
        const errorCode = typeof data.code === 'string' ? ` (${data.code})` : '';
        throw new Error(`${data.error || 'Login Google gagal'}${errorCode}`);
      }
      await finishLogin(data, `Selamat datang, ${data.user.name}!`);
    } catch (error) {
      console.error('Google auth error:', error);
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [finishLogin, showToast]);

  useEffect(() => {
    if (Capacitor.isNativePlatform() || !GOOGLE_CLIENT_ID || !googleButtonRef.current) return undefined;
    let active = true;
    const nonce = createGoogleNonce();

    loadGoogleIdentityServices().then((google) => {
      if (!active || !googleButtonRef.current) return;
      google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: ({ credential }) => exchangeGoogleCredential(credential, nonce),
        nonce,
        auto_select: false,
      });
      google.accounts.id.renderButton(googleButtonRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: Math.min(336, googleButtonRef.current.clientWidth || 336),
      });
    }).catch((error) => {
      console.error('Google Identity Services failed to load:', error);
    });

    return () => { active = false; };
  }, [exchangeGoogleCredential]);

  const handleNativeGoogleLogin = async () => {
    if (!GOOGLE_CLIENT_ID || loading) return;
    const nonce = createGoogleNonce();
    setLoading(true);
    try {
      const result = await signInWithGoogleNative(GOOGLE_CLIENT_ID, nonce);
      await exchangeGoogleCredential(result.credential, nonce);
    } catch (error) {
      if (error?.code !== 'SIGN_IN_CANCELLED') {
        console.error('Native Google auth error:', error);
        showToast(error?.message || 'Login Google gagal', 'error');
      }
      setLoading(false);
    }
  };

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

      const data = await readApiResponse(res);

      if (!res.ok) {
        throw new Error(data.error || 'Gagal terhubung ke server');
      }

      await finishLogin(data, isLogin ? `Selamat datang kembali, ${data.user.name}!` : 'Akun Anda berhasil dibuat!');
    } catch (err) {
      console.error('Auth error:', err);
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = () => {
    const demoState = createDemoData();
    dispatch({ type: 'MERGE_DATA', payload: demoState });
    showToast('Mode demo aktif dengan data simulasi 6 bulan');
    navigate('/reports');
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
            <div className="input-with-icon password-input">
              <Lock size={18} aria-hidden="true" />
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
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                aria-pressed={showPassword}
                title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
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

        <div className="google-auth-section">
          <div className="divider"><span>ATAU</span></div>
          {GOOGLE_CLIENT_ID ? (
            Capacitor.isNativePlatform() ? (
              <button type="button" className="google-native-button" onClick={handleNativeGoogleLogin} disabled={loading}>
                <span className="google-g" aria-hidden="true">G</span>
                Lanjutkan dengan Google
              </button>
            ) : <div ref={googleButtonRef} className="google-button-container" aria-label="Lanjutkan dengan Google" />
          ) : (
            <p className="google-config-note">Login Google sedang disiapkan.</p>
          )}

          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={handleDemoLogin}
              disabled={loading}
              style={{ borderColor: 'rgba(99, 102, 241, 0.35)' }}
            >
              <Sparkles size={16} style={{ color: 'var(--accent)' }} />
              Coba Mode Demo (Data Simulasi)
            </button>
            <p className="google-config-note" style={{ marginTop: 6, fontSize: '.72rem' }}>
              Tanpa login · data lokal 6 bulan siap cek
            </p>
          </div>
        </div>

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
        .input-with-icon > svg {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
          pointer-events: none;
        }
        .input-with-icon .form-input {
          padding-left: 44px;
        }
        .input-with-icon.password-input .form-input {
          padding-right: 52px;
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
          z-index: 1;
          right: 2px;
          top: 2px;
          width: 44px;
          height: calc(100% - 4px);
          background: none;
          border: none;
          border-radius: calc(var(--radius-md) - 2px);
          color: var(--text-muted);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          transition: color 0.2s, background-color 0.2s;
          -webkit-tap-highlight-color: transparent;
        }
        .password-toggle-btn svg {
          position: static;
          transform: none;
          pointer-events: none;
        }
        .password-toggle-btn:hover {
          color: var(--accent);
          background: var(--accent-glow);
        }
        .password-toggle-btn:focus-visible {
          color: var(--accent);
          outline: 2px solid var(--accent);
          outline-offset: -4px;
        }
        .auth-download-section {
          margin-top: 16px;
        }
        .google-auth-section {
          margin-top: 20px;
        }
        .google-button-container {
          min-height: 44px;
          display: flex;
          justify-content: center;
        }
        .google-native-button {
          width: 100%;
          min-height: 44px;
          border: 1px solid #747775;
          border-radius: 22px;
          background: #fff;
          color: #1f1f1f;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          font: 500 14px/20px Roboto, Arial, sans-serif;
          cursor: pointer;
        }
        .google-native-button:disabled { opacity: .6; cursor: wait; }
        .google-g { color: #4285f4; font-size: 20px; font-weight: 800; }
        .google-config-note { text-align: center; color: var(--text-muted); font-size: .8rem; }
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
