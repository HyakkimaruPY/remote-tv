const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const acorn = require('acorn');
const { JSDOM } = require('jsdom');

const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const archived = JSON.parse(fs.readFileSync('manifest.beta56-6-5-23.json', 'utf8'));
assert.deepStrictEqual(manifest, archived, 'active manifest must match its frozen archive');
assert.strictEqual(manifest.version, '0.56-beta.6.5.23');
assert.strictEqual(manifest.app, 'player1');
assert.strictEqual(manifest.ready_timeout_ms, 10000);
assert.strictEqual(manifest.modules.length, 1, 'minimal release has exactly one loader');
assert.deepStrictEqual(manifest.modules.map((item) => item.type), ['js'], 'must not replace HTML or CSS');

const moduleInfo = manifest.modules[0];
assert.strictEqual(moduleInfo.id, 'firmware-local-player-loader');
assert.strictEqual(moduleInfo.path, 'system/readable/firmware-local-player-loader.beta56-6-5-23.js');
const code = fs.readFileSync(moduleInfo.path, 'utf8');
assert.strictEqual(Buffer.byteLength(code), moduleInfo.bytes, 'module byte count mismatch');
assert.strictEqual(crypto.createHash('sha256').update(code).digest('hex'), moduleInfo.sha256, 'module SHA-256 mismatch');
acorn.parse(code, { ecmaVersion: 5, sourceType: 'script' });

assert.match(code, /script\.src\s*=\s*['"]ui\.js['"]/);
assert.match(code, /typeof w\.RawPlayer\.play/);
assert.match(code, /typeof w\.RawM3U\.open/);
assert.match(code, /script\.onload\s*=\s*markReady/);
assert.match(code, /R\.ready\('player1'\)/);
for (const forbidden of ['innerHTML', 'document.write', 'QjyMediaPlayer', 'MediaPlayer', 'initMediaPlayer', 'setSingleMedia', 'playFromStart']) {
  assert(!code.includes(forbidden), `loader must not contain player implementation/API call: ${forbidden}`);
}

function makePage(extra) {
  const dom = new JSDOM('<body><section id="menu">Firmware UI</section><button id="rawLaunch">M3U</button></body>', {
    url: 'file:///applications/YouTubeLocal/index.html',
    runScripts: 'outside-only'
  });
  const w = dom.window;
  const ready = [];
  w.YTCore = {};
  w.RemoteTV = { ready: (name) => ready.push(name) };
  if (extra) extra(w);
  w.eval(code);
  return { dom, w, ready };
}

{
  const page = makePage();
  const script = page.dom.window.document.querySelector('script[src="ui.js"]');
  assert(script, 'loader must request the local ui.js');
  assert.strictEqual(page.ready.length, 0, 'must wait for local UI script load');
  assert.strictEqual(page.dom.window.document.getElementById('menu').textContent, 'Firmware UI', 'must preserve firmware DOM');
  page.w.RawPlayer = { play: function () {} };
  page.w.RawM3U = { open: function () {} };
  script.onload();
  assert.deepStrictEqual(page.ready, ['player1'], 'must signal ready only after local player APIs exist');
  page.dom.window.close();
}

{
  const page = makePage((w) => {
    w.RawPlayer = { play: function () {} };
    w.RawM3U = { open: function () {} };
  });
  assert.deepStrictEqual(page.ready, ['player1'], 'already-loaded local player should be reused');
  assert.strictEqual(page.dom.window.document.querySelectorAll('script[src="ui.js"]').length, 0);
  page.dom.window.close();
}

{
  const page = makePage();
  const script = page.dom.window.document.querySelector('script[src="ui.js"]');
  script.onerror();
  assert.deepStrictEqual(page.ready, [], 'load failure must not falsely report ready');
  page.dom.window.close();
}

console.log('6.5.23 firmware-native loader: manifest, ES5, hash, DOM preservation and readiness checks passed');
