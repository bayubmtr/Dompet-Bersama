import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Download, ShieldAlert, Sparkles, X } from 'lucide-react';
import { registerOverlayBackHandler } from '../services/backNavigation.js';

const UPDATE_ORIGIN = 'https://dompet.bayubmtr.my.id';
const RELEASE_URL = `${UPDATE_ORIGIN}/android-release.json`;
const POLICY_URL = `${UPDATE_ORIGIN}/android-update-policy.json`;
const CACHE_KEY = 'dompet_android_update_config';
const DISMISSED_RELEASE_KEY = 'dompet_dismissed_android_release';

function parseUpdateConfig(release, policy, currentVersionCode) {
  const latestVersionCode = Number(release?.versionCode);
  const minimumVersionCode = Number(policy?.minimumSupportedVersionCode ?? 0);
  if (!Number.isSafeInteger(latestVersionCode) || latestVersionCode < 1) return null;
  if (!Number.isSafeInteger(minimumVersionCode) || minimumVersionCode < 0) return null;
  if (minimumVersionCode > latestVersionCode || typeof release?.downloadUrl !== 'string') return null;
  try {
    if (new URL(release.downloadUrl).origin !== UPDATE_ORIGIN) return null;
  } catch {
    return null;
  }

  const required = currentVersionCode < minimumVersionCode;
  const available = currentVersionCode < latestVersionCode;
  if (!required && !available) return null;

  return {
    required,
    versionCode: latestVersionCode,
    versionName: typeof release.versionName === 'string' ? release.versionName : String(latestVersionCode),
    downloadUrl: release.downloadUrl,
    message: typeof (required ? policy.requiredMessage : policy.optionalMessage) === 'string'
      ? (required ? policy.requiredMessage : policy.optionalMessage)
      : '',
  };
}

async function fetchUpdateConfig() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const [releaseResponse, policyResponse] = await Promise.all([
      fetch(RELEASE_URL, { cache: 'no-store', signal: controller.signal }),
      fetch(POLICY_URL, { cache: 'no-store', signal: controller.signal }),
    ]);
    if (!releaseResponse.ok || !policyResponse.ok) throw new Error('Update metadata is unavailable');
    const config = { release: await releaseResponse.json(), policy: await policyResponse.json() };
    localStorage.setItem(CACHE_KEY, JSON.stringify(config));
    return config;
  } finally {
    window.clearTimeout(timeout);
  }
}

function readCachedUpdateConfig() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  } catch {
    return null;
  }
}

export default function AppUpdateGate() {
  const [update, setUpdate] = useState(null);
  const [openingDownload, setOpeningDownload] = useState(false);
  const downloadButtonRef = useRef(null);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return undefined;
    let active = true;
    let checking = false;
    let resumeHandle;

    const checkForUpdate = async () => {
      if (checking) return;
      checking = true;
      let config;
      try {
        config = await fetchUpdateConfig();
      } catch (error) {
        console.warn('Android update check failed, using cached policy:', error);
        config = readCachedUpdateConfig();
      }
      if (!active || !config) {
        checking = false;
        return;
      }

      try {
        const appInfo = await CapacitorApp.getInfo();
        const currentVersionCode = Number(appInfo.build);
        if (!Number.isSafeInteger(currentVersionCode)) return;
        const nextUpdate = parseUpdateConfig(config.release, config.policy, currentVersionCode);
        if (!nextUpdate) {
          setUpdate(null);
          return;
        }

        const dismissedRelease = Number(localStorage.getItem(DISMISSED_RELEASE_KEY));
        if (!nextUpdate.required && dismissedRelease === nextUpdate.versionCode) {
          setUpdate(null);
          return;
        }
        setUpdate(nextUpdate);
      } catch (error) {
        console.warn('Unable to evaluate Android update policy:', error);
      } finally {
        checking = false;
      }
    };

    checkForUpdate();
    CapacitorApp.addListener('resume', checkForUpdate).then((handle) => {
      if (active) resumeHandle = handle;
      else handle.remove();
    }).catch((error) => console.warn('Unable to register update resume check:', error));
    const interval = window.setInterval(checkForUpdate, 15 * 60 * 1000);

    return () => {
      active = false;
      window.clearInterval(interval);
      resumeHandle?.remove();
    };
  }, []);

  const dismissUpdate = useCallback(() => {
    if (!update || update.required) return;
    localStorage.setItem(DISMISSED_RELEASE_KEY, String(update.versionCode));
    setUpdate(null);
  }, [update]);

  useEffect(() => {
    if (!update) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const unregisterBackHandler = registerOverlayBackHandler(update.required ? () => {} : dismissUpdate);
    downloadButtonRef.current?.focus();
    return () => {
      unregisterBackHandler();
      document.body.style.overflow = previousOverflow;
    };
  }, [dismissUpdate, update]);

  if (!update) return null;

  const openDownload = async () => {
    if (openingDownload) return;
    setOpeningDownload(true);
    try {
      await Browser.open({ url: update.downloadUrl, toolbarColor: '#0a0a12' });
    } catch (error) {
      console.error('Unable to open APK download:', error);
    } finally {
      setOpeningDownload(false);
    }
  };

  return (
    <div className="update-gate-overlay" role="dialog" aria-modal="true" aria-labelledby="update-gate-title">
      <section className={`update-gate-card ${update.required ? 'required' : ''}`}>
        {!update.required && (
          <button type="button" className="update-gate-close" onClick={dismissUpdate} aria-label="Sembunyikan pembaruan ini">
            <X size={20} />
          </button>
        )}

        <div className="update-gate-icon" aria-hidden="true">
          {update.required ? <ShieldAlert size={34} /> : <Sparkles size={34} />}
        </div>
        <p className="update-gate-kicker">{update.required ? 'PEMBARUAN WAJIB' : 'VERSI BARU TERSEDIA'}</p>
        <h2 id="update-gate-title">{update.required ? 'Perbarui untuk melanjutkan' : `Dompet Bersama ${update.versionName}`}</h2>
        <p className="update-gate-message">{update.message || 'Unduh versi terbaru Dompet Bersama.'}</p>

        <button ref={downloadButtonRef} type="button" className="btn btn-primary btn-block update-gate-download" onClick={openDownload} disabled={openingDownload}>
          <Download size={18} />
          {openingDownload ? 'Membuka unduhan...' : 'Unduh APK terbaru'}
        </button>
        {!update.required && (
          <button type="button" className="update-gate-later" onClick={dismissUpdate}>Nanti, sembunyikan versi ini</button>
        )}
        {update.required && <p className="update-gate-required-note">Aplikasi tidak dapat digunakan sebelum diperbarui.</p>}
      </section>
    </div>
  );
}
