import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(root, '..');
const dist = path.join(project, 'dist', 'client');
const assetsDir = path.join(dist, 'assets');
const files = fs.readdirSync(assetsDir);

const cssFile = files.find((f) => f.endsWith('.css'));
const jsFile = files.find((f) => /^index-.+\.js$/.test(f));
const workerFile = files.find((f) => /^ai\.worker-.+\.js$/.test(f));
if (!cssFile || !jsFile || !workerFile) {
  throw new Error('Expected built css, index js and ai.worker js in dist/client/assets');
}

const fontData = {};
for (const fontFile of files.filter((f) => f.endsWith('.woff2') || f.endsWith('.woff'))) {
  const mime = fontFile.endsWith('.woff2') ? 'font/woff2' : 'font/woff';
  fontData[fontFile] = `data:${mime};base64,${fs.readFileSync(path.join(assetsDir, fontFile)).toString('base64')}`;
}

let css = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
css = css.replace(/url\(([^)]+\.woff2?)\)/g, (match, rawUrl) => {
  const clean = rawUrl.replace(/^['"]|['"]$/g, '');
  const name = path.basename(clean);
  return fontData[name] ? `url(${fontData[name]})` : match;
});

const mimeMap = {
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.pdf': 'application/pdf',
};

const media = {};
for (const file of files) {
  const ext = path.extname(file).toLowerCase();
  const mime = mimeMap[ext];
  if (!mime) continue;
  const data = fs.readFileSync(path.join(assetsDir, file)).toString('base64');
  media[file] = `data:${mime};base64,${data}`;
}

const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');
const workerCode = fs.readFileSync(path.join(assetsDir, workerFile), 'utf8');
const author = fs.existsSync(path.join(dist, 'author.json'))
  ? JSON.parse(fs.readFileSync(path.join(dist, 'author.json'), 'utf8'))
  : {};
const notices = fs.existsSync(path.join(dist, 'third-party-notices.txt'))
  ? fs.readFileSync(path.join(dist, 'third-party-notices.txt'), 'utf8')
  : '';

let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*>/g, () => `<style>${css}</style>`);
html = html.replace(/<link[^>]*rel="preload"[^>]*as="image"[^>]*>/g, () => '');
html = html.replace(
  /(?:\.\/|\/)assets\/([a-z0-9_-]+\.(?:webp|svg))/gi,
  (match, name) => media[name] || match
);

const safeScript = (value) => value.replace(/<\/script/gi, '<\\/script');
const prelude = `<script type="text/plain" id="third-party-notices">${safeScript(notices)}</script>
<script>
window.__HNEFATAFL_OFFLINE__ = ${safeScript(JSON.stringify({ media, author }))};
window.__HNEFATAFL_OFFLINE__.workerUrl = URL.createObjectURL(new Blob([${safeScript(JSON.stringify(workerCode))}], { type: "text/javascript" }));
</script>`;

html = html.replace(/<script[^>]*type="module"[^>]*src="[^"]+"[^>]*><\/script>/g, () => '');
html = html.replace('</body>', () => `${prelude}\n<script type="module">${safeScript(js)}</script>\n</body>`);

const outPath = path.join(project, '..', 'Играть-v8.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log('Wrote standalone:', outPath, Math.round(html.length / 1024), 'KB');

