import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';
import worker from '../worker/index.js';

test('worker serves existing static assets without fallback', async () => {
  const calls = [];
  const response = await worker.fetch(new Request('https://example.test/assets/app.js'), {
    ASSETS: {
      fetch: async (request) => {
        calls.push(new URL(request.url).pathname);
        return new Response('asset', { status: 200 });
      },
    },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(calls, ['/assets/app.js']);
});

test('worker falls back to index.html for unknown app routes', async () => {
  const calls = [];
  const response = await worker.fetch(
    new Request('https://example.test/saga/preview', { headers: { accept: 'text/html' } }),
    {
      ASSETS: {
        fetch: async (request) => {
          const url = new URL(request.url);
          calls.push(url.pathname + url.search);
          return new Response(url.pathname === '/index.html' ? 'app' : 'missing', {
            status: url.pathname === '/index.html' ? 200 : 404,
          });
        },
      },
    }
  );

  assert.equal(response.status, 200);
  assert.deepEqual(calls, ['/saga/preview', '/index.html']);
});

test('emits Sites packaging files and self-contained Играть-v2.html', async () => {
  await access(new URL('../dist/client/index.html', import.meta.url));
  await access(new URL('../dist/server/index.js', import.meta.url));
  await access(new URL('../dist/.openai/hosting.json', import.meta.url));

  const standaloneUrl = new URL('../../Играть-v2.html', import.meta.url);
  await access(standaloneUrl);
  const html = await readFile(standaloneUrl, 'utf8');
  assert.ok(html.includes('window.__HNEFATAFL_OFFLINE__'));
  assert.ok(!/<link[^>]+rel="stylesheet"[^>]+href=/i.test(html));
  assert.ok(!/<script[^>]+src="/i.test(html));
  assert.ok(html.includes('sanctuary.webp'));
  assert.ok(html.includes('mountain-pass.ogg'));
});
