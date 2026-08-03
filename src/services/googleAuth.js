import { Capacitor, registerPlugin } from '@capacitor/core';

const GoogleAuth = registerPlugin('GoogleAuth');
let googleIdentityScript;

export function createGoogleNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function loadGoogleIdentityServices() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (googleIdentityScript) return googleIdentityScript;

  googleIdentityScript = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-google-identity]');
    const script = existing || document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleIdentity = 'true';
    script.onload = () => resolve(window.google);
    script.onerror = () => reject(new Error('Layanan Google tidak dapat dimuat'));
    if (!existing) document.head.appendChild(script);
  });
  return googleIdentityScript;
}

export async function signInWithGoogleNative(clientId, nonce) {
  if (!Capacitor.isNativePlatform()) throw new Error('Native Google Sign-In hanya tersedia di aplikasi');
  return GoogleAuth.signIn({ clientId, nonce });
}
