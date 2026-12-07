const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const acorn = require('acorn');
const { JSDOM } = require('jsdom');

const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const archived = JSON.parse(fs.readFileSync('manifest.beta56-6-5-24.json', 'utf8'));
const stable = JSON.parse(fs.readFileSync('manifest.beta56-6-5-23.json', 'utf8'));
assert.deepStrictEqual(manifest, archived, 'active manifest must match its archive');
assert.strictEqual(manifest.version, '0.56-beta.6.5.24');
assert.strictEqual(manifest.release, '2026.12.07-beta.56.6.5.24');
assert.strictEqual(manifest.app, 'player1');
assert.strictEqual(manifest.ready_timeout_ms, 10000);
assert.strictEqual(stable.version, '0.56-beta.6.5.23', 'stable .23 archive must remain intact');
assert.strictEqual(stable.modules.length, 1, 'stable .23 remains the firmware-native loader baseline');
assert.strictEqual(manifest.modules.length, 2);
assert.deepStrictEqual(manifest.modules.map((item) => item.type), ['css', 'js'], 'no HTML/player module may be shipped');

const styleModule = manifest.modules[0];
const loaderModule = manifest.modules[1];
assert.strictEqual(styleModule.id, 'firmware-native-ui-style');
assert.strictEqual(styleModule.path, 'apps/player1/style.firmware-native.beta56-6-5-24.css');
assert.strictEqual(loaderModule.id, stable.modules[0].id);
assert.deepStrictEqual(loaderModule, stable.modules[0], 'reuse the exact stable .23 loader');

const css = fs.readFileSync(styleModule.path, 'utf8');
assert.strictEqual(Buffer.byteLength(css), styleModule.bytes, 'CSS byte count mismatch');
assert.strictEqual(crypto.createHash('sha256').update(css).digest('hex'), styleModule.sha256, 'CSS SHA-256 mismatch');
assert(css.includes('#menu > #tv:focus') && css.includes('#menu > #rawLaunch:focus'), 'home navigation focus styling is missing');
assert(css.includes('#cats button:focus'), 'category focus styling is missing');
assert(css.includes('NAVEGAR') && css.includes('OK PARA ABRIR'), 'remote-control navigation hints are missing');
for (const forbidden of ['#player', '#stage', '#v', 'video', 'QjyMediaPlayer', 'MediaPlayer', 'XMLHttpRequest', 'fetch(', '/control/']) {
  assert(!css.includes(forbidden), `visual stylesheet must not alter playback or connection: ${forbidden}`);
}
assert(!/(^|[},])\s*(html|body)\s*[{,]/m.test(css), 'stylesheet must not change global/player geometry');

const loader = fs.readFileSync(loaderModule.path, 'utf8');
assert.strictEqual(Buffer.byteLength(loader), loaderModule.bytes, 'loader byte count mismatch');
assert.strictEqual(crypto.createHash('sha256').update(loader).digest('hex'), loaderModule.sha256, 'loader SHA-256 mismatch');
acorn.parse(loader, { ecmaVersion: 5, sourceType: 'script' });
for (const forbidden of ['QjyMediaPlayer', 'MediaPlayer', 'initMediaPlayer', 'setSingleMedia', 'playFromStart', 'XMLHttpRequest', 'fetch(']) {
  assert(!loader.includes(forbidden), `stable loader must not implement playback or networking: ${forbidden}`);
}

const dom = new JSDOM('<!doctype html><html><head></head><body>' +
  '<section id="menu"><h1>Smart</h1><button id="y2">YouTube 2</button>' +
  '<button id="tv">M3U Player</button><button id="rawLaunch">M3U bruto beta</button></section>' +
  '<section id="tvlist" class="h"><h1>M3U Player</h1><div id="cats"><button>Categoria</button></div>' +
  '<button id="tvback">Voltar</button><button id="rawIn">M3U bruto</button></section>' +
  '<section id="player" class="h"><div id="stage"><video id="v"></video></div></section>' +
  '</body></html>', { url: 'file:///applications/YouTubeLocal/index.html', runScripts: 'outside-only' });
const w = dom.window;
const tv = w.document.getElementById('tv');
const raw = w.document.getElementById('rawLaunch');
const player = w.document.getElementById('player');
const style = w.document.createElement('style');
style.textContent = css;
w.document.head.appendChild(style);
assert(w.document.styleSheets.length > 0 && w.document.styleSheets[0].cssRules.length > 20, 'CSS must parse in the DOM engine');
assert.strictEqual(w.document.getElementById('tv'), tv, 'CSS-only update must preserve the firmware TV control node');
assert.strictEqual(w.document.getElementById('rawLaunch'), raw, 'CSS-only update must preserve the firmware Raw M3U control node');
assert.strictEqual(w.document.getElementById('player'), player, 'CSS-only update must preserve the player subtree');
assert.strictEqual(tv.textContent, 'M3U Player', 'firmware control label must remain intact');
assert.strictEqual(raw.textContent, 'M3U bruto beta', 'firmware Raw M3U label must remain intact');
assert.strictEqual(w.getComputedStyle(tv).left, '80px');
assert.strictEqual(w.getComputedStyle(raw).left, '690px');
assert.strictEqual(w.getComputedStyle(w.document.querySelector('#cats button')).display, 'inline-block');

const ready = [];
w.YTCore = {};
w.RawPlayer = { play: function () {} };
w.RawM3U = { open: function () {} };
w.RemoteTV = { ready: (name) => ready.push(name) };
w.eval(loader);
assert.deepStrictEqual(ready, ['player1'], 'same .23 loader must recognize the preserved local player APIs');
assert.strictEqual(w.document.getElementById('player'), player, 'loader must not replace the player subtree');
dom.window.close();

console.log('6.5.24 interface-only: stable .23, CSS integrity/parsing, preserved firmware DOM, focus layout and unchanged loader passed');
