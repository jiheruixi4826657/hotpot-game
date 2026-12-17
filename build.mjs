// 產生單檔版 index.html（雙擊即可玩）。需要先安裝 esbuild：npm i -D esbuild，再執行 node build.mjs
import { build } from 'esbuild';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(p, import.meta.url));
const MIME = { mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', glb: 'model/gltf-binary', woff2: 'font/woff2' };
const dataUri = async p => `data:${MIME[p.split('.').pop().toLowerCase()] || 'application/octet-stream'};base64,${(await readFile(at(p))).toString('base64')}`;

// 把設定檔中 enabled 的素材直接嵌入
const { ASSETS } = await import('./src/config/assets.js');
for (const group of Object.values(ASSETS)) for (const a of Object.values(group)) {
  if (!a.enabled) continue;
  if (await stat(at(a.path)).catch(() => null)) a.path = await dataUri(a.path);
  else { console.warn('找不到素材，改用佔位：' + a.path); a.enabled = false; }
}
const out = await build({
  entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', legalComments: 'inline',
  plugins: [{ name: 'local', setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: at('vendor/three/three.module.js') }));
    b.onResolve({ filter: /^three\/addons\// }, x => ({ path: at('vendor/three/addons/' + x.path.slice(13)) }));
    b.onLoad({ filter: /config[\\/]assets\.js$/ }, () => ({ contents: 'export const ASSETS=' + JSON.stringify(ASSETS), loader: 'js' }));
  } }],
});
let css = await readFile(at('style.css'), 'utf8');
for (const f of ['display', 'round']) css = css.replace(`fonts/${f}.woff2`, await dataUri(`fonts/${f}.woff2`));
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let html = await readFile(at('dev.html'), 'utf8');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>`)
  .replace(/<script type="importmap">.*?<\/script>\n/, '')
  .replace('<script type="module" src="src/main.js"></script>', () => `<script>${js}</script>`);
await writeFile(at('index.html'), html);
console.log(`index.html 完成（${(html.length / 1048576).toFixed(1)} MB）`);
