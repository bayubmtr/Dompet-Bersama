import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Download, RefreshCw, ShieldAlert, Sparkles, X } from 'lucide-react';
import { registerOverlayBackHandler } from '../services/backNavigation.js';
import {
  applyWebInAppUpdate,
  checkForAppUpdate,
  dismissAppUpdate,
} from '../services/appVersion.js';

export default function AppUpdateGate() {
  const [update, setUpdate] = useState(null);
  const [expandedToModal, setExpandedToModal] = useState(false);
  const [applying, setApplying] = useState(false);
  const actionButtonRef = useRef(null);

  useEffect(() => {
    let active = true;
    let checking = false;
    let resumeHandle;
    let swRegistration;
    let handleUpdateFound;

    const runCheck = async (ignoreDismissed = false, openAsModal = false) => {
      if (checking) return;
      checking = true;
      try {
        const result = await checkForAppUpdate({ ignoreDismissed });
        if (!active) return;
        if (result?.hasUpdate && !result.dismissed) {
          setExpandedToModal(false);
          setUpdate(openAsModal ? { ...result, openAsModal: true } : result);
        } else if (!result?.hasUpdate) {
          setExpandedToModal(false);
          setUpdate(null);
        }
      } catch (error) {
        console.warn('App update check failed:', error);
      } finally {
        checking = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runCheck(false);
      }
    };

    const handleManualOpen = (event) => {
      const detail = event?.detail;
      if (detail?.hasUpdate) {
        setExpandedToModal(false);
        setUpdate({ ...detail, openAsModal: true });
      } else {
        runCheck(true, true);
      }
    };

    runCheck(false);
    window.addEventListener('dompet:open-update', handleManualOpen);
    const interval = window.setInterval(() => runCheck(false), 15 * 60 * 1000);

    if (Capacitor.getPlatform() === 'android') {
      CapacitorApp.addListener('resume', () => runCheck(false))
        .then((handle) => {
          if (active) resumeHandle = handle;
          else handle.remove();
        })
        .catch((error) => console.warn('Unable to register update resume check:', error));
    } else {
      document.addEventListener('visibilitychange', handleVisibilityChange);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then((reg) => {
          if (!active || !reg) return;
          swRegistration = reg;
          handleUpdateFound = () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                runCheck(false);
              }
            });
          };
          reg.addEventListener('updatefound', handleUpdateFound);
        }).catch(() => {});
      }
    }

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('dompet:open-update', handleManualOpen);
      resumeHandle?.remove();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (swRegistration && handleUpdateFound) {
        swRegistration.removeEventListener('updatefound', handleUpdateFound);
      }
    };
  }, []);

  const showModal = Boolean(
    update &&
      (update.required ||
        update.presentation === 'modal' ||
        update.presentation === 'required' ||
        update.openAsModal ||
        expandedToModal)
  );

  const handleDismiss = useCallback(() => {
    if (!update || update.required || applying) return;
    dismissAppUpdate(update.platform, update.releaseKey);
    setExpandedToModal(false);
    setUpdate(null);
  }, [update, applying]);

  useEffect(() => {
    if (!showModal || !update) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const unregisterBackHandler = registerOverlayBackHandler(
      update.required ? () => {} : handleDismiss
    );
    actionButtonRef.current?.focus();
    return () => {
      unregisterBackHandler();
      document.body.style.overflow = previousOverflow;
    };
  }, [handleDismiss, showModal, update]);

  if (!update) return null;

  const isAndroid = update.platform === 'android';

  const handleApplyUpdate = async () => {
    if (applying) return;
    setApplying(true);
    try {
      if (isAndroid) {
        await Browser.open({ url: update.downloadUrl, toolbarColor: '#0a0a12' });
        setApplying(false);
      } else {
        await applyWebInAppUpdate();
      }
    } catch (error) {
      console.error('Failed to apply app update:', error);
      setApplying(false);
    }
  };

  if (!showModal) {
    const shortNote =
      (Array.isArray(update.changelog) && update.changelog[0]) ||
      update.title ||
      'Pembaruan ringan siap diterapkan';

    return (
      <div className="update-notify-banner" role="status" aria-live="polite">
        <div className="update-notify-icon" aria-hidden="true">
          <Sparkles size={18} />
        </div>
        <div className="update-notify-body">
          <div className="update-notify-title">
            Versi v{update.latestVersion} tersedia
          </div>
          <div className="update-notify-sub">{shortNote}</div>
        </div>
        <div className="update-notify-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ padding: '6px 10px', fontSize: '.74rem' }}
            onClick={() => setExpandedToModal(true)}
            disabled={applying}
          >
            Detail
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ padding: '6px 12px', fontSize: '.74rem' }}
            onClick={handleApplyUpdate}
            disabled={applying}
          >
            {applying ? (
              <RefreshCw size={13} className="animate-spin" />
            ) : isAndroid ? (
              'Unduh'
            ) : (
              'Update'
            )}
          </button>
          <button
            type="button"
            className="update-notify-close"
            onClick={handleDismiss}
            disabled={applying}
            aria-label="Sembunyikan notifikasi pembaruan"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="update-gate-overlay" role="dialog" aria-modal="true" aria-labelledby="update-gate-title">
      <section className={`update-gate-card ${update.required ? 'required' : ''}`}>
        {!update.required && (
          <button
            type="button"
            className="update-gate-close"
            onClick={handleDismiss}
            aria-label="Sembunyikan pembaruan ini"
          >
            <X size={20} />
          </button>
        )}

        <div className="update-gate-icon" aria-hidden="true">
          {update.required ? <ShieldAlert size={34} /> : <Sparkles size={34} />}
        </div>

        <p className="update-gate-kicker">
          {update.required ? 'PEMBARUAN WAJIB' : 'VERSI BARU TERSEDIA'}
        </p>

        <div className="update-gate-version-pill">
          <span>v{update.currentVersion}</span>
          <span>→</span>
          <span className="latest">v{update.latestVersion}</span>
        </div>

        <h2 id="update-gate-title">
          {update.required
            ? 'Perbarui untuk melanjutkan'
            : update.title || `Dompet Bersama v${update.latestVersion}`}
        </h2>

        <p className="update-gate-message">
          {update.message || 'Pembaruan terbaru Dompet Bersama sudah tersedia.'}
        </p>

        {Array.isArray(update.changelog) && update.changelog.length > 0 && (
          <ul className="update-gate-changelog">
            {update.changelog.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        )}

        <button
          ref={actionButtonRef}
          type="button"
          className="btn btn-primary btn-block update-gate-download"
          onClick={handleApplyUpdate}
          disabled={applying}
        >
          {isAndroid ? (
            <>
              <Download size={18} />
              {applying ? 'Membuka unduhan...' : 'Unduh APK Terbaru'}
            </>
          ) : (
            <>
              <RefreshCw size={18} className={applying ? 'animate-spin' : ''} />
              {applying ? 'Memperbarui aplikasi...' : 'Perbarui Sekarang (In-App)'}
            </>
          )}
        </button>

        {!update.required && (
          <button type="button" className="update-gate-later" onClick={handleDismiss} disabled={applying}>
            Nanti, sembunyikan versi ini
          </button>
        )}

        {update.required && (
          <p className="update-gate-required-note">
            Aplikasi tidak dapat digunakan sebelum diperbarui.
          </p>
        )}
      </section>
    </div>
  );
}
