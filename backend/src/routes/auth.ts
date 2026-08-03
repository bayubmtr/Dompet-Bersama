import { Hono } from 'hono';
import { sign } from 'hono/jwt';
import type { AppBindings } from '../types';

const auth = new Hono<AppBindings>();
const PBKDF2_ITERATIONS = 100_000;
const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

interface GoogleIdTokenPayload {
  aud: string | string[];
  email: string;
  email_verified: boolean;
  exp: number;
  hd?: string;
  iss: string;
  name?: string;
  nonce?: string;
  picture?: string;
  sub: string;
}

type GoogleTokenErrorCode =
  | 'GOOGLE_TOKEN_MALFORMED'
  | 'GOOGLE_TOKEN_UNSUPPORTED'
  | 'GOOGLE_KEYS_UNAVAILABLE'
  | 'GOOGLE_SIGNING_KEY_UNKNOWN'
  | 'GOOGLE_SIGNATURE_INVALID'
  | 'GOOGLE_AUDIENCE_MISMATCH'
  | 'GOOGLE_ISSUER_INVALID'
  | 'GOOGLE_TOKEN_EXPIRED'
  | 'GOOGLE_EMAIL_UNVERIFIED'
  | 'GOOGLE_NONCE_MISMATCH';

class GoogleTokenError extends Error {
  constructor(
    readonly code: GoogleTokenErrorCode,
    message: string,
    readonly status: 401 | 503 = 401,
  ) {
    super(message);
    this.name = 'GoogleTokenError';
  }
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (normalized.length % 4)) % 4);
  return base64ToBytes(normalized + padding);
}

function decodeJwtPart<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))) as T;
}

async function verifyGoogleIdToken(idToken: string, expectedAudience: string, expectedNonce: string): Promise<GoogleIdTokenPayload> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new GoogleTokenError('GOOGLE_TOKEN_MALFORMED', 'Token Google tidak valid. Silakan ulangi login.');
  }

  let header: { alg?: string; kid?: string };
  try {
    header = decodeJwtPart<{ alg?: string; kid?: string }>(parts[0]);
  } catch {
    throw new GoogleTokenError('GOOGLE_TOKEN_MALFORMED', 'Token Google tidak valid. Silakan ulangi login.');
  }
  if (header.alg !== 'RS256' || !header.kid) {
    throw new GoogleTokenError('GOOGLE_TOKEN_UNSUPPORTED', 'Token Google tidak didukung. Silakan ulangi login.');
  }

  let response: Response;
  try {
    response = await fetch(GOOGLE_JWKS_URL, { headers: { Accept: 'application/json' } });
  } catch {
    throw new GoogleTokenError('GOOGLE_KEYS_UNAVAILABLE', 'Google sementara tidak dapat dihubungi. Silakan coba lagi.', 503);
  }
  if (!response.ok) {
    throw new GoogleTokenError('GOOGLE_KEYS_UNAVAILABLE', 'Google sementara tidak dapat dihubungi. Silakan coba lagi.', 503);
  }

  let jwks: { keys?: Array<JsonWebKey & { kid?: string }> };
  try {
    jwks = await response.json<{ keys?: Array<JsonWebKey & { kid?: string }> }>();
  } catch {
    throw new GoogleTokenError('GOOGLE_KEYS_UNAVAILABLE', 'Google sementara tidak dapat dihubungi. Silakan coba lagi.', 503);
  }
  const jwk = jwks.keys?.find((key) => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) {
    throw new GoogleTokenError('GOOGLE_SIGNING_KEY_UNKNOWN', 'Kunci token Google belum dikenali. Silakan coba login kembali.');
  }

  const publicKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const signatureValid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  if (!signatureValid) {
    throw new GoogleTokenError('GOOGLE_SIGNATURE_INVALID', 'Tanda tangan token Google tidak valid.');
  }

  let payload: GoogleIdTokenPayload;
  try {
    payload = decodeJwtPart<GoogleIdTokenPayload>(parts[1]);
  } catch {
    throw new GoogleTokenError('GOOGLE_TOKEN_MALFORMED', 'Token Google tidak valid. Silakan ulangi login.');
  }
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  const now = Math.floor(Date.now() / 1000);
  if (!audiences.includes(expectedAudience.trim())) {
    throw new GoogleTokenError('GOOGLE_AUDIENCE_MISMATCH', 'Konfigurasi Login Google aplikasi tidak cocok.');
  }
  if (!GOOGLE_ISSUERS.has(payload.iss)) {
    throw new GoogleTokenError('GOOGLE_ISSUER_INVALID', 'Penerbit token Google tidak valid.');
  }
  if (!Number.isFinite(payload.exp) || payload.exp <= now - 30) {
    throw new GoogleTokenError('GOOGLE_TOKEN_EXPIRED', 'Sesi Google sudah kedaluwarsa. Silakan login kembali.');
  }
  if (!payload.sub || !payload.email || payload.email_verified !== true) {
    throw new GoogleTokenError('GOOGLE_EMAIL_UNVERIFIED', 'Email akun Google belum terverifikasi.');
  }
  if (!expectedNonce || payload.nonce !== expectedNonce) {
    throw new GoogleTokenError('GOOGLE_NONCE_MISMATCH', 'Sesi Login Google tidak cocok. Silakan ulangi login.');
  }
  return payload;
}

function parseGoogleLogin(body: unknown): { credential: string; nonce: string } | null {
  if (!body || typeof body !== 'object') return null;
  const data = body as Record<string, unknown>;
  if (typeof data.credential !== 'string' || typeof data.nonce !== 'string') return null;
  return { credential: data.credential.trim(), nonce: data.nonce.trim() };
}

async function createSessionToken(userId: string, secret: string): Promise<string> {
  if (!secret || secret.length < 32) throw new Error('Session signing secret is not configured');
  return sign({ userId, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 }, secret, 'HS256');
}

function sessionConfigurationError(secret: string | undefined): { error: string; code: string } | null {
  if (secret && secret.length >= 32) return null;
  return { error: 'Layanan sesi belum dikonfigurasi. Silakan coba lagi nanti.', code: 'SESSION_NOT_CONFIGURED' };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] || 0) ^ (right[index] || 0);
  }
  return difference === 0;
}

async function legacySha256(password: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<{ valid: boolean; needsUpgrade: boolean }> {
  if (!storedHash.startsWith('pbkdf2$')) {
    const calculated = await legacySha256(password);
    return {
      valid: constantTimeEqual(new TextEncoder().encode(calculated), new TextEncoder().encode(storedHash.toLowerCase())),
      needsUpgrade: true,
    };
  }

  const [, iterationsValue, saltValue, hashValue] = storedHash.split('$');
  const iterations = Number(iterationsValue);
  if (!Number.isSafeInteger(iterations) || iterations < 1 || !saltValue || !hashValue) return { valid: false, needsUpgrade: false };

  try {
    const salt = base64ToBytes(saltValue);
    const expected = base64ToBytes(hashValue);
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, expected.length * 8);
    return { valid: constantTimeEqual(new Uint8Array(bits), expected), needsUpgrade: iterations < PBKDF2_ITERATIONS };
  } catch {
    return { valid: false, needsUpgrade: false };
  }
}

function parseCredentials(body: unknown): { email: string; password: string; name: string } | null {
  if (!body || typeof body !== 'object') return null;
  const data = body as Record<string, unknown>;
  if (typeof data.email !== 'string' || typeof data.password !== 'string') return null;
  return {
    email: data.email.trim().toLowerCase(),
    password: data.password,
    name: typeof data.name === 'string' ? data.name.trim() : '',
  };
}

auth.post('/register', async (c) => {
  const sessionError = sessionConfigurationError(c.env.JWT_SECRET);
  if (sessionError) return c.json(sessionError, 503);

  const credentials = parseCredentials(await c.req.json().catch(() => null));
  if (!credentials?.email || credentials.password.length < 6) {
    return c.json({ error: 'Email valid dan password minimal 6 karakter wajib diisi' }, 400);
  }

  const existingUser = await c.env.DB.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE').bind(credentials.email).first();
  if (existingUser) return c.json({ error: 'Email sudah terdaftar. Silakan login.' }, 409);

  const now = new Date().toISOString();
  const user = {
    id: crypto.randomUUID(),
    email: credentials.email,
    name: credentials.name || credentials.email.split('@')[0],
    created_at: now,
    updated_at: now,
  };
  const passwordHash = await hashPassword(credentials.password);
  await c.env.DB.prepare(`
    INSERT INTO users (id, email, name, password_hash, created_at, updated_at, uploaded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(user.id, user.email, user.name, passwordHash, now, now, now).run();

  const token = await createSessionToken(user.id, c.env.JWT_SECRET);
  return c.json({ user, token, message: 'Registrasi berhasil' }, 201);
});

auth.post('/login', async (c) => {
  const sessionError = sessionConfigurationError(c.env.JWT_SECRET);
  if (sessionError) return c.json(sessionError, 503);

  const credentials = parseCredentials(await c.req.json().catch(() => null));
  if (!credentials?.email || !credentials.password) return c.json({ error: 'Email dan password wajib diisi' }, 400);

  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').bind(credentials.email).first<Record<string, unknown>>();
  const storedHash = typeof user?.password_hash === 'string' ? user.password_hash : '';
  const verification = storedHash ? await verifyPassword(credentials.password, storedHash) : { valid: false, needsUpgrade: false };
  if (!user || !verification.valid) return c.json({ error: 'Kredensial tidak valid' }, 401);

  if (verification.needsUpgrade) {
    const upgradedHash = await hashPassword(credentials.password);
    await c.env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ?, uploaded_at = ? WHERE id = ?')
      .bind(upgradedHash, new Date().toISOString(), new Date().toISOString(), user.id).run();
  }

  const safeUser = { ...user };
  delete safeUser.password_hash;
  const token = await createSessionToken(String(user.id), c.env.JWT_SECRET);
  return c.json({ user: safeUser, token, message: 'Login berhasil' });
});

auth.post('/google', async (c) => {
  const sessionError = sessionConfigurationError(c.env.JWT_SECRET);
  if (sessionError) return c.json(sessionError, 503);

  const input = parseGoogleLogin(await c.req.json().catch(() => null));
  if (!input?.credential || !input.nonce) return c.json({ error: 'Kredensial Google tidak lengkap' }, 400);
  if (!c.env.GOOGLE_WEB_CLIENT_ID) return c.json({ error: 'Login Google belum dikonfigurasi' }, 503);

  let googleUser: GoogleIdTokenPayload;
  try {
    googleUser = await verifyGoogleIdToken(input.credential, c.env.GOOGLE_WEB_CLIENT_ID, input.nonce);
  } catch (error) {
    if (error instanceof GoogleTokenError) {
      console.warn(JSON.stringify({ message: 'Google token rejected', code: error.code }));
      return c.json({ error: error.message, code: error.code }, error.status);
    }

    console.error(JSON.stringify({ message: 'Google token verification failed unexpectedly' }));
    return c.json({ error: 'Verifikasi Google sedang bermasalah. Silakan coba lagi.', code: 'GOOGLE_VERIFICATION_FAILED' }, 503);
  }

  try {
    const email = googleUser.email.trim().toLowerCase();
    const now = new Date().toISOString();

    let user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE google_sub = ?'
    ).bind(googleUser.sub).first<Record<string, unknown>>();

    if (!user) {
      const existingUser = await c.env.DB.prepare(
        'SELECT * FROM users WHERE email = ? COLLATE NOCASE'
      ).bind(email).first<Record<string, unknown>>();

      if (existingUser) {
        // Google is authoritative for Gmail and managed Workspace accounts. This prevents
        // an old account with a third-party email from being silently taken over.
        const isGoogleAuthoritative = email.endsWith('@gmail.com') || Boolean(googleUser.hd);
        if (!isGoogleAuthoritative) {
          return c.json({ error: 'Email ini sudah terdaftar. Masuk dengan password untuk menautkan akun secara aman.' }, 409);
        }
        await c.env.DB.prepare(`
          UPDATE users
          SET google_sub = ?, avatar_url = COALESCE(avatar_url, ?), updated_at = ?, uploaded_at = ?
          WHERE id = ?
        `).bind(googleUser.sub, googleUser.picture || null, now, now, existingUser.id).run();
        user = { ...existingUser, google_sub: googleUser.sub, avatar_url: existingUser.avatar_url || googleUser.picture || null };
      } else {
        user = {
          id: crypto.randomUUID(),
          email,
          name: googleUser.name?.trim() || email.split('@')[0],
          avatar_url: googleUser.picture || null,
          google_sub: googleUser.sub,
          created_at: now,
          updated_at: now,
          uploaded_at: now,
        };
        await c.env.DB.prepare(`
          INSERT INTO users (id, email, name, password_hash, avatar_url, google_sub, created_at, updated_at, uploaded_at)
          VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?)
        `).bind(user.id, user.email, user.name, user.avatar_url, user.google_sub, now, now, now).run();
      }
    }

    const safeUser = { ...user };
    delete safeUser.password_hash;
    delete safeUser.google_sub;
    const token = await createSessionToken(String(user.id), c.env.JWT_SECRET);
    return c.json({ user: safeUser, token, message: 'Login Google berhasil' });
  } catch (error) {
    console.error(JSON.stringify({
      message: 'Google account synchronization failed',
      error: error instanceof Error ? error.message : String(error),
    }));
    return c.json({
      error: 'Akun Google valid, tetapi data akun belum dapat disinkronkan. Silakan coba lagi.',
      code: 'GOOGLE_ACCOUNT_SYNC_FAILED',
    }, 500);
  }
});

export default auth;
