import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

// Everything below runs against an isolated database/uploads folder and never reaches a real
// service: Supabase is pointed at a closed local port.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'onej-server-test-'));
const clientDist = fs.mkdtempSync(path.join(os.tmpdir(), 'onej-dist-test-'));
fs.writeFileSync(path.join(clientDist, 'index.html'), '<!doctype html><title>spa</title>');
process.env.DATA_DIR = dataDir;
process.env.SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only-not-a-real-key';

const { createApp } = await import('./app.js');
const { db, uploadsDir } = await import('./db.js');

after(() => {
  db.close(); // Windows cannot delete a database file that is still open
  fs.rmSync(dataDir, { recursive: true, force: true });
  fs.rmSync(clientDist, { recursive: true, force: true });
});

const STRONG_PASSWORD = 'integration-test-only-' + 'k4Rz81Wd';
const OLD_PUBLIC_ADMIN_PASSWORD = ['ember', 'admin', '2026'].join('-');
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

type EnvPatch = Record<string, string | undefined>;

/** Runs `fn` with temporary env vars, restoring them afterwards. */
async function withEnv(patch: EnvPatch, fn: () => Promise<void>): Promise<void> {
  const saved: EnvPatch = {};
  for (const key of Object.keys(patch)) saved[key] = process.env[key];
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

/** Env for a production-like deployment (Railway): trust proxy, Secure cookies, no dev defaults. */
const PROD: EnvPatch = {
  NODE_ENV: 'production',
  ADMIN_PASSWORD: STRONG_PASSWORD,
  SESSION_SECRET: 'integration-test-session-secret-0123456789',
  CSP_MODE: undefined,
};
const DEV: EnvPatch = {
  NODE_ENV: undefined,
  RAILWAY_ENVIRONMENT_NAME: undefined,
  RAILWAY_ENVIRONMENT: undefined,
  RAILWAY_PROJECT_ID: undefined,
  ADMIN_PASSWORD: STRONG_PASSWORD,
  SESSION_SECRET: undefined,
  CSP_MODE: undefined,
};

async function withServer(env: EnvPatch, run: (base: string) => Promise<void>): Promise<void> {
  await withEnv(env, async () => {
    const app = createApp({ clientDist });
    const server: Server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address() as AddressInfo;
    try {
      await run(`http://127.0.0.1:${port}`);
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
    }
  });
}

function json(body: unknown, headers: Record<string, string> = {}): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  };
}

async function login(base: string, password: string, headers: Record<string, string> = {}) {
  const res = await fetch(`${base}/api/admin/login`, json({ password }, headers));
  const setCookie = res.headers.getSetCookie();
  const cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
  await res.arrayBuffer();
  return { status: res.status, cookie, setCookie, retryAfter: res.headers.get('retry-after') };
}

describe('security headers', () => {
  test('API responses carry the baseline headers and do not advertise Express', async () => {
    await withServer(DEV, async (base) => {
      const res = await fetch(`${base}/api/health`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.match(res.headers.get('permissions-policy') ?? '', /camera=\(\)/);
      assert.equal(res.headers.get('x-powered-by'), null);
      assert.match(res.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
      await res.arrayBuffer();
    });
  });

  test('the SPA shell is served with the CSP as well', async () => {
    await withServer(DEV, async (base) => {
      const res = await fetch(`${base}/some/client/route`);
      assert.equal(res.status, 200);
      assert.match(await res.text(), /<title>spa<\/title>/);
      const csp = res.headers.get('content-security-policy') ?? '';
      assert.match(csp, /script-src 'self' https:\/\/challenges\.cloudflare\.com/);
      assert.ok(!/unsafe-eval/.test(csp));
    });
  });

  test('HSTS is sent only for real HTTPS requests behind the proxy', async () => {
    await withServer(PROD, async (base) => {
      const plain = await fetch(`${base}/api/health`);
      assert.equal(plain.headers.get('strict-transport-security'), null);
      await plain.arrayBuffer();
      const https = await fetch(`${base}/api/health`, { headers: { 'x-forwarded-proto': 'https' } });
      assert.match(https.headers.get('strict-transport-security') ?? '', /^max-age=\d+$/);
      await https.arrayBuffer();
    });
    await withServer(DEV, async (base) => {
      const res = await fetch(`${base}/api/health`, { headers: { 'x-forwarded-proto': 'https' } });
      assert.equal(res.headers.get('strict-transport-security'), null, 'dev server must ignore spoofed proto');
      await res.arrayBuffer();
    });
  });

  test('CSP_MODE switches between enforce, report-only and off', async () => {
    await withServer({ ...DEV, CSP_MODE: 'report-only' }, async (base) => {
      const res = await fetch(`${base}/api/health`);
      assert.equal(res.headers.get('content-security-policy'), null);
      assert.ok(res.headers.get('content-security-policy-report-only'));
      await res.arrayBuffer();
    });
    await withServer({ ...DEV, CSP_MODE: 'off' }, async (base) => {
      const res = await fetch(`${base}/api/health`);
      assert.equal(res.headers.get('content-security-policy'), null);
      assert.equal(res.headers.get('content-security-policy-report-only'), null);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff', 'other headers stay on');
      await res.arrayBuffer();
    });
  });

  test('malformed JSON is a 400, not a 500', async () => {
    await withServer(DEV, async (base) => {
      const res = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{not json',
      });
      assert.equal(res.status, 400);
      assert.deepEqual(await res.json(), { error: 'Invalid JSON body.' });
    });
  });
});

describe('admin login', () => {
  test('production refuses a password shorter than 16 characters', async () => {
    await withServer({ ...PROD, ADMIN_PASSWORD: 'short-password' }, async (base) => {
      const res = await fetch(`${base}/api/admin/login`, json({ password: 'short-password' }));
      const text = await res.text();
      assert.equal(res.status, 503);
      assert.ok(!text.includes('short-password'));
    });
  });

  test('refuses to log in when ADMIN_PASSWORD is not configured (no built-in default)', async () => {
    for (const env of [PROD, DEV]) {
      await withServer({ ...env, ADMIN_PASSWORD: undefined }, async (base) => {
        for (const guess of [OLD_PUBLIC_ADMIN_PASSWORD, 'admin', '']) {
          const result = await login(base, guess || 'x');
          assert.equal(result.status, 503);
          assert.deepEqual(result.setCookie, []);
        }
      });
    }
  });

  test('refuses a password that is published in the repo when running in production', async () => {
    await withServer({ ...PROD, ADMIN_PASSWORD: OLD_PUBLIC_ADMIN_PASSWORD }, async (base) => {
      const result = await login(base, OLD_PUBLIC_ADMIN_PASSWORD);
      assert.equal(result.status, 503);
      assert.equal(result.cookie, '');
    });
  });

  test('wrong password is 401, right password opens a session', async () => {
    await withServer(DEV, async (base) => {
      assert.equal((await login(base, 'wrong')).status, 401);
      const ok = await login(base, STRONG_PASSWORD);
      assert.equal(ok.status, 200);
      assert.match(ok.cookie, /^connect\.sid=/);
      const me = await fetch(`${base}/api/admin/me`, { headers: { cookie: ok.cookie } });
      assert.deepEqual(await me.json(), { authenticated: true });
      const anon = await fetch(`${base}/api/admin/me`);
      assert.deepEqual(await anon.json(), { authenticated: false });
    });
  });

  test('session cookie is HttpOnly + SameSite=Lax, and Secure when the request was HTTPS', async () => {
    await withServer(PROD, async (base) => {
      const https = await login(base, STRONG_PASSWORD, { 'x-forwarded-proto': 'https' });
      const attrs = https.setCookie[0];
      assert.match(attrs, /HttpOnly/i);
      assert.match(attrs, /SameSite=Lax/i);
      assert.match(attrs, /;\s*Secure/i);
      const http = await login(base, STRONG_PASSWORD);
      assert.ok(!/;\s*Secure/i.test(http.setCookie[0]), 'plain-HTTP health checks must still work');
    });
  });

  test('admin API responses are not cacheable', async () => {
    await withServer(DEV, async (base) => {
      const res = await fetch(`${base}/api/admin/me`);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      await res.arrayBuffer();
    });
  });

  test('brute force is throttled per client IP and the lock does not leak to other clients', async () => {
    await withServer(PROD, async (base) => {
      const attacker = { 'x-forwarded-for': '203.0.113.7' };
      for (let i = 0; i < 10; i++) {
        assert.equal((await login(base, `guess-${i}`, attacker)).status, 401);
      }
      const blocked = await login(base, STRONG_PASSWORD, attacker);
      assert.equal(blocked.status, 429, 'even the right password is refused while locked');
      assert.ok(Number(blocked.retryAfter) > 0);
      const bystander = await login(base, STRONG_PASSWORD, { 'x-forwarded-for': '198.51.100.9' });
      assert.equal(bystander.status, 200);
    });
  });

  test('a successful login clears the failure counter', async () => {
    await withServer(PROD, async (base) => {
      const client = { 'x-forwarded-for': '203.0.113.50' };
      for (let i = 0; i < 9; i++) await login(base, `guess-${i}`, client);
      assert.equal((await login(base, STRONG_PASSWORD, client)).status, 200);
      for (let i = 0; i < 9; i++) {
        assert.equal((await login(base, `again-${i}`, client)).status, 401);
      }
    });
  });
});

describe('photo upload', () => {
  async function upload(base: string, cookie: string | null, file: { name: string; type: string; data: Buffer }) {
    const form = new FormData();
    form.append('photo', new Blob([new Uint8Array(file.data)], { type: file.type }), file.name);
    form.append('caption', 'x'.repeat(500));
    return fetch(`${base}/api/admin/masters/1/photos`, {
      method: 'POST',
      headers: cookie ? { cookie } : {},
      body: form,
    });
  }

  test('requires an admin session', async () => {
    await withServer(DEV, async (base) => {
      const res = await upload(base, null, { name: 'a.png', type: 'image/png', data: PNG_1X1 });
      assert.equal(res.status, 401);
      await res.arrayBuffer();
    });
  });

  test('rejects HTML and SVG even when the file name looks harmless', async () => {
    await withServer(DEV, async (base) => {
      const { cookie } = await login(base, STRONG_PASSWORD);
      for (const file of [
        { name: 'page.html', type: 'text/html', data: Buffer.from('<script>alert(1)</script>') },
        { name: 'x.svg', type: 'image/svg+xml', data: Buffer.from('<svg onload="alert(1)"/>') },
        { name: 'x.png', type: 'application/octet-stream', data: PNG_1X1 },
      ]) {
        const res = await upload(base, cookie, file);
        assert.equal(res.status, 400, `${file.type} must be rejected`);
        await res.arrayBuffer();
      }
    });
  });

  test('a declared image type whose bytes are HTML is deleted and not stored', async () => {
    await withServer(DEV, async (base) => {
      const { cookie } = await login(base, STRONG_PASSWORD);
      const before = new Set(fs.readdirSync(uploadsDir));
      const res = await upload(base, cookie, {
        name: 'photo.png',
        type: 'image/png',
        data: Buffer.from('<html><script>alert(1)</script></html>'),
      });
      const text = await res.text();
      assert.equal(res.status, 400);
      assert.equal(JSON.parse(text).error, 'The file content does not match an allowed image type.');
      assert.ok(!text.includes('<script>'));
      const added = fs.readdirSync(uploadsDir).filter((name) => !before.has(name));
      assert.deepEqual(added, []);
    });
  });

  test('the stored extension comes from the validated type, never from the file name', async () => {
    await withServer(DEV, async (base) => {
      const { cookie } = await login(base, STRONG_PASSWORD);
      const res = await upload(base, cookie, { name: 'evil.html', type: 'image/png', data: PNG_1X1 });
      assert.equal(res.status, 201);
      const body = (await res.json()) as { photo: { url: string; caption: string } };
      assert.match(body.photo.url, /^\/uploads\/\d+-[a-z0-9]+\.png$/);
      assert.equal(body.photo.caption.length, 200, 'caption is capped');

      const served = await fetch(`${base}${body.photo.url}`);
      assert.equal(served.status, 200);
      assert.equal(served.headers.get('content-type'), 'image/png');
      assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
      assert.match(served.headers.get('content-security-policy') ?? '', /sandbox/);
      await served.arrayBuffer();
    });
  });
});

describe('public endpoints', () => {
  test('the retired booking lookup no longer returns personal data', async () => {
    const ref = 'SP-20260101-01';
    const phone = '+852 0000 0000';
    db.prepare(
      `INSERT INTO bookings (ref, name, phone, date, start_time, duration, notes, status, master_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(ref, 'Test Guest', phone, '2026-01-01', '12:00', 60, 'private note', 'pending', 1);
    await withServer(DEV, async (base) => {
      const res = await fetch(`${base}/api/bookings/${ref}`);
      const text = await res.text();
      assert.equal(res.status, 410);
      assert.ok(!text.includes('Test Guest') && !text.includes(phone) && !text.includes('private note'));
    });
  });

  test('month availability validates year and month', async () => {
    await withServer(DEV, async (base) => {
      for (const query of [
        'year=999999999&month=1',
        'year=2026.5&month=1',
        'year=1999&month=1',
        'year=2026&month=13',
        'year=2026&month=0',
        'year=abc&month=1',
      ]) {
        const res = await fetch(`${base}/api/availability/month?${query}&masterId=1`);
        assert.equal(res.status, 400, query);
        await res.arrayBuffer();
      }
      const ok = await fetch(`${base}/api/availability/month?year=2026&month=12&masterId=1`);
      assert.equal(ok.status, 200);
      await ok.arrayBuffer();
    });
  });

  test('public reads are rate limited per client IP; health checks are not', async () => {
    await withServer(PROD, async (base) => {
      const ip = { 'x-forwarded-for': '203.0.113.80' };
      for (let i = 0; i < 60; i++) {
        const res = await fetch(`${base}/api/masters`, { headers: ip });
        assert.equal(res.status, 200);
        await res.arrayBuffer();
      }
      const blocked = await fetch(`${base}/api/availability/month?year=2026&month=12&masterId=1`, { headers: ip });
      assert.equal(blocked.status, 429);
      assert.ok(Number(blocked.headers.get('retry-after')) > 0);
      await blocked.arrayBuffer();

      for (let i = 0; i < 3; i++) {
        const health = await fetch(`${base}/api/health`, { headers: ip });
        assert.equal(health.status, 200);
        await health.arrayBuffer();
      }
      const other = await fetch(`${base}/api/masters`, { headers: { 'x-forwarded-for': '198.51.100.80' } });
      assert.equal(other.status, 200);
      await other.arrayBuffer();
    });
  });

  test('JSON bodies larger than 100kb are refused', async () => {
    await withServer(DEV, async (base) => {
      const res = await fetch(`${base}/api/masters/1/comments`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ author_name: 'Visitor', body: 'x'.repeat(110_000) }),
      });
      const text = await res.text();
      assert.equal(res.status, 413);
      assert.equal(JSON.parse(text).error, 'Request body too large.');
      assert.ok(text.length < 200);
    });
  });

  test('an admin cannot store a script address as a photo', async () => {
    await withServer(DEV, async (base) => {
      const { cookie } = await login(base, STRONG_PASSWORD);
      const res = await fetch(`${base}/api/admin/masters/1`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ avatar_url: 'javascript:alert(1)' }),
      });
      const text = await res.text();
      assert.equal(res.status, 400);
      assert.ok(!text.includes('javascript:'));
      const saved = db.prepare(`SELECT avatar_url FROM masters WHERE id = 1`).get() as { avatar_url: string };
      assert.notEqual(saved.avatar_url, 'javascript:alert(1)');
    });
  });

  test('public comments are rate limited per client IP', async () => {
    await withServer(PROD, async (base) => {
      const post = (ip: string) =>
        fetch(
          `${base}/api/masters/1/comments`,
          json({ author_name: 'Visitor', body: 'Nice' }, { 'x-forwarded-for': ip }),
        );
      for (let i = 0; i < 5; i++) {
        const res = await post('203.0.113.20');
        assert.equal(res.status, 201);
        await res.arrayBuffer();
      }
      const blocked = await post('203.0.113.20');
      assert.equal(blocked.status, 429);
      assert.ok(Number(blocked.headers.get('retry-after')) > 0);
      await blocked.arrayBuffer();
      const other = await post('198.51.100.30');
      assert.equal(other.status, 201);
      await other.arrayBuffer();
    });
  });
});

describe('error responses', () => {
  test('desk booking failures do not leak upstream details to the browser', async () => {
    await withServer(DEV, async (base) => {
      const { cookie } = await login(base, STRONG_PASSWORD);
      const originalError = console.error;
      console.error = () => undefined; // the failure is logged server-side on purpose
      try {
        const res = await fetch(`${base}/api/admin/bookings`, { headers: { cookie } });
        const text = await res.text();
        assert.equal(res.status, 503);
        assert.deepEqual(JSON.parse(text), { error: 'Could not load desk bookings.' });
        assert.ok(!/127\.0\.0\.1|ECONNREFUSED|fetch failed|test-only/i.test(text));
      } finally {
        console.error = originalError;
      }
    });
  });
});
