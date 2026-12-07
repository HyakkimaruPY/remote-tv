'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const acorn = require('acorn');
const read = p => fs.readFileSync(p, 'utf8');
const appPath = 'apps/player1/app.beta56-6-5-21.js';
const uiPath = 'system/readable/xtream-ui.beta56-6-5-21.js';
let passes = 0;
function pass(name) { passes++; console.log('PASS ' + name); }

acorn.parse(read(appPath), { ecmaVersion: 5 });
acorn.parse(read(uiPath), { ecmaVersion: 5 });
pass('6.5.21 app and active Xtream UI parse as ES5');

function nativeFixture(options) {
    let now = 0, id = 0, jobs = [];
    const ready = [], recovered = [], logs = [];
    const player = {
        getPlaybackMode: function () { return options.mode ? options.mode(now) : 2; },
        getCurrentPlayTime: function () {
            if (options.noClock) return -1;
            return options.clock ? options.clock(now) : 0;
        }
    };
    const context = {
        now: function () { return now; },
        setTimeout: function (fn, ms) { jobs.push({ id: ++id, at: now + (ms || 0), fn: fn }); return id; },
        clearTimeout: function (n) { jobs = jobs.filter(function (x) { return x.id !== n; }); },
        playbackMonitorTimer: 0,
        nativeGeneration: 1,
        nativePlayer: player,
        ex: 0,
        mediaCore: { normal: function (m) { return m === 2; } },
        window: { RemoteTV: {} },
        markDiagnostic: function (x) { logs.push(x); },
        setStatusText: function () {},
        releaseNativePlayback: function () { context.nativePlayer = null; },
        isFinite: isFinite
    };
    const source = read(appPath);
    const start = source.indexOf('function monitorNativePlayback(');
    const end = source.indexOf('function startNativeRoute(', start);
    assert.ok(start >= 0 && end > start, 'native watchdog must exist in production source');
    vm.createContext(context);
    vm.runInContext(source.slice(start, end), context);
    context.monitorNativePlayback(player, 1, function (reason) { ready.push(reason); }, function () { recovered.push(now); });
    function tick(ms) {
        const endAt = now + ms;
        for (let guard = 0; guard < 100000; guard++) {
            jobs.sort(function (a, b) { return a.at - b.at; });
            if (!jobs.length || jobs[0].at > endAt) break;
            const job = jobs.shift(); now = job.at; job.fn();
        }
        now = endAt;
    }
    return { tick: tick, ready: ready, recovered: recovered, logs: logs, health: context.window.RemoteTV.liveHealth652 };
}

{
    const e = nativeFixture({ noClock: true });
    e.tick(500);
    assert.equal(e.ready.length, 1, 'NormalPlay without a native playhead must be accepted');
    assert.match(e.ready[0], /NormalPlay/);
    assert.equal(e.health.clockUnavailable, true);
    e.tick(60 * 60 * 1000);
    assert.equal(e.recovered.length, 0, 'unavailable clock must not cause false watchdog route changes');
    pass('legacy NormalPlay without a clock remains stable for 60 minutes');
}
{
    let frozen = false;
    const e = nativeFixture({ clock: function (t) { return frozen ? 3600 : t / 1000; } });
    e.tick(60 * 60 * 1000);
    assert.equal(e.ready.length, 1);
    assert.equal(e.recovered.length, 0);
    frozen = true;
    e.tick(13000);
    assert.equal(e.recovered.length, 1, 'a playhead proven to advance and then freeze triggers recovery');
    pass('clock freeze after a 60-minute live session triggers bounded recovery');
}
{
    const e = nativeFixture({ clock: function (t) { return t / 1000; }, mode: function (t) { return t > 1500 && t < 5500 ? 0 : 2; } });
    e.tick(1500);
    assert.equal(e.ready.length, 1);
    e.tick(4000);
    assert.equal(e.recovered.length, 0, 'short buffering must not trigger decoder teardown');
    e.tick(1000);
    assert.equal(e.recovered.length, 0, 'NormalPlay restoration must preserve the current route');
    pass('transient buffering restores the active route without black-screen recovery');
}

function networkFixture() {
    const dom = new JSDOM('<!doctype html><html><head></head><body>' + read('apps/player1/shell.beta56-6-5-14.html') + '</body></html>', { url: 'http://tv.test/', runScripts: 'outside-only' });
    const w = dom.window, requests = [];
    let clock = 10000, timerId = 0, timers = [];
    w.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [clock])); } getTime() { return clock; } static now() { return clock; } };
    w.setTimeout = function (fn, ms) { timers.push({ id: ++timerId, at: clock + (ms || 0), fn: fn }); return timerId; };
    w.clearTimeout = function (n) { timers = timers.filter(x => x.id !== n); };
    function tick(ms) {
        const end = clock + ms;
        for (let i = 0; i < 5000; i++) {
            timers.sort((a, b) => a.at - b.at);
            if (!timers.length || timers[0].at > end) break;
            const x = timers.shift(); clock = x.at; x.fn();
        }
        clock = end;
    }
    w.RemoteTV = {};
    w.XMLHttpRequest = class {
        open(method, url) { this.method = method; this.url = url; }
        send() { requests.push(this); }
        abort() { this.aborted = true; }
        reply(status, body) { this.status = status; this.responseText = body; this.readyState = 4; if (this.onreadystatechange) this.onreadystatechange(); }
    };
    w.eval(read('system/readable/xtream-lazy-core.beta56-6-5-13.js'));
    w.eval(read('system/readable/xtream-auth-guard.beta56-6-5-13.js'));
    w.YTCore = {};
    w.RawPlayer = { close: function () {}, exit: function () {}, play: function () {} };
    w.XTVod29 = { active: function () { return false; }, progress: function () { return null; } };
    w.eval(read(uiPath));
    function reply(status, body) { const r = requests[requests.length - 1]; assert.ok(r, 'a request should be pending'); r.reply(status, body); tick(0); return r; }
    return { w: w, d: w.document, requests: requests, tick: tick, reply: reply, close: function () { dom.window.close(); } };
}
{
    const e = networkFixture(), d = e.d;
    const config = 'M3U="http://fixture.invalid/get.php?username=fixture-user&password=fixture-pass&type=m3u_plus"';
    const auth = JSON.stringify({ user_info: { auth: 1, status: 'Active', exp_date: 0 }, server_info: { timestamp_now: 10000 } });
    d.getElementById('rawLaunch').click();
    assert.match(d.getElementById('r14body').textContent, /Autenticando/);
    e.reply(503, 'temporary GitHub bridge failure');
    assert.ok(d.getElementById('retryXtream6521'), 'M3U UI offers a retry after transient config/network failure');
    d.getElementById('retryXtream6521').click();
    e.reply(200, config);
    e.reply(200, auth);
    assert.match(decodeURIComponent(e.requests[e.requests.length - 1].url), /get_live_categories/);
    e.reply(200, '[{"category_id":"1","category_name":"Fixture live"}]');
    assert.match(decodeURIComponent(e.requests[e.requests.length - 1].url), /category_id=1/);
    e.reply(200, '[{"stream_id":11,"name":"Fixture channel"}]');
    assert.ok(d.querySelector('.ch14'));
    assert.equal(d.querySelector('.ch14').textContent, 'Fixture channel');
    assert.ok(e.w.RemoteTV.xtreamEntry && e.w.RemoteTV.xtreamEntry.ready);
    e.close();
    pass('M3U entry recovers after a transient GitHub/API error and loads a live channel through active Xtream modules');
}
console.log('6.5.21 player checks:', passes, 'PASS');
