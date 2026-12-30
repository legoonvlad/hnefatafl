import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distClient = path.join(root, 'dist', 'client');
const distServer = path.join(root, 'dist', 'server');
const distHosting = path.join(root, 'dist', '.openai', 'hosting.json');
const standalonePath = path.resolve(root, '..', 'Играть-v8.html');

test('dist build artifacts exist for client, server and hosting', () => {
  assert.equal(fs.existsSync(path.join(distClient, 'index.html')), true);
  assert.equal(fs.existsSync(path.join(distClient, 'ru', 'index.html')), true);
  const ruHtml = fs.readFileSync(path.join(distClient, 'ru', 'index.html'), 'utf8');
  assert.ok(ruHtml.includes('<html lang="ru">'));
  assert.ok(ruHtml.includes('rel="canonical" href="https://hnefataflonline.com/ru/"'));
  assert.ok(ruHtml.includes('window.__HNEFATAFL_ASSET_BASE__="../"'));
  assert.equal(/"\.\/assets\//.test(ruHtml), false);
  assert.equal(fs.existsSync(path.join(distServer, 'index.js')), true);
  assert.equal(fs.existsSync(distHosting), true);

  const assets = fs.readdirSync(path.join(distClient, 'assets'));
  assert.ok(assets.some((f) => /^ai\.worker-.+\.js$/.test(f)));
  assert.ok(assets.includes('board-barrow.webp'));
  assert.ok(assets.includes('token-king.webp'));
  assert.ok(assets.includes('logo-crest.webp'));
  assert.ok(assets.includes('logo-crest-2d.webp'));
  assert.ok(assets.includes('logo-wordmark.webp'));
  assert.ok(assets.includes('logo-wordmark-2d.webp'));
  assert.ok(assets.includes('swords-clash.webp'));
  for (let i = 1; i <= 5; i++) {
    assert.ok(assets.includes(`sword-clash-${i}.ogg`));
  }
});

test('standalone Играть-v8.html embeds all core Nano Banana 3 assets and inline bundle', () => {
  assert.equal(fs.existsSync(standalonePath), true);
  const html = fs.readFileSync(standalonePath, 'utf8');
  assert.ok(html.includes('window.__HNEFATAFL_OFFLINE__'));
  assert.ok(html.includes('window.__HNEFATAFL_OFFLINE__.workerUrl'));
  assert.ok(html.includes('board-barrow.webp'));
  assert.ok(html.includes('token-king.webp'));
  assert.ok(html.includes('logo-crest.webp'));
  assert.ok(html.includes('logo-crest-2d.webp'));
  assert.ok(html.includes('logo-wordmark.webp'));
  assert.ok(html.includes('logo-wordmark-2d.webp'));
  assert.ok(html.includes('swords-clash.webp'));
  for (let i = 1; i <= 5; i++) {
    assert.ok(html.includes(`sword-clash-${i}.ogg`));
  }
  assert.ok(!html.includes('src="./assets/'));
  assert.equal((html.match(/<\/body>/gi) || []).length, 1);
  assert.equal((html.match(/<\/html>/gi) || []).length, 1);

  const assets = fs.readdirSync(path.join(distClient, 'assets'));
  const jsFile = assets.find((f) => /^index-.+\.js$/.test(f));
  assert.ok(jsFile);
  const builtJs = fs.readFileSync(path.join(distClient, 'assets', jsFile), 'utf8').replace(/<\/script/gi, '<\\/script');
  const modMatch = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(modMatch);
  assert.equal(modMatch[1], builtJs);
});

