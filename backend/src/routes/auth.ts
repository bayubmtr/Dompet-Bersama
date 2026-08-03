import { Hono } from 'hono';
import { sign } from 'hono/jwt';
import type { AppBindings } from '../types';

const auth = new Hono<AppBindings>();
const PBKDF2_ITERATIONS = 100_000;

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

  const token = await sign({ userId: user.id, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 }, c.env.JWT_SECRET, 'HS256');
  return c.json({ user, token, message: 'Registrasi berhasil' }, 201);
});

auth.post('/login', async (c) => {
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
  const token = await sign({ userId: user.id, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 }, c.env.JWT_SECRET, 'HS256');
  return c.json({ user: safeUser, token, message: 'Login berhasil' });
});

export default auth;
