import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Package the v2 release for opening directly from disk (Играть-v2.html),
// including self-hosted fonts, media, author metadata, and the AI Web Worker.
const project = fileURLToPath(new URL('../', import.meta.url));
const release = path.join(project, 'dist/client');
const assets = path.join(release, 'assets');
const read = (name) => fs.readFileSync(path.join(assets, name), 'utf8');
const uri = (name, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(path.join(assets, name)).toString('base64');

const files = fs.readdirSync(assets);
const mime = { '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const media = Object.fromEntries(
  files.filter((n) => mime[path.extname(n)]).map((n) => [n, uri(n, mime[path.extname(n)])])
);
const author = JSON.parse(fs.readFileSync(path.join(release, 'author.json'), 'utf8'));
const notices = fs.readFileSync(path.join(release, 'third-party-notices.txt'), 'utf8');
const workerFile = files.find((n) => /^ai\.worker-.+\.js$/.test(n));
if (!workerFile) throw new Error('Missing compiled AI worker bundle in ' + assets);
const worker = read(workerFile);
const jsFile = files.find((n) => /^index-.+\.js$/.test(n));
if (!jsFile) throw new Error('Missing compiled index JS bundle in ' + assets);
const js = read(jsFile);
const cssFile = files.find((n) => /^index-.+\.css$/.test(n));
const css = cssFile
  ? read(cssFile).replace(/url\(([^)]+\.woff2?)\)/g, (_, url) => {
      const name = path.basename(url);
      return 'url(' + uri(name, name.endsWith('woff2') ? 'font/woff2' : 'font/woff') + ')';
    })
  : '';

const safeScript = (value) => value.replace(/<\/script/gi, '<\\/script');
const init =
  'window.__HNEFATAFL_OFFLINE__=' +
  JSON.stringify({ media, author }) +
  ';window.__HNEFATAFL_OFFLINE__.workerUrl=URL.createObjectURL(new Blob([' +
  JSON.stringify(worker) +
  '],{type:"text/javascript"}));';

let html = fs
  .readFileSync(path.join(release, 'index.html'), 'utf8')
  .replace(/<script type="module"[^>]+src="[^"]+"[^>]*><\/script>/g, '')
  .replace(/<link rel="stylesheet"[^>]*>/g, () => '<style>' + css + '</style>')
  .replace(/(?:\.\/|\/)assets\/(king|sanctuary|northern-march)\.webp/g, (_, name) => media[name + '.webp'])
  .replace(
    '</body>',
    () =>
      '<script type="text/plain" id="third-party-notices">' +
      safeScript(notices) +
      '</script><script>' +
      safeScript(init) +
      '</script><script type="module">' +
      safeScript(js) +
      '</script></body>'
  );

const output = path.join(project, '..', 'Играть-v2.html');
fs.writeFileSync(output, html);
console.log('Offline v2 game:', output);
