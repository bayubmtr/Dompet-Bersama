import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';

export const CURRENT_WEB_VERSION = import.meta.env?.VITE_APP_VERSION || '1.2.0';
export const CURRENT_WEB_BUILD = Number(import.meta.env?.VITE_APP_BUILD) || 0;

const UPDATE_ORIGIN = 'https://dompet.bayubmtr.my.id';
const ANDROID_RELEASE_URL = `${UPDATE_ORIGIN}/android-release.json`;
const ANDROID_POLICY_URL = `${UPDATE_ORIGIN}/android-update-policy.json`;
const ANDROID_CACHE_KEY = 'dompet_android_update_config';
const ANDROID_DISMISSED_KEY = 'dompet_dismissed_android_release';

const WEB_CACHE_KEY = 'dompet_web_update_config';
const WEB_DISMISSED_KEY = 'dompet_dismissed_web_release';

const parseSemverParts = (v) =>
  String(v || '0')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map((n) => {
      const parsed = parseInt(n, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    });

/**
 * Compare two semver strings (supports optional leading 'v' and missing parts).
 * Returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareSemver(a, b) {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  const len = Math.max(pa.length, pb.length, 3);

  for (let i = 0; i < len; i += 1) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

/**
 * Determine SemVer upgrade level from currentVersion -> latestVersion.
 * Returns 'major' | 'minor' | 'patch' | 'none'.
 */
export function getSemverDiffLevel(currentVersion, latestVersion) {
  const cur = parseSemverParts(currentVersion);
  const lat = parseSemverParts(latestVersion);
  const [cMaj = 0, cMin = 0, cPat = 0] = cur;
  const [lMaj = 0, lMin = 0, lPat = 0] = lat;

  if (lMaj > cMaj) return 'major';
  if (lMaj === cMaj && lMin > cMin) return 'minor';
  if (lMaj === cMaj && lMin === cMin && lPat > cPat) return 'patch';
  return 'none';
}

/**
 * Resolve how an available update should be presented:
 * - 'required': blocking modal (major bump in auto mode, forceUpdate, updateType === 'required', or below minSupportedVersion)
 * - 'modal': non-blocking full modal (updateType === 'modal')
 * - 'notify': non-blocking floating banner (minor/patch bump in auto mode or updateType === 'notify')
 */
export function resolveUpdatePresentation({
  currentVersion,
  latestVersion,
  minSupportedVersion,
  forceUpdate = false,
  updateType = 'auto',
} = {}) {
  const changeLevel = getSemverDiffLevel(currentVersion, latestVersion);
  const belowMin =
    typeof minSupportedVersion === 'string' &&
    compareSemver(currentVersion, minSupportedVersion) < 0;

  if (
    Boolean(forceUpdate) ||
    belowMin ||
    updateType === 'required' ||
    ((!updateType || updateType === 'auto') && changeLevel === 'major')
  ) {
    return { required: true, presentation: 'required', changeLevel };
  }

  if (updateType === 'modal') {
    return { required: false, presentation: 'modal', changeLevel };
  }

  return { required: false, presentation: 'notify', changeLevel };
}

export async function getInstalledAppInfo() {
  if (Capacitor.getPlatform() === 'android') {
    try {
      const info = await CapacitorApp.getInfo();
      return {
        platform: 'android',
        version: info.version || CURRENT_WEB_VERSION,
        build: Number(info.build) || 0,
      };
    } catch {
      return { platform: 'android', version: CURRENT_WEB_VERSION, build: 0 };
    }
  }
  return {
    platform: 'web',
    version: CURRENT_WEB_VERSION,
    build: CURRENT_WEB_BUILD,
  };
}

function readJsonCache(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

export async function fetchWebVersionManifest() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('Web version manifest unavailable');
    const data = await res.json();
    localStorage.setItem(WEB_CACHE_KEY, JSON.stringify(data));
    return data;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function checkWebUpdate({ ignoreDismissed = false } = {}) {
  let manifest;
  try {
    manifest = await fetchWebVersionManifest();
  } catch {
    manifest = readJsonCache(WEB_CACHE_KEY);
  }

  if (!manifest || typeof manifest.version !== 'string') {
    return {
      platform: 'web',
      hasUpdate: false,
      required: false,
      dismissed: false,
      currentVersion: CURRENT_WEB_VERSION,
      currentBuild: CURRENT_WEB_BUILD,
      latestVersion: CURRENT_WEB_VERSION,
      latestBuild: CURRENT_WEB_BUILD,
      title: '',
      message: '',
      changelog: [],
      releasedAt: null,
    };
  }

  const latestVersion = String(manifest.version);
  const latestBuild = Number(manifest.build) || 0;
  const semverAhead = compareSemver(latestVersion, CURRENT_WEB_VERSION) > 0;
  const buildAhead = CURRENT_WEB_BUILD > 0 && latestBuild > CURRENT_WEB_BUILD;
  const hasUpdate = semverAhead || buildAhead;

  const resolved = hasUpdate
    ? resolveUpdatePresentation({
        currentVersion: CURRENT_WEB_VERSION,
        latestVersion,
        minSupportedVersion: manifest.minSupportedVersion,
        forceUpdate: manifest.forceUpdate,
        updateType: manifest.updateType || 'auto',
      })
    : { required: false, presentation: 'notify', changeLevel: 'none' };

  const required = resolved.required;
  const releaseKey = `${latestVersion}:${latestBuild}`;
  const dismissedKey = localStorage.getItem(WEB_DISMISSED_KEY);
  const dismissed = hasUpdate && !required && !ignoreDismissed && dismissedKey === releaseKey;

  const changelog = Array.isArray(manifest.changelog)
    ? manifest.changelog.filter((item) => typeof item === 'string' && item.trim())
    : [];

  return {
    platform: 'web',
    hasUpdate,
    required,
    presentation: resolved.presentation,
    changeLevel: resolved.changeLevel,
    dismissed,
    releaseKey,
    currentVersion: CURRENT_WEB_VERSION,
    currentBuild: CURRENT_WEB_BUILD,
    latestVersion,
    latestBuild,
    title: typeof manifest.title === 'string' ? manifest.title : `Dompet Bersama v${latestVersion}`,
    message: typeof manifest.message === 'string'
      ? manifest.message
      : 'Versi terbaru aplikasi siap diterapkan langsung tanpa kehilangan data Anda.',
    changelog,
    releasedAt: manifest.releasedAt || null,
  };
}

function parseAndroidConfig(release, policy, currentVersion, currentVersionCode) {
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

  const belowMinCode = currentVersionCode < minimumVersionCode;
  const available = currentVersionCode < latestVersionCode;
  const latestVersion = typeof release.versionName === 'string' ? release.versionName : String(latestVersionCode);
  const resolved = resolveUpdatePresentation({
    currentVersion,
    latestVersion,
    forceUpdate: belowMinCode || Boolean(release?.forceUpdate) || Boolean(policy?.forceUpdate),
    updateType: release?.updateType || policy?.updateType || 'auto',
  });
  const required = belowMinCode || resolved.required;
  const changelog = Array.isArray(release.changelog)
    ? release.changelog.filter((item) => typeof item === 'string' && item.trim())
    : [];

  return {
    platform: 'android',
    hasUpdate: required || available,
    required,
    presentation: required ? 'required' : resolved.presentation,
    changeLevel: resolved.changeLevel,
    releaseKey: String(latestVersionCode),
    currentVersion,
    currentBuild: currentVersionCode,
    latestVersion,
    latestBuild: latestVersionCode,
    downloadUrl: release.downloadUrl,
    title: required ? 'Perbarui untuk melanjutkan' : `Dompet Bersama v${latestVersion}`,
    message: typeof (required ? policy?.requiredMessage : policy?.optionalMessage) === 'string'
      ? (required ? policy.requiredMessage : policy.optionalMessage)
      : 'Unduh versi terbaru Dompet Bersama.',
    changelog,
  };
}

async function fetchAndroidConfig() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const [releaseResponse, policyResponse] = await Promise.all([
      fetch(ANDROID_RELEASE_URL, { cache: 'no-store', signal: controller.signal }),
      fetch(ANDROID_POLICY_URL, { cache: 'no-store', signal: controller.signal }),
    ]);
    if (!releaseResponse.ok || !policyResponse.ok) throw new Error('Update metadata is unavailable');
    const config = { release: await releaseResponse.json(), policy: await policyResponse.json() };
    localStorage.setItem(ANDROID_CACHE_KEY, JSON.stringify(config));
    return config;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function checkAndroidUpdate({ ignoreDismissed = false } = {}) {
  let config;
  try {
    config = await fetchAndroidConfig();
  } catch {
    config = readJsonCache(ANDROID_CACHE_KEY);
  }

  const info = await getInstalledAppInfo();
  const currentVersionCode = info.build;

  if (!config || !Number.isSafeInteger(currentVersionCode) || currentVersionCode <= 0) {
    return {
      platform: 'android',
      hasUpdate: false,
      required: false,
      dismissed: false,
      currentVersion: info.version,
      currentBuild: currentVersionCode,
      latestVersion: info.version,
      latestBuild: currentVersionCode,
      title: '',
      message: '',
      changelog: [],
    };
  }

  const parsed = parseAndroidConfig(config.release, config.policy, info.version, currentVersionCode);
  if (!parsed || !parsed.hasUpdate) {
    return {
      platform: 'android',
      hasUpdate: false,
      required: false,
      dismissed: false,
      currentVersion: info.version,
      currentBuild: currentVersionCode,
      latestVersion: info.version,
      latestBuild: currentVersionCode,
      title: '',
      message: '',
      changelog: [],
    };
  }

  const dismissedRelease = Number(localStorage.getItem(ANDROID_DISMISSED_KEY));
  const dismissed = !parsed.required && !ignoreDismissed && dismissedRelease === parsed.latestBuild;

  return {
    ...parsed,
    dismissed,
  };
}

export async function checkForAppUpdate(options = {}) {
  if (Capacitor.getPlatform() === 'android') {
    return checkAndroidUpdate(options);
  }
  return checkWebUpdate(options);
}

export function dismissAppUpdate(platform, releaseKey) {
  if (!releaseKey) return;
  if (platform === 'android') {
    localStorage.setItem(ANDROID_DISMISSED_KEY, String(releaseKey));
  } else {
    localStorage.setItem(WEB_DISMISSED_KEY, String(releaseKey));
  }
}

/**
 * Perform an in-app update for Web/PWA:
 * - Ask waiting Service Worker to activate immediately (SKIP_WAITING)
 * - Clear Cache Storage buckets (never touches localStorage so user data/auth remain intact)
 * - Reload the app to load the fresh bundle
 */
export async function applyWebInAppUpdate() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            await reg.update();
          } catch {
            // ignore network update error
          }
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        })
      );
    }

    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } finally {
    window.location.reload();
  }
}
