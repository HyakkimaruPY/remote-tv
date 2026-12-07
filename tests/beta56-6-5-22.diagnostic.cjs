'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const acorn = require('acorn');

function readJson(path) { return JSON.parse(fs.readFileSync(path, 'utf8')); }
function verifyModule(module) {
  const bytes = fs.readFileSync(module.path);
  assert.equal(bytes.length, module.bytes, module.id + ' byte length');
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), module.sha256, module.id + ' SHA-256');
  if (module.type === 'js') {
    acorn.parse(bytes.toString('utf8'), { ecmaVersion: 5 });
  }
}

const active = readJson('manifest.json');
const archive22 = readJson('manifest.beta56-6-5-22.json');
const baseline19 = readJson('manifest.beta56-6-5-19.json');
const expected = JSON.parse(JSON.stringify(baseline19));
expected.version = '0.56-beta.6.5.22';
expected.release = '2026.12.07-beta.56.6.5.22';

assert.deepEqual(active, archive22, 'active and archived manifests must match');
assert.deepEqual(active, expected, '6.5.22 must differ from intact 6.5.19 only in version/release metadata');
assert.equal(active.modules.length, 48);
assert.ok(['0.56-beta.6.5.21', '0.56-beta.6.5.22'].includes(fs.readFileSync('version', 'utf8').trim()), 'marker is .21 during staging or .22 after activation');

const expectedPaths = {
  app: 'apps/player1/app.beta56-6-5-19.js',
  'xtream-stream-router': 'system/readable/xtream-stream-router.beta56-6-5-16.js',
  'xtream-ui': 'system/readable/xtream-ui.beta56-6-5-18.js'
};
for (const id of Object.keys(expectedPaths)) {
  const module = active.modules.find(item => item.id === id);
  assert.ok(module, 'module present: ' + id);
  assert.equal(module.path, expectedPaths[id], id + ' must come from the intact historical baseline');
}
active.modules.forEach(verifyModule);
console.log('PASS: .22 uses exactly the 48 modules from .19; all bytes/SHA-256 match and every JavaScript file parses as ES5.');
