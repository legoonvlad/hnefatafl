import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distClient = path.join(root, 'dist', 'client');
const indexPath = path.join(distClient, 'index.html');

if (!fs.existsSync(indexPath)) {
  throw new Error('Missing dist/client/index.html. Run vite build first.');
}

let html = fs.readFileSync(indexPath, 'utf8');

const ruTitle = 'Хнефатафл онлайн - играть бесплатно в игру викингов (11x11)';
const ruDesc =
  'Играйте в хнефатафл (копенгагенские правила 11x11) онлайн бесплатно: 4 уровня сложности против компьютера или режим на двоих. Без рекламы и регистрации.';
const ruKeywords =
  'хнефатафл, хнефатафл онлайн, хнефатафл играть бесплатно, игра викингов, тафл, копенгагенский хнефатафл, настольная игра викингов, hnefatafl';

html = html
  .replace('<html lang="en">', '<html lang="ru">')
  .replace(/<title>[\s\S]*?<\/title>/, `<title>${ruTitle}</title>`)
  .replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta\n      name="description"\n      content="${ruDesc}"\n    />`
  )
  .replace(
    /<meta\s+name="keywords"\s+content="[^"]*"\s*\/>/,
    `<meta\n      name="keywords"\n      content="${ruKeywords}"\n    />`
  )
  .replace(
    '<link rel="canonical" href="https://hnefataflonline.com/" />',
    '<link rel="canonical" href="https://hnefataflonline.com/ru/" />'
  )
  .replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${ruTitle}" />`
  )
  .replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta\n      property="og:description"\n      content="${ruDesc}"\n    />`
  )
  .replace(
    '<meta property="og:url" content="https://hnefataflonline.com/" />',
    '<meta property="og:url" content="https://hnefataflonline.com/ru/" />'
  )
  .replace(
    '<meta property="og:image:alt" content="Hnefatafl - Viking strategy board game (Copenhagen 11x11)" />',
    '<meta property="og:image:alt" content="Хнефатафл - древняя скандинавская игра викингов (11x11)" />'
  )
  .replace('<meta property="og:locale" content="en_US" />', '<meta property="og:locale" content="ru_RU" />')
  .replace(
    '<meta property="og:locale:alternate" content="ru_RU" />',
    '<meta property="og:locale:alternate" content="en_US" />'
  )
  .replace(
    /<meta name="twitter:title" content="[^"]*" \/>/,
    `<meta name="twitter:title" content="${ruTitle}" />`
  )
  .replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta\n      name="twitter:description"\n      content="${ruDesc}"\n    />`
  )
  .replace(
    '"url": "https://hnefataflonline.com/",',
    '"url": "https://hnefataflonline.com/ru/",'
  )
  .replace(
    '"description": "Free browser-based Norse strategy board game played by Copenhagen 11x11 rules with 4 AI levels and local 2-player mode.",',
    '"description": "Бесплатная браузерная версия древней скандинавской игры викингов по копенгагенским правилам 11x11: 4 уровня ИИ и режим на двоих.",'
  )
  .replace(
    /<noscript>[\s\S]*?<\/noscript>/,
    `<noscript>\n      <style>#voyage{display:none}</style>\n      <p>Для игры в хнефатафл включите JavaScript в браузере.</p>\n    </noscript>`
  )
  .replace(
    /<article style="[^"]*">[\s\S]*?<\/article>/,
    `<article style="max-width:720px;margin:48px auto;padding:0 24px;color:#f1e4cc;font-family:sans-serif;line-height:1.6">
        <h1>Хнефатафл онлайн - древняя игра викингов (11x11)</h1>
        <p>Хнефатафл - бесплатная браузерная версия древней скандинавской настольной игры по копенгагенским правилам 11x11. Защищайте короля и проведите его в угол поля или окружите его за нападающих. Доступны 4 уровня игры против компьютера, режим на двоих, подсказки, отмена хода и иллюстрированные правила без рекламы и регистрации.</p>
        <p><a href="https://hnefataflonline.com/" style="color:#e8c47a">Play Hnefatafl Online in English</a></p>
      </article>`
  )
  .replaceAll('./assets/', '../assets/')
  .replaceAll('./site.webmanifest', '../site.webmanifest')
  .replace(
    '<script type="module"',
    '<script>window.__HNEFATAFL_ASSET_BASE__="../";window.__HNEFATAFL_PAGE_LANG__="ru";</script>\n    <script type="module"'
  );

if (!html.includes('<html lang="ru">')) {
  throw new Error('Failed to switch lang="ru" in generated ru/index.html');
}
if (!html.includes('rel="canonical" href="https://hnefataflonline.com/ru/"')) {
  throw new Error('Failed to set self-referencing canonical in generated ru/index.html');
}
if (/"\.\/assets\//.test(html)) {
  throw new Error('Found unrewritten ./assets/ reference in generated ru/index.html');
}

const ruDir = path.join(distClient, 'ru');
fs.mkdirSync(ruDir, { recursive: true });
fs.writeFileSync(path.join(ruDir, 'index.html'), html, 'utf8');
console.log('Generated static Russian page: dist/client/ru/index.html');
