'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const acorn = require('acorn');
const read = p => fs.readFileSync(p, 'utf8');
const MODULE = 'system/readable/firmware-native-api-focus.beta56-6-5-25.js';
const source = read(MODULE);
let passes = 0;
function pass(name) { passes++; console.log('PASS ' + name); }

const manifest = JSON.parse(read('manifest.json'));
const archivedManifest = JSON.parse(read('manifest.beta56-6-5-25-alpha-1.json'));
assert.deepEqual(manifest, archivedManifest, 'manifesto ativo e arquivado devem coincidir');
assert.equal(manifest.version, '0.56-beta.6.5.25-alpha.1');
assert.equal(manifest.release, '2026.12.07-alpha.1');
assert.ok(['0.56-beta.6.5.24', manifest.version].indexOf(read('version').trim()) >= 0,
    'marcador deve estar no baseline durante staging ou igualar a versão após ativação');
for (const module of manifest.modules) {
    const bytes = fs.readFileSync(module.path);
    assert.equal(bytes.length, module.bytes, module.path + ' bytes');
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), module.sha256, module.path + ' SHA-256');
}
pass('manifesto Alpha 1 e arquivo arquivado conferem; hashes/bytes válidos e marcador .24 preservado');

acorn.parse(source, { ecmaVersion: 5, sourceType: 'script' });
assert.match(source, /player_api\.php/);
assert.doesNotMatch(source, /\.open\(['"]GET['"],\s*[^\n]*get\.php/i);
assert.doesNotMatch(source, /localStorage\.removeItem\(['"]xtream\.(?:favorites|progress|continue)/i);
pass('módulo único .25 parseia como ES5 e não mantém rota de get.php nem reset de dados');

function fixture() {
    const html = '<!doctype html><html><head><style>.h{display:none!important}</style></head><body>' +
        '<div id="menu" class="h"><button id="tv">TV</button><button id="rawLaunch">M3U bruto</button></div>' +
        '<div id="tvlist" class="h"><div id="cats"><button id="cat0">A</button><button id="cat1">B</button><button id="cat2">C</button></div>' +
        '<button id="tvback">Voltar</button><button id="rawIn">M3U</button></div>' +
        '<div id="player" class="h"><div id="channels"><button id="ch0">Canal A</button><button id="ch1">Canal B</button><button id="ch2">Canal C</button></div><div id="ctrl" class="hide"><button id="pb">Play</button><button id="pf">Próximo</button><button id="pr">Anterior</button></div></div>' +
        '<button id="v">Vídeo</button></body></html>';
    const dom = new JSDOM(html, { url: 'http://tv.test/', runScripts: 'outside-only' });
    const w = dom.window, d = w.document, requests = [], calls = { play: [], close: 0, rawExit: 0, ready: 0, nativeBack: 0 };
    let now = 10000, timerId = 0, timers = [];
    w.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [now])); } getTime() { return now; } static now() { return now; } };
    w.setTimeout = (fn, ms) => { timers.push({ id: ++timerId, at: now + (ms || 0), fn }); return timerId; };
    w.clearTimeout = id => { timers = timers.filter(x => x.id !== id); };
    function tick(ms = 0) {
        const end = now + ms;
        for (let guard = 0; guard < 10000; guard++) {
            timers.sort((a, b) => a.at - b.at);
            if (!timers.length || timers[0].at > end) break;
            const job = timers.shift(); now = job.at; job.fn();
        }
        now = end;
    }
    w.XMLHttpRequest = class {
        open(method, url) { this.method = method; this.url = url; }
        send() { requests.push(this); }
        abort() { this.aborted = true; }
        reply(status, body) { this.status = status; this.responseText = body; this.readyState = 4; if (this.onreadystatechange) this.onreadystatechange(); }
    };
    w.RemoteTV = { ready() { calls.ready++; } };
    w.YTCore = {};
    w.RawPlayer = {
        play(name, url, vod, fullscreen) { calls.play.push({ name, url, vod, fullscreen }); d.getElementById('player').className = fullscreen ? 'fs' : ''; },
        close() { calls.close++; d.getElementById('player').className = 'h'; },
        rawExit() { calls.rawExit++; d.getElementById('player').className = 'h'; d.getElementById('tvlist').className = ''; }
    };
    w.RawM3U = { open() {}, back() { return false; }, key() { return false; } };
    function nativeBack() {
        calls.nativeBack++;
        if (w.RawM3U.back()) return;
        const player = d.getElementById('player'), ctrl = d.getElementById('ctrl');
        if (player.className === 'fs') { player.className = ''; ctrl.className = ''; d.getElementById('pb').focus(); return; }
        if (player.className !== 'h') { w.RawPlayer.close(); return; }
        d.getElementById('menu').className = '';
    }
    function nativeDown(e) {
        const k = e.which || e.keyCode;
        if (w.RawM3U.key(e)) return;
        if ([4, 8, 27, 461, 462, 528].indexOf(k) >= 0) { nativeBack(); return; }
        if (d.getElementById('player').className === 'fs') {
            if (k === 38) { d.getElementById('ctrl').className = ''; d.getElementById('pb').focus(); }
            return;
        }
        if (d.getElementById('player').className !== 'h' && d.activeElement.parentNode === d.getElementById('channels')) {
            const list = Array.from(d.getElementById('channels').querySelectorAll('button'));
            const index = list.indexOf(d.activeElement);
            if (k === 38 && index > 0) list[index - 1].focus();
            else if (k === 40 && index + 1 < list.length) list[index + 1].focus();
            else if (k === 39) d.getElementById('pb').focus();
            return;
        }
        if ([37, 38, 39, 40].indexOf(k) >= 0) {
            const all = Array.from(d.querySelectorAll('button'));
            const ix = all.indexOf(d.activeElement);
            if (all[ix + 1]) all[ix + 1].focus();
        }
    }
    d.onkeydown = nativeDown;
    d.onkeypress = e => { if ([4, 8, 27, 461, 462, 528].indexOf(e.which || e.keyCode) >= 0) nativeBack(); };
    d.onkeyup = d.onkeypress;
    d.onirkeypress = d.onkeypress;
    w.eval(source);
    function reply(status, body) {
        const req = requests[requests.length - 1];
        assert.ok(req, 'requisição pendente esperada');
        req.reply(status, body); tick(0); return req;
    }
    function key(handler, code, repeat) {
        let prevented = false;
        handler.call(d, { which: code, keyCode: code, repeat: !!repeat, preventDefault() { prevented = true; }, returnValue: true });
        return prevented;
    }
    return { w, d, requests, calls, tick, reply, key, close: () => dom.window.close() };
}

{
    const e = fixture(), d = e.d;
    const config = 'M3U="http://fixture.invalid/get.php?username=fixture-user&password=fixture-pass&type=m3u_plus"';
    const auth = JSON.stringify({ user_info: { auth: 1, status: 'Active', exp_date: 0, allowed_output_formats: ['ts', 'm3u8'] }, server_info: { timestamp_now: 10000 } });
    d.getElementById('rawLaunch').click();
    assert.match(d.getElementById('r25-list').textContent, /credenciais e player_api\.php/);
    assert.match(decodeURIComponent(e.requests[0].url), /credenciais\.temp/);
    e.reply(200, config);
    assert.match(decodeURIComponent(e.requests[1].url), /player_api\.php/);
    assert.doesNotMatch(decodeURIComponent(e.requests[1].url), /get\.php/);
    e.reply(200, auth);
    assert.match(decodeURIComponent(e.requests[2].url), /get_live_categories/);
    e.reply(200, '[{"category_id":"7","category_name":"Canais"},{"category_id":"8","category_name":"Esportes"},{"category_id":"9","category_name":"Filmes ao vivo"}]');
    assert.equal(d.querySelectorAll('[data-r25-category]').length, 3);
    const cat0 = d.querySelector('[data-r25-category="0"]'), cat1 = d.querySelector('[data-r25-category="1"]'), cat2 = d.querySelector('[data-r25-category="2"]');
    assert.equal(d.activeElement, cat0, 'primeira categoria recebe foco');
    e.key(d.onkeydown, 40); assert.equal(d.activeElement, cat2, 'baixo mantém a coluna');
    e.key(d.onkeydown, 38); assert.equal(d.activeElement, cat0, 'cima volta à mesma coluna');
    e.key(d.onkeydown, 39); assert.equal(d.activeElement, cat1, 'direita move apenas para a coluna vizinha');
    e.key(d.onkeydown, 37); assert.equal(d.activeElement, cat0, 'esquerda retorna à coluna anterior');
    e.key(d.onkeydown, 13);
    assert.match(decodeURIComponent(e.requests[3].url), /get_live_streams/);
    assert.match(decodeURIComponent(e.requests[3].url), /category_id=7/);
    e.reply(200, '[{"stream_id":11,"name":"Canal 11"},{"stream_id":12,"name":"Canal 12"}]');
    const channels = d.querySelectorAll('[data-r25-item]');
    assert.equal(channels.length, 2);
    assert.equal(d.activeElement, channels[0]);
    e.key(d.onkeydown, 39); assert.equal(d.activeElement, channels[1]);
    e.key(d.onkeydown, 37); assert.equal(d.activeElement, channels[0]);
    e.key(d.onkeydown, 38); assert.equal(d.activeElement, d.querySelector('[data-r25-type="c"]'), 'cima no topo retorna à aba ativa');
    e.key(d.onkeydown, 40); assert.equal(d.activeElement, channels[0], 'baixo da aba entra na lista');

    e.w.localStorage.setItem('xtream.favorites.v14', 'favorites-keep');
    e.w.localStorage.setItem('xtream.progress.v14', 'progress-keep');
    e.w.localStorage.setItem('xtream.continue.v14', 'continue-keep');
    e.w.XT10.auth(function () {});
    e.reply(200, config.replace('fixture.invalid', 'other.invalid'));
    e.reply(200, auth);
    assert.equal(e.w.localStorage.getItem('xtream.favorites.v14'), 'favorites-keep');
    assert.equal(e.w.localStorage.getItem('xtream.progress.v14'), 'progress-keep');
    assert.equal(e.w.localStorage.getItem('xtream.continue.v14'), 'continue-keep');

    d.querySelector('[data-r25-type="m"]').click();
    assert.match(decodeURIComponent(e.requests[6].url), /get_vod_categories/);
    e.reply(200, '[{"category_id":"17","category_name":"Filmes"}]');
    d.querySelector('[data-r25-category="0"]').click();
    assert.match(decodeURIComponent(e.requests[7].url), /get_vod_streams/);
    assert.match(decodeURIComponent(e.requests[7].url), /category_id=17/);
    e.reply(200, '[{"stream_id":21,"name":"Filme fixture","container_extension":"mp4"}]');
    d.querySelector('[data-r25-item="0"]').click();
    assert.match(decodeURIComponent(e.requests[8].url), /get_vod_info/);
    assert.match(decodeURIComponent(e.requests[8].url), /vod_id=21/);
    e.reply(200, '{"info":{"plot":"Sinopse de teste"},"movie_data":{"container_extension":"mp4"}}');
    assert.match(d.getElementById('r25-list').textContent, /Filme fixture/);

    d.querySelector('[data-r25-type="s"]').click();
    assert.match(decodeURIComponent(e.requests[9].url), /get_series_categories/);
    e.reply(200, '[{"category_id":"27","category_name":"Séries"}]');
    d.querySelector('[data-r25-category="0"]').click();
    assert.match(decodeURIComponent(e.requests[10].url), /action=get_series/);
    assert.match(decodeURIComponent(e.requests[10].url), /category_id=27/);
    e.reply(200, '[{"series_id":31,"name":"Série fixture"}]');
    d.querySelector('[data-r25-item="0"]').click();
    assert.match(decodeURIComponent(e.requests[11].url), /get_series_info/);
    assert.match(decodeURIComponent(e.requests[11].url), /series_id=31/);
    e.reply(200, '{"info":{"plot":"Série de teste"},"episodes":{"1":[{"id":32,"title":"Episódio fixture","season":1,"episode_num":1,"container_extension":"mkv"}]}}');
    assert.equal(d.querySelectorAll('[data-r25-episode]').length, 1);

    d.getElementById('r25-back').click(); assert.equal(d.querySelectorAll('[data-r25-item]').length, 1, 'detalhe da série retorna à lista');
    d.getElementById('r25-back').click(); assert.equal(d.querySelectorAll('[data-r25-category]').length, 1, 'lista da série retorna às categorias');
    d.querySelector('[data-r25-type="c"]').click();
    assert.match(decodeURIComponent(e.requests[12].url), /get_live_categories/);
    e.reply(200, '[{"category_id":"7","category_name":"Canais"},{"category_id":"8","category_name":"Esportes"},{"category_id":"9","category_name":"Filmes ao vivo"}]');
    d.querySelector('[data-r25-category="0"]').click();
    assert.match(decodeURIComponent(e.requests[13].url), /get_live_streams/);
    assert.match(decodeURIComponent(e.requests[13].url), /category_id=7/);
    e.reply(200, '[{"stream_id":11,"name":"Canal 11"},{"stream_id":12,"name":"Canal 12"}]');
    const playableChannel = d.querySelector('[data-r25-item="0"]');

    playableChannel.click();
    assert.equal(e.calls.play.length, 1, 'RawPlayer.play é a única rota de reprodução');
    assert.match(e.calls.play[0].url, /^http:\/\/other\.invalid\/live\/fixture-user\/fixture-pass\/11\.ts$/);
    assert.equal(e.calls.play[0].vod, false);
    assert.ok(e.requests.every(r => !decodeURIComponent(r.url).includes('/get.php?')));
    assert.equal(e.w.localStorage.getItem('xtream.favorites.v14'), 'favorites-keep');
    assert.equal(e.w.localStorage.getItem('xtream.progress.v14'), 'progress-keep');
    assert.equal(e.w.localStorage.getItem('xtream.continue.v14'), 'continue-keep');
    pass('live/filmes/séries usam categorias e itens por category_id; detalhes e reprodução preservam o player local');

    const player = d.getElementById('player'), ctrl = d.getElementById('ctrl'), pb = d.getElementById('pb'), pf = d.getElementById('pf');
    player.className = 'fs'; ctrl.className = 'hide'; d.getElementById('v').focus();
    e.key(d.onkeydown, 38); assert.equal(d.activeElement, pb, 'seta para cima exibe e foca controles fullscreen');
    e.key(d.onkeydown, 39); assert.equal(d.activeElement, pf, 'direita percorre controles fullscreen');
    e.key(d.onkeydown, 37); assert.equal(d.activeElement, pb, 'esquerda percorre controles fullscreen');
    e.key(d.onkeydown, 40); assert.equal(ctrl.className, 'hide', 'baixo oculta controles fullscreen');
    d.getElementById('v').focus(); e.key(d.onkeydown, 38); assert.equal(d.activeElement, pb);

    e.key(d.onkeydown, 461);
    e.key(d.onkeypress, 461);
    e.key(d.onirkeypress, 461);
    assert.equal(player.className, '', 'um Menu sai do fullscreen uma única vez');
    assert.equal(e.calls.nativeBack, 1, 'keyDown é o único caminho que executa o back nativo');
    e.key(d.onkeyup, 461);
    e.key(d.onkeydown, 461); e.key(d.onkeyup, 461);
    assert.equal(e.calls.close, 1, 'segundo pressionamento fecha o player uma vez e retorna à lista');
    assert.notEqual(d.getElementById('rtvApiRaw25').className, 'h');
    e.key(d.onkeydown, 461); e.key(d.onkeypress, 461); e.key(d.onirkeypress, 461); e.key(d.onkeyup, 461);
    assert.equal(e.calls.rawExit, 0, 'Back de itens retorna às categorias antes de fechar');
    e.key(d.onkeydown, 461); e.key(d.onkeypress, 461); e.key(d.onirkeypress, 461); e.key(d.onkeyup, 461);
    assert.equal(e.calls.rawExit, 1, 'um Back na raiz fecha o overlay uma única vez');
    assert.equal(d.getElementById('rtvApiRaw25').className, 'h');
    e.close();
    pass('fullscreen navega pelos controles e Back/IR/teclado faz uma transição por pressionamento');
}

{
    const e = fixture(), d = e.d;
    d.getElementById('menu').className = 'h';
    d.getElementById('tvlist').className = '';
    const cats = d.querySelectorAll('#cats button');
    cats[0].focus(); e.key(d.onkeydown, 40);
    assert.equal(d.activeElement, cats[2], 'navegação nativa para baixo segue a mesma coluna, sem busca geométrica global');
    e.key(d.onkeydown, 38); assert.equal(d.activeElement, cats[0]);
    e.key(d.onkeydown, 39); assert.equal(d.activeElement, cats[1]);
    e.key(d.onkeydown, 37); assert.equal(d.activeElement, cats[0]);
    d.getElementById('tvlist').className = 'h';
    d.getElementById('player').className = '';
    const channels = d.querySelectorAll('#channels button');
    channels[0].focus(); e.key(d.onkeydown, 40); assert.equal(d.activeElement, channels[1]);
    e.key(d.onkeydown, 40); assert.equal(d.activeElement, channels[2]);
    e.key(d.onkeydown, 38); assert.equal(d.activeElement, channels[1]);
    e.key(d.onkeydown, 39); assert.equal(d.activeElement, d.getElementById('pb'), 'direita do canal entra nos controles');
    e.close(); pass('grade e lista de canais M3U comum mantêm direções previsíveis');
}

console.log('6.5.25 raw API/focus:', passes, 'cenários PASS');
