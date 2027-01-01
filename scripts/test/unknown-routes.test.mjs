import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

register('./register.mjs', import.meta.url);

const { isKnownPagePath } = await import('../../lib/app-routes.ts');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

const REAL_ROUTES = ['/', '/privacy', '/terms', '/signin', '/signup', '/welcome', '/brand', '/pricing'];
const UNKNOWN_ROUTES = ['/this-route-should-404', '/admin', '/ar', '/en'];

test('legal pages are explicit routes so unknown single-segment paths cannot match a catch-all', () => {
  assert.equal(existsSync(join(ROOT, 'app/[doc]/page.tsx')), false);
  assert.equal(existsSync(join(ROOT, 'app/privacy/page.tsx')), true);
  assert.equal(existsSync(join(ROOT, 'app/terms/page.tsx')), true);
  assert.equal(existsSync(join(ROOT, 'app/admin/page.tsx')), false);
});

test('known page paths stay recognized and unknown paths including /admin do not', () => {
  for (const path of ['/', '/privacy', '/terms', '/signin', '/signup', '/welcome', '/shared/abc', '/deck/slug']) {
    assert.equal(isKnownPagePath(path), true, path);
  }
  for (const path of ['/this-route-should-404', '/admin', '/ar', '/en', '/privacy/extra']) {
    assert.equal(isKnownPagePath(path), false, path);
  }
});

async function unusedPort() {
  return await new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
    server.on('error', reject);
  });
}

async function waitForServer(base, child) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`next start exited early with code ${child.exitCode}`);
    }
    try {
      const response = await fetch(`${base}/privacy`, { redirect: 'manual' });
      if (response.ok) return;
    } catch {
      // Server is still booting.
    }
    await delay(200);
  }
  throw new Error(`timed out waiting for ${base}`);
}

async function withProductionServer(run) {
  if (process.env.VITALID_BASE_URL) {
    await run(process.env.VITALID_BASE_URL.replace(/\/$/, ''));
    return;
  }
  if (!existsSync(join(ROOT, '.next/BUILD_ID'))) {
    throw new Error('production build missing; run npm run build before this test');
  }

  const port = await unusedPort();
  const nextBin = join(ROOT, 'node_modules/next/dist/bin/next');
  const child = spawn(process.execPath, [nextBin, 'start', '--port', String(port), '--hostname', '127.0.0.1'], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  let output = '';
  child.stdout.on('data', (chunk) => {
    output += chunk;
  });
  child.stderr.on('data', (chunk) => {
    output += chunk;
  });

  try {
    const base = `http://127.0.0.1:${port}`;
    await waitForServer(base, child);
    await run(base);
  } catch (error) {
    error.message = `${error.message}\n${output}`;
    throw error;
  } finally {
    if (child.pid) {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        child.kill('SIGTERM');
      }
    }
    await Promise.race([
      new Promise((resolve) => child.once('exit', resolve)),
      delay(5_000).then(() => {
        if (child.pid) {
          try {
            process.kill(-child.pid, 'SIGKILL');
          } catch {
            child.kill('SIGKILL');
          }
        }
      }),
    ]);
  }
}

test('unknown routes and /admin return HTTP 404 while real pages stay available', async () => {
  await withProductionServer(async (base) => {
    for (const path of UNKNOWN_ROUTES) {
      const response = await fetch(`${base}${path}`, { redirect: 'manual' });
      const body = await response.text();
      assert.equal(response.status, 404, `${path} status`);
      assert.match(body, /not-found/, `${path} should render the not-found page`);
      assert.doesNotMatch(body, /Welcome to Vital ID/, `${path} must not SSR the welcome copy`);
    }

    const nested = await fetch(`${base}/no-such-nested/path`, { redirect: 'manual' });
    assert.equal(nested.status, 404, 'nested unknown path');

    for (const path of REAL_ROUTES) {
      const response = await fetch(`${base}${path}`, { redirect: 'manual' });
      assert.equal(response.status, 200, `${path} should keep working`);
    }

    const privacy = await (await fetch(`${base}/privacy`)).text();
    assert.match(privacy, /Privacy Policy/);
    const terms = await (await fetch(`${base}/terms`)).text();
    assert.match(terms, /Terms of Service/);
  });
});
