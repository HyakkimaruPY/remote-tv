/* API-only raw catalog core derived from the .21 core; local saved user data is not reset. */
/* RemoteTV beta 3. ES5 source; compatibility aliases are intentional. */
(function (windowRef) {
    'use strict';
    var remoteTV = windowRef.RemoteTV || (windowRef.RemoteTV = {}), credentialsUrl = 'https://raw.githubusercontent.com/HyakkimaruPY/Lista-M3U.m3u/main/credenciais.temp', bridgePrefix = 'http://127.0.0.1:8765/fetch?u=', logStorageKey = 'rawnetlog.v1';
    var catalogState = {
        c: null,
        cats: {
            c: null,
            m: null,
            s: null
        },
        items: [],
        rawItems: null,
        rawType: '',
        rawCat: null,
        cat: null,
        detail: null,
        pending: null,
        epoch: 0
    };
    function sameAccount(a, b) {
        return !!(a && b && String(a.d) === String(b.d) &&
            String(a.u) === String(b.u) && String(a.p) === String(b.p));
    }
    function formatClock() {
        var x = new Date(), h = x.getHours(), m = x.getMinutes(), s = x.getSeconds();
        return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    function mask(u) {
        u = String(u || '');
        u = u.replace(/([?&](?:username|user|password|pass|token|auth|key|secret|sig|signature)=)[^&#]*/ig, '$1***');
        u = u.replace(/\/\/(?:[^\/@:]+):(?:[^\/@]+)@/g, '//***:***@');
        u = u.replace(/\/(live|movie|series)\/[^\/?#]+\/[^\/?#]+\//ig, '/$1/***/***/');
        return u;
    }
    var logBuffer = null, logFlushTimer = 0, logDirty = 0;
    function logLoad() {
        var x = '';
        if (logBuffer)
            return;
        logBuffer = [];
        try {
            x = localStorage.getItem(logStorageKey) || '';
        } catch (e) {
        }
        if (x)
            logBuffer = x.split('\n').slice(-180);
    }
    function logFlush() {
        logFlushTimer = 0;
        if (!logDirty)
            return;
        logDirty = 0;
        logLoad();
        try {
            localStorage.setItem(logStorageKey, logBuffer.join('\n'));
        } catch (e) {
        }
    }
    function log(a, b) {
        logLoad();
        logBuffer.push('[' + formatClock() + '] ' + a + ' \xB7 ' + String(b || ''));
        if (logBuffer.length > 180)
            logBuffer = logBuffer.slice(-180);
        logDirty = 1;
        if (!logFlushTimer)
            logFlushTimer = setTimeout(logFlush, 280);
        try {
            if (windowRef.XT10 && windowRef.XT10.onlog)
                windowRef.XT10.onlog(logBuffer);
        } catch (e) {
        }
    }
    function decodeQueryValue(x) {
        try {
            return decodeURIComponent(String(x || '').replace(/\+/g, '%20'));
        } catch (e) {
            return String(x || '');
        }
    }
    function queryParameter(u, n) {
        var i, m;
        for (i = 0; i < n.length; i++) {
            m = new RegExp('[?&]' + n[i] + '=([^&#]*)', 'i').exec(u);
            if (m && m[1])
                return decodeQueryValue(m[1]);
        }
        return '';
    }
    function parseCredentials(u, t) {
        u = String(u || '').replace(/^\s+|\s+$/g, '');
        t = String(t || '');
        var m = /^(https?):\/\/([^\/?#]+)/i.exec(u), scheme = 'http', h, user, pass, path, ui, dm, um, pm, base = '';
        if (m) {
            scheme = m[1].toLowerCase();
            h = m[2];
            var scriptPath = /^(?:https?):\/\/[^\/?#]+(\/[^?#]*?)\/(?:get|player_api|xmltv)\.php(?:[?#]|$)/i.exec(u);
            var mediaPath = /^(?:https?):\/\/[^\/?#]+(\/[^?#]*?)\/(?:live|movie|series)\/[^\/?#]+\/[^\/?#]+(?:\/|$)/i.exec(u);
            base = scriptPath ? scriptPath[1] : (mediaPath ? mediaPath[1] : '');
            ui = /^([^:@]+):([^@]+)@(.+)$/.exec(h);
            if (ui) {
                user = decodeQueryValue(ui[1]);
                pass = decodeQueryValue(ui[2]);
                h = ui[3];
            }
            user = user || queryParameter(u, [
                'username',
                'user'
            ]);
            pass = pass || queryParameter(u, [
                'password',
                'pass'
            ]);
            if (!user || !pass) {
                path = /\/(?:live|movie|series)\/([^\/?#]+)\/([^\/?#]+)(?:\/|$)/i.exec(u);
                if (path) {
                    user = user || decodeQueryValue(path[1]);
                    pass = pass || decodeQueryValue(path[2]);
                }
            }
        }
        dm = /(?:^|[\r\n])\s*(?:DNS|HOST|SERVER)\s*=\s*["']?([^"'\r\n]+)["']?/i.exec(t);
        um = /(?:^|[\r\n])\s*(?:USERNAME|USER)\s*=\s*["']?([^"'\r\n]+)["']?/i.exec(t);
        pm = /(?:^|[\r\n])\s*(?:PASSWORD|PASS)\s*=\s*["']?([^"'\r\n]+)["']?/i.exec(t);
        if (!h && dm) {
            var dms = String(dm[1] || '').replace(/^\s+|\s+$/g, '');
            var dnsParts = /^(https?):\/\/([^\/?#]+)(\/[^?#]*)?/i.exec(dms);
            var bareParts = /^([^\/?#]+)(\/[^?#]*)?/.exec(dms);
            if (dnsParts) {
                scheme = dnsParts[1].toLowerCase();
                h = dnsParts[2];
                base = dnsParts[3] || '';
            } else if (bareParts) {
                h = bareParts[1];
                base = bareParts[2] || '';
            }
        }
        user = user || um && String(um[1] || '').replace(/^\s+|\s+$/g, '');
        pass = pass || pm && String(pm[1] || '').replace(/^\s+|\s+$/g, '');
        return h && user && pass ? {
            d: scheme + '://' + h + String(base || '').replace(/\/+$/, ''),
            u: user,
            p: pass
        } : null;
    }
    function cancel() {
        catalogState.epoch++;
        if (catalogState.pending)
            try {
                catalogState.pending.abort();
            } catch (e) {
            }
        catalogState.pending = null;
    }
    function bridge(u, cb, label, timeout, direct) {
        if (/\/get\.php(?:[?#]|$)/i.test(String(u || ''))) {
            log('GUARD', 'bloqueado download de get.php');
            cb('Download M3U proibido', '', {status:0,route:'blocked'});
            return;
        }
        var epoch = catalogState.epoch, retryEmpty = 0;
        label = label || 'NET';
        function go() {
            if (epoch !== catalogState.epoch) return;
            var target = retryEmpty ? u + (u.indexOf('?') >= 0 ? '&' : '?') +
                '_rt30=' + new Date().getTime() + '_' + retryEmpty : u,
                src = direct ? target : bridgePrefix + encodeURIComponent(target);
            var xhr, done = 0, timer = 0, started = new Date().getTime();
            try { xhr = new XMLHttpRequest(); }
            catch (e) {
                log(label, 'navegador não criou XMLHttpRequest');
                cb('XHR indisponível no navegador', '', {status:0,route:direct?'direct':'bridge'});
                return;
            }
            catalogState.pending = xhr;
            log(label, (direct ? 'API direta GET ' : 'API bridge GET ') + mask(target));
            function finish(error, value) {
                if (done) return;
                done = 1;
                clearTimeout(timer);
                if (catalogState.pending === xhr) catalogState.pending = null;
                if (epoch !== catalogState.epoch) return;
                var status = +(xhr.status || 0), body = String(value || ''),
                    empty = status === 200 && !body.replace(/^\s+|\s+$/g, '');
                log(label, (direct ? 'direto' : 'bridge') + ' · ' + (error || 'HTTP 200') +
                    ' · ' + body.length + ' bytes · ' + (new Date().getTime() - started) + ' ms');
                if (empty && !direct && retryEmpty++ < 2) {
                    log(label, 'resposta vazia · retry API bridge ' + retryEmpty + '/2');
                    setTimeout(go, retryEmpty === 1 ? 250 : 650);
                    return;
                }
                function deliver() {
                    if (epoch !== catalogState.epoch) return;
                    var pause = (remoteTV.inputUntil31 || 0) - new Date().getTime();
                    if (pause > 0) { setTimeout(deliver, pause); return; }
                    cb(empty ? 'HTTP 200 vazio' : error, body, {
                        status: status, route: direct ? 'direct' : 'bridge', empty: !!empty
                    });
                }
                setTimeout(deliver, 0);
            }
            try {
                xhr.onreadystatechange = function() {
                    if (xhr.readyState === 4) {
                        var success = xhr.status === 200 ||
                            (direct && !xhr.status && !!String(xhr.responseText || '').replace(/^\s+|\s+$/g, ''));
                        finish(success ? null : 'HTTP ' + (xhr.status || 0), xhr.responseText);
                    }
                };
                xhr.onerror = function() { finish('Falha de rede', ''); };
                xhr.open('GET', src, true);
                xhr.send(null);
                timer = setTimeout(function() {
                    try { xhr.abort(); } catch(e) {}
                    finish('Timeout', '');
                }, timeout || 12000);
            } catch(e) { finish('Falha de transporte', ''); }
        }
        go();
    }
    function api(a, x) {
        var c = catalogState.c;
        return c.d + '/player_api.php?username=' + encodeURIComponent(c.u) + '&password=' + encodeURIComponent(c.p) + (a ? '&action=' + encodeURIComponent(a) : '') + (x || '');
    }
    function kind(t) {
        return !String(t || '').replace(/\s/g, '') ? 'vazio' : /^\s*[\[{]/.test(t) ? 'JSON malformado ou truncado' : 'não-JSON';
    }
    function snip(t) {
        return mask(String(t || '')).replace(/[\r\n\t]/g, ' ').slice(0, 140);
    }
    function requestJson(a, x, cb, label, timeout) {
        var endpoint = api(a, x), epoch = catalogState.epoch, direct = false, done = false,
            httpRetry = 0, jsonRetry = 0;
        label = label || a || 'auth';
        function end(error, json, meta) {
            if (done || epoch !== catalogState.epoch) return;
            done = true; cb(error, json, meta);
        }
        function fallback(reason) {
            if (direct || done || epoch !== catalogState.epoch) return false;
            direct = true;
            log('API659', label + ' · bridge falhou (' + reason + '); retentando SOMENTE player_api.php diretamente');
            go(); return true;
        }
        function go() {
            if (epoch !== catalogState.epoch || done) return;
            var url = endpoint + (jsonRetry ? '&_rt10=' + new Date().getTime() : '');
            bridge(url, function(error, text, meta) {
                var status = meta && meta.status || 0,
                    body = String(text || '').replace(/^\uFEFF/, '').replace(/^\s+|\s+$/g, ''), json;
                if (error) {
                    if (status >= 400 && status < 500 && status !== 408) {
                        if (!direct && status === 403 && fallback('HTTP 403 pela ponte local; confirmar acesso direto')) return;
                        end('API Xtream HTTP ' + status +
                            (status === 401 || status === 403 ? ' · acesso recusado pelo servidor' : ''), null, meta);
                        return;
                    }
                    if (!direct && (status === 502 || status === 503 || status === 504 || /Timeout/i.test(error)) &&
                        httpRetry++ < 1) {
                        log('API6512', label + ' · retry bridge 1/1 após ' + error);
                        setTimeout(go, 650);
                        return;
                    }
                    if (!direct && (!status || status === 408 || status >= 500 || /Timeout|Falha|vazio/i.test(error)) &&
                        fallback(error)) return;
                    end((direct ? 'Bridge e conexão direta falharam · ' : '') + error, null, meta);
                    return;
                }
                try { json = JSON.parse(body); } catch(e) { json = undefined; }
                if (json === undefined) {
                    if (!direct && jsonRetry++ < 1) {
                        log('API6512', label + ' · JSON inválido na ponte · retry com cache-buster');
                        setTimeout(go, 250);
                        return;
                    }
                    if (!direct && fallback('resposta não-JSON do transporte')) return;
                    end('JSON inválido em ' + label + ' · ' + kind(body) + ' · ' + body.length + ' bytes', null, meta);
                    return;
                }
                if (json && !json.user_info && !Object.prototype.hasOwnProperty.call(json, 'length') &&
                    (json.error || json.message) && /remote|trace|upstream|fetch|proxy|gateway/i.test(String(json.error || json.message))) {
                    if (fallback('diagnóstico do proxy')) return;
                    end('API não retornou dados Xtream', null, meta); return;
                }
                end(null, json, meta);
            }, 'API ' + label, timeout || 12000, direct);
        }
        go();
    }
    function categoriesAction(t) {
        return t == 'c' ? 'get_live_categories' : t == 'm' ? 'get_vod_categories' : 'get_series_categories';
    }
    function itemsAction(t) {
        return t == 'c' ? 'get_live_streams' : t == 'm' ? 'get_vod_streams' : 'get_series';
    }
    function firstDefined(x) {
        return Object.prototype.toString.call(x) == '[object Array]' ? x[0] || '' : x || '';
    }
    function normalizeItem(t, o, c) {
        if (t == 'c')
            return {
                t: t,
                id: o.stream_id,
                n: o.name || 'Canal',
                p: o.stream_icon || '',
                src: o.direct_source || '',
                g: c.n,
                ext: o.container_extension || 'ts'
            };
        if (t == 'm')
            return {
                t: t,
                id: o.stream_id,
                n: o.name || 'Filme',
                p: o.stream_icon || '',
                bg: firstDefined(o.backdrop_path),
                g: c.n,
                ext: o.container_extension || '',
                src: o.direct_source || '',
                y: o.year || '',
                r: o.rating || '',
                ds: o.plot || '',
                tmdb: o.tmdb_id || o.tmdb || ''
            };
        return {
            t: t,
            id: o.series_id,
            n: o.name || 'Série',
            p: o.cover || o.stream_icon || '',
            bg: firstDefined(o.backdrop_path),
            g: c.n,
            y: o.releaseDate || o.year || '',
            r: o.rating || '',
            ds: o.plot || '',
            tmdb: o.tmdb_id || o.tmdb || ''
        };
    }
    function extractConfiguration(t) {
        t = String(t || '').replace(/^\uFEFF/, '').replace(/&amp;/gi, '&');
        var m = /(?:^|[\r\n])\s*M3U\s*=\s*(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^\r\n]+))/i.exec(t),
            u = (m && (m[1] || m[2] || m[3]) || '').replace(/^\s+|\s+$/g, '');
        if (!u && /^\s*https?:\/\//i.test(t)) u = t.replace(/^\s+|\s+$/g, '');
        return {url: u, credentials: parseCredentials(u, t)};
    }
    function auth(cb) {
        var previous = catalogState.authed && catalogState.c ?
            {d:catalogState.c.d,u:catalogState.c.u,p:catalogState.c.p} : null,
            previousFormats = catalogState.allowedFormats || [], previousOutput = catalogState.sourceOutput || '';
        cancel();
        catalogState.configChanged = false;
        catalogState.authed = false;
        catalogState.allowedFormats = [];
        bridge(credentialsUrl + '?_rtv_config=' + new Date().getTime(), function (e, t) {
            var m, u, c;
            if (e) {
                cb(e);
                return;
            }
            try {
                var config = extractConfiguration(t);
                c = config.credentials;
                if (!c) {
                    log('CONFIG', 'falha ao extrair DNS/usuário/senha · ' + String(t.length) + ' bytes; não será baixado get.php');
                    cb('Link M3U inválido: DNS, usuário ou senha ausente');
                    return;
                }
                var output = queryParameter(config.url, ['output']),
                    changed = !!previous && !sameAccount(previous, c);
                catalogState.configChanged = changed;
                log('CONFIG', 'GET GitHub atualizado · DNS ' + c.d +
                    ' · credenciais extraídas · ' + (changed ? 'origem alterada' : 'origem verificada'));
                if (previous && !changed) {
                    catalogState.c = previous;
                    catalogState.sourceOutput = output || previousOutput;
                    catalogState.allowedFormats = previousFormats;
                    catalogState.authed = true;
                    log('AUTH', 'origem idêntica · sessão reutilizada, dados preservados');
                    cb(null, {unchanged:true});
                    return;
                }
                catalogState.c = c;
                catalogState.sourceOutput = output;
                log('AUTH', 'configuração nova · consultando somente player_api.php em ' + c.d);
                requestJson('', '', function (er, j) {
                var ui = j && j.user_info || {}, sv = j && j.server_info || {}, now = +(sv.timestamp_now || 0), exp = +(ui.exp_date || 0), ok, p;
                if (!now && sv.time_now) {
                    p = Date.parse(String(sv.time_now).replace(/-/g, '/'));
                    if (!isNaN(p))
                        now = Math.floor(p / 1000);
                }
                if (!now)
                    now = Math.floor(new Date().getTime() / 1000);
                if (er) {
                    cb(er);
                    return;
                }
                ok = String(ui.auth) === '1' && String(ui.status || 'Active').toLowerCase() === 'active' && (!exp || exp > now);
                log('AUTH', 'auth ' + String(ui.auth || 0) + ' \xB7 status ' + String(ui.status || '\u2014') + ' \xB7 exp ' + String(exp || 0) + ' \xB7 servidor ' + String(now));
                if (ok) {
                    var accountChanged = !!(previous && !sameAccount(c, previous));
                    if (accountChanged || !previous) {
                        catalogState.cats = {c:null,m:null,s:null};
                        catalogState.items = [];
                        catalogState.rawItems = null;
                        catalogState.rawType = '';
                        catalogState.rawCat = null;
                        catalogState.cat = null;
                        catalogState.detail = null;
                        log('MEM', 'catálogo da sessão anterior invalidado após autenticação válida');
                    }
                }
                catalogState.authed = !!ok;
                if (ok) catalogState.configChanged = false;
                catalogState.allowedFormats = Object.prototype.toString.call(ui.allowed_output_formats) === '[object Array]' ? ui.allowed_output_formats : [];
                cb(ok ? null : 'Conta inativa ou expirada', {
                    user: ui,
                    server: sv
                });
                }, 'auth', 10000);
            } catch (error) {
                log('AUTH', 'falha de preparação ' + (error && error.name || 'Error') +
                    ' · ' + String(error && error.message || 'erro desconhecido').slice(0, 100).replace(/https?:\/\/\S+/g,'[URL]'));
                cb('Falha ao preparar autenticação Xtream');
            }
        }, 'CONFIG', 7000);
    }
    function cats(t, cb) {
        cancel();
        catalogState.items = [];
        catalogState.cat = null;
        catalogState.detail = null;
        if (catalogState.cats[t]) {
            cb(null, catalogState.cats[t]);
            return;
        }
        requestJson(categoriesAction(t), '', function (e, j) {
            var a = [], i, o;
            if (e) {
                cb(e);
                return;
            }
            if (Object.prototype.toString.call(j) !== '[object Array]') {
                cb('Categorias em formato inesperado');
                return;
            }
            for (i = 0; i < j.length; i++) {
                o = j[i] || {};
                a.push({
                    id: String(o.category_id == null ? '' : o.category_id),
                    n: o.category_name || o.name || 'Sem nome'
                });
            }
            catalogState.cats[t] = a;
            log('MEM', (t == 'c' ? 'Ao vivo' : t == 'm' ? 'Filmes' : 'Séries') + ' \xB7 ' + a.length + ' categorias leves em memória');
            cb(null, a);
        }, categoriesAction(t));
    }
    function ensureRange(st, n) {
        var i, end;
        if (!catalogState.rawItems || !catalogState.items)
            return catalogState.items || [];
        end = Math.min(catalogState.rawItems.length, (st || 0) + (n || 10));
        for (i = st || 0; i < end; i++)
            if (!catalogState.items[i])
                catalogState.items[i] = normalizeItem(catalogState.rawType, catalogState.rawItems[i] || {}, catalogState.rawCat);
        return catalogState.items;
    }
    function items(t, c, cb) {
        cancel();
        catalogState.items = [];
        catalogState.rawItems = null;
        catalogState.rawType = '';
        catalogState.rawCat = null;
        catalogState.cat = c;
        catalogState.detail = null;
        log('MEM', 'catálogo anterior liberado \xB7 carregando somente category_id=' + c.id);
        requestJson(itemsAction(t), '&category_id=' + encodeURIComponent(c.id), function (e, j) {
            var a = [], i;
            if (e) {
                cb(e);
                return;
            }
            if (Object.prototype.toString.call(j) !== '[object Array]') {
                cb('Catálogo em formato inesperado');
                return;
            }
            if (t == 'm' || t == 's') {
                a = new Array(j.length);
                catalogState.rawItems = j;
                catalogState.rawType = t;
                catalogState.rawCat = c;
                catalogState.items = a;
                ensureRange(0, 10);
                log('MEM', 'category_id=' + c.id + ' \xB7 lazy ' + j.length + ' itens \xB7 10 visíveis normalizados');
                cb(null, a);
                return;
            }
            for (i = 0; i < j.length; i++)
                a.push(normalizeItem(t, j[i] || {}, c));
            catalogState.items = a;
            log('MEM', 'category_id=' + c.id + ' \xB7 ' + a.length + ' itens atuais');
            cb(null, a);
        }, itemsAction(t) + ' category_id=' + c.id, 15000);
    }
    function vod(o, cb) {
        if (o && o._vodLoaded) {
            log('META21', 'vod cache hit id=' + o.id + ' \xB7 container=' + (o.ext || '\u2014'));
            cb(null, o);
            return;
        }
        cancel();
        requestJson('get_vod_info', '&vod_id=' + encodeURIComponent(o.id), function (e, j) {
            var i, m;
            if (!e && j) {
                i = j.info || {};
                m = j.movie_data || {};
                o.ds = i.plot || i.description || o.ds || '';
                o.p = i.movie_image || i.cover_big || o.p;
                o.bg = firstDefined(i.backdrop_path) || firstDefined(m.backdrop_path) || o.bg || '';
                o.y = i.releasedate || i.year || o.y;
                o.r = i.rating || o.r;
                o.ext = m.container_extension || i.container_extension || o.ext || '';
                o.src = m.direct_source || i.direct_source || o.src || '';
                o.tmdb = i.tmdb_id || m.tmdb_id || o.tmdb || '';
                o._vodLoaded = 1;
            }
            log('META21', 'vod id=' + o.id + ' \xB7 container=' + (o.ext || '\u2014') + ' \xB7 direct=' + (o.src ? 'sim' : 'não') + ' \xB7 backdrop=' + (o.bg ? 'sim' : 'não') + ' \xB7 tmdb=' + (o.tmdb ? 'sim' : 'não'));
            cb(e, o);
        }, 'get_vod_info vod_id=' + o.id, 12000);
    }
    function series(o, cb) {
        cancel();
        requestJson('get_series_info', '&series_id=' + encodeURIComponent(o.id), function (e, j) {
            var ep = j && j.episodes || {}, a = [], k, i, x, inf, si = j && j.info || {};
            if (e) {
                cb(e);
                return;
            }
            o.ds = si.plot || si.description || o.ds || '';
            o.p = si.cover || si.movie_image || o.p;
            o.bg = firstDefined(si.backdrop_path) || o.bg || '';
            o.y = si.releaseDate || si.release_date || si.year || o.y;
            o.r = si.rating || o.r;
            o.tmdb = si.tmdb_id || o.tmdb || '';
            if (Object.prototype.toString.call(ep) === '[object Array]')
                ep = { '1': ep };
            for (k in ep)
                if (ep.hasOwnProperty(k))
                    for (i = 0; i < (ep[k] || []).length; i++) {
                        x = ep[k][i] || {};
                        inf = x.info || {};
                        a.push({
                            t: 's',
                            id: x.id,
                            n: x.title || 'Episódio ' + (x.episode_num || i + 1),
                            p: inf.movie_image || o.p,
                            bg: firstDefined(inf.backdrop_path) || o.bg || '',
                            ext: x.container_extension || '',
                            src: x.direct_source || inf.direct_source || '',
                            sn: +(x.season || k || 1),
                            ep: +(x.episode_num || i + 1),
                            ds: inf.plot || ''
                        });
                    }
            o.eps = a;
            catalogState.detail = o;
            log('META21', 'series id=' + o.id + ' \xB7 backdrop=' + (o.bg ? 'sim' : 'não') + ' \xB7 tmdb=' + (o.tmdb ? 'sim' : 'não'));
            log('MEM', 'série atual \xB7 ' + a.length + ' episódios em memória');
            cb(null, o);
        }, 'get_series_info series_id=' + o.id, 15000);
    }
    function liveRoutes(o) {
        var c = catalogState.c, formats = catalogState.allowedFormats || [], i,
            allowHls = !formats.length, allowTs = !formats.length, base, hls, out = [], src;
        if (!c || !o || o.t !== 'c') return out;
        src = String(o.src || '');
        if (/^https?:\/\//i.test(src)) out.push(src);
        for (i = 0; i < formats.length; i++) {
            if (/^(m3u8|hls)$/i.test(String(formats[i]))) allowHls = true;
            if (/^(ts|mpegts)$/i.test(String(formats[i]))) allowTs = true;
        }
        base = c.d + '/live/' + encodeURIComponent(c.u) + '/' + encodeURIComponent(c.p) + '/' + encodeURIComponent(o.id) + '.';
        hls = base + 'm3u8';
        if (allowHls) out.push('http://127.0.0.1:8765/hls?u=' + encodeURIComponent(hls) + '&maxh=720');
        if (allowTs) out.push(base + 'ts');
        if (allowHls) out.push(hls);
        if (allowHls) out.push('http://127.0.0.1:8765/hls?u=' + encodeURIComponent(hls) + '&maxh=1080');
        return out;
    }
    function routes(o) {
        var c = catalogState.c, k, ext, out = [], src;
        if (!o || !c) return [];
        if (o.t === 'c') return liveRoutes(o);
        src = String(o.src || '');
        if (/^https?:\/\//i.test(src)) out.push(src);
        k = o.t === 'm' ? 'movie' : 'series';
        ext = String(o.ext || '').replace(/^\./, '');
        out.push(c.d + '/' + k + '/' + encodeURIComponent(c.u) + '/' + encodeURIComponent(c.p) + '/' + encodeURIComponent(o.id) + (ext ? '.' + ext : ''));
        return out;
    }
    function stream(o) {
        var a = routes(o);
        return a.length ? a[0] : '';
    }
    function releaseItems() {
        cancel();
        catalogState.items = [];
        catalogState.rawItems = null;
        catalogState.rawType = '';
        cancel();
        catalogState.items = [];
        catalogState.rawItems = null;
        catalogState.rawType = '';
        catalogState.rawCat = null;
        catalogState.cat = null;
        catalogState.detail = null;
        log('MEM', 'itens/URLs da categoria liberados');
    }
    function releaseEpisodes(o) {
        if (o && o.eps) {
            o.eps = [];
            delete o.eps;
            log('MEM', 'episódios liberados');
        }
    }
    windowRef.XT10 = {
        ensureRange: ensureRange,
        state: catalogState,
        auth: auth,
        cats: cats,
        items: items,
        vod: vod,
        series: series,
        liveRoutes: liveRoutes,
        routes: routes,
        stream: stream,
        releaseItems: releaseItems,
        releaseEpisodes: releaseEpisodes,
        cancel: cancel,
        log: log,
        mask: mask,
        cred: parseCredentials,
        onlog: null
    };
    remoteTV.catalogPolicy = 'lazy-one-category';
    remoteTV.xtreamCore = '0.56-beta.6.5.25-alpha.2-api';
    log('BOOT', 'Xtream API core .25-alpha.2 · catálogo por categoria, sem download M3U');
}(this));

/* Firmware-local UI adaptation. */
    /* Philco 6.5.25 Alpha 2: API + layout em painéis da UI 6.5.21; player nativo intacto. */
(function (w, d) {
    'use strict';
    var remoteTV = w.RemoteTV || (w.RemoteTV = {});
    var xtream = w.XT10;
    var state = {
        open: false,
        playing: false,
        type: 'c',
        view: 'categories',
        categories: [],
        items: [],
        episodes: [],
        categoryPage: 0,
        page: 0,
        selectedCategory: null,
        selectedItem: null,
        detail: null,
        requestToken: 0,
        playbackToken: 0
    };
    var root = null;
    var controlsHideTimer = 0;
    var backLatch = 0;
    var backCode = 0;
    var lastBackCode = 0;
    var lastBackTime = 0;
    var oldDown, oldPress, oldUp, oldIr;
    var installed = false;
    var PAGE_SIZE = 8;

    function hasClass(el, name) {
        return !!(el && (' ' + String(el.className || '') + ' ').indexOf(' ' + name + ' ') >= 0);
    }
    function visible(el) {
        var cs;
        if (!el || hasClass(el, 'h') || el.disabled) return false;
        try {
            cs = w.getComputedStyle ? w.getComputedStyle(el, null) : el.currentStyle;
            if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
        } catch (e) {}
        return true;
    }
    function clear(node) {
        while (node && node.firstChild) node.removeChild(node.firstChild);
    }
    function button(parent, text, attrs) {
        var b = d.createElement('button'), k;
        b.type = 'button';
        b.textContent = String(text == null ? '' : text);
        for (k in attrs) if (attrs.hasOwnProperty(k)) b.setAttribute(k, attrs[k]);
        parent.appendChild(b);
        return b;
    }
    function focus(el) {
        if (!el || !el.focus) return false;
        try { el.focus(); } catch (e) { return false; }
        try { if (el.scrollIntoView) el.scrollIntoView(false); } catch (e2) {}
        return true;
    }
    function focusFirst(selector) {
        var a = root ? root.querySelectorAll(selector) : [], i;
        for (i = 0; i < a.length; i++) if (visible(a[i])) return focus(a[i]);
        return false;
    }
    function typeName(t) {
        return t === 'm' ? 'Filmes' : t === 's' ? 'Séries' : 'Ao vivo';
    }
    function currentCollection() {
        return state.view === 'episodes' ? state.episodes :
            state.view === 'categories' ? state.categories : state.items;
    }
    function updateTitle(text) {
        var el = d.getElementById('r25-title');
        if (el) el.textContent = text || '';
    }
    function updateStatus(text) {
        var el = d.getElementById('r25-status');
        if (el) el.textContent = text || '';
    }
    function showMessage(text) {
        var list = d.getElementById('r25-list');
        if (!list) return;
        clear(list);
        var note = d.createElement('div');
        note.className = 'r25-note';
        note.textContent = String(text || '');
        list.appendChild(note);
    }
    function makeRoot() {
        var style;
        if (root) return;
        style = d.createElement('style');
        style.id = 'r25-style';
        style.textContent = '#rtvApiRaw25{position:fixed!important;left:0;top:0;width:1280px;height:720px;z-index:160;background:#000;color:#eee;font:20px Arial,sans-serif;box-sizing:border-box;padding:28px 56px;overflow:hidden}#rtvApiRaw25 *{box-sizing:border-box}#rtvApiRaw25.h{display:none!important}#rtvApiRaw25 .r25-head{height:96px}#rtvApiRaw25 .r25-row{height:52px;white-space:nowrap}#rtvApiRaw25 button{color:#eee;background:#101010;border:1px solid #34383b;border-radius:8px;text-align:left;font:17px Arial,sans-serif;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#rtvApiRaw25 button:focus{outline:0;background:#191919;border:2px solid #f0f0f0}#rtvApiRaw25 #r25-back{width:150px;height:46px;margin:0 14px 0 0;padding:9px 12px}#rtvApiRaw25 .r25-tab{width:174px;height:46px;margin:0 8px 0 0;padding:9px 12px}#rtvApiRaw25 .r25-tab.active{border-color:#8d969b}#rtvApiRaw25 .r25-panels{position:absolute;left:56px;top:132px;width:1168px;height:500px}#rtvApiRaw25 .r25-left{position:absolute;left:0;top:0;width:310px;height:492px;border-right:1px solid #34383b;padding-right:14px}#rtvApiRaw25 .r25-right{position:absolute;left:330px;top:0;width:838px;height:492px}#rtvApiRaw25 .r25-pane-title{height:42px;margin:0 0 8px;color:#f2f2f2;font:normal 23px/34px Arial,sans-serif;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#rtvApiRaw25 #r25-status{display:block;height:20px;color:#9ba3a9;font:13px Arial,sans-serif}#rtvApiRaw25 #r25-cats{position:absolute;left:0;top:54px;width:296px;height:382px;overflow:hidden}#rtvApiRaw25 #r25-list{position:absolute;left:0;top:54px;width:838px;height:382px;overflow:hidden}#rtvApiRaw25 .r25-cat-grid button{display:block;width:100%;height:43px;margin:0 0 7px;padding:9px 12px;font-size:16px}#rtvApiRaw25 .r25-cat-grid button.sel{border-color:#8d969b;background:#191919}#rtvApiRaw25 .r25-grid{font-size:0}#rtvApiRaw25 .r25-grid button{display:inline-block;vertical-align:top;width:398px;height:54px;margin:0 16px 10px 0;padding:12px 14px;font-size:17px}#rtvApiRaw25 .r25-note{padding:28px 8px;color:#c3c8cb;font-size:18px}#rtvApiRaw25 #r25-pager,#rtvApiRaw25 #r25-cat-pager{position:absolute;left:0;bottom:0;height:48px;text-align:right}#rtvApiRaw25 #r25-pager{width:838px}#rtvApiRaw25 #r25-cat-pager{width:296px}#rtvApiRaw25 #r25-pager button,#rtvApiRaw25 #r25-cat-pager button{height:42px;margin-left:6px;padding:7px 9px;text-align:center;font-size:14px}#rtvApiRaw25 #r25-pager button{width:190px}#rtvApiRaw25 #r25-cat-pager button{width:130px}#rtvApiRaw25 .r25-detail{padding:14px 4px;color:#ddd;font-size:18px}#rtvApiRaw25 .r25-detail h2{font-size:25px}#rtvApiRaw25 .r25-detail button{width:250px;height:52px;margin:16px 12px 0 0;padding:12px 18px}#rtvApiRaw25 .r25-hint{position:absolute;left:56px;bottom:20px;color:#8f979d;font-size:13px}';
        style.textContent += '#rtvApiRaw25 #r25-cats{overflow:hidden}#rtvApiRaw25 .r25-cat-grid button{height:42px;margin-bottom:4px;padding:8px 10px}#rtvApiRaw25 .r25-cat-grid button.sel{border-color:#d0d6d9;background:#24292c}#rtvApiRaw25 .r25-grid button.r25-card{height:70px;margin-bottom:8px;padding:9px 11px}#rtvApiRaw25 .r25-card-img{float:left;width:48px;height:48px;margin-right:12px;background:#090909}#rtvApiRaw25 .r25-card-copy{display:block;overflow:hidden}#rtvApiRaw25 .r25-card-title{display:block;overflow:hidden;height:28px;line-height:26px;white-space:nowrap;text-overflow:ellipsis}#rtvApiRaw25 .r25-card-meta{display:block;overflow:hidden;height:20px;color:#9ba3a9;font:13px/18px Arial,sans-serif;white-space:nowrap;text-overflow:ellipsis}#rtvApiRaw25 .r25-detail{min-height:280px;overflow:hidden}#rtvApiRaw25 .r25-detail-poster{float:left;width:185px;height:270px;margin:0 22px 12px 0;background:#090909}#rtvApiRaw25 .r25-detail-copy{overflow:hidden}';
        style.textContent += '#rtvApiRaw25 .r25-detail-backdrop{display:block;width:100%;max-width:560px;height:145px;margin:8px 0;background:#090909}';
        d.head.appendChild(style);
        root = d.createElement('section');
        root.id = 'rtvApiRaw25';
        root.className = 'h';
        root.innerHTML = '<div class="r25-head"><div class="r25-row"><button id="r25-back" data-r25-action="back">Voltar</button><button class="r25-tab" data-r25-type="c">Ao vivo</button><button class="r25-tab" data-r25-type="m">Filmes</button><button class="r25-tab" data-r25-type="s">Séries</button></div></div><div class="r25-panels"><div class="r25-left"><h2 class="r25-pane-title">Categorias</h2><div id="r25-cats"></div><div id="r25-cat-pager"></div></div><div class="r25-right"><h2 class="r25-pane-title" id="r25-title">M3U bruto · API</h2><div id="r25-status"></div><div id="r25-list"></div><div id="r25-pager"></div></div></div><div class="r25-hint">↑ / ↓ navega · ← / → muda de painel · OK abre · Voltar retorna</div>';
        d.body.appendChild(root);
        root.onclick = onClick;
    }
    function activeTabs() {
        var a = [], q = root.querySelectorAll('[data-r25-type]'), i;
        a.push(d.getElementById('r25-back'));
        for (i = 0; i < q.length; i++) a.push(q[i]);
        return a;
    }
    function markActiveTab() {
        var a = root.querySelectorAll('[data-r25-type]'), i;
        for (i = 0; i < a.length; i++) a[i].className = 'r25-tab' + (a[i].getAttribute('data-r25-type') === state.type ? ' active' : '');
    }
    function categoryLabel(value) {
        var text = String(value == null ? '' : value);
        text = text.replace(/\\u([0-9a-f]{4})/ig, function (all, hex) { return String.fromCharCode(parseInt(hex, 16)); });
        text = text.replace(/&amp;/ig, '&').replace(/&quot;/ig, '"').replace(/&#39;|&apos;/ig, "'").replace(/&lt;/ig, '<').replace(/&gt;/ig, '>').replace(/&nbsp;/ig, ' ');
        text = text.replace(/[\x00-\x1f\x7f-\x9f\u200b\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ');
        return text.replace(/[ \t\r\n\u00a0]+/g, ' ').replace(/^ +| +$/g, '');
    }
    function imageUrl(url, role) {
        url = String(url || '');
        var size = role === 'backdrop' ? 'w780' : 'w185';
        if (url.indexOf('https://image.tmdb.org/t/p/') === 0 && !/\.svg(?:[?#]|$)/i.test(url))
            url = url.replace(/(\/t\/p\/)(?:original|w[0-9]+|h[0-9]+)(\/)/i, '$1' + size + '$2');
        return /^https:/i.test(url) ? 'http://127.0.0.1:8765/fetch?u=' + encodeURIComponent(url) : url;
    }
    function renderPager(total, current) {
        var p = d.getElementById('r25-pager'), pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
        clear(p);
        if (pages <= 1) return;
        if (current > 0) button(p, '← Página anterior', {'data-r25-page': '-1'});
        var label = d.createElement('span');
        label.textContent = 'Página ' + (current + 1) + ' / ' + pages;
        label.style.color = '#9ba3a9';
        label.style.fontSize = '14px';
        p.appendChild(label);
        if (current + 1 < pages) button(p, 'Próxima página →', {'data-r25-page': '1'});
    }
    function renderCategoryPager(total) {
        var p = d.getElementById('r25-cat-pager'), pages = Math.max(1, Math.ceil(total / PAGE_SIZE)), label;
        clear(p);
        if (pages <= 1) return;
        if (state.categoryPage > 0) button(p, '←', {'data-r25-cat-page': '-1', title: 'Categorias anteriores'});
        label = d.createElement('span');
        label.textContent = (state.categoryPage + 1) + '/' + pages;
        label.style.color = '#9ba3a9';
        label.style.fontSize = '13px';
        p.appendChild(label);
        if (state.categoryPage + 1 < pages) button(p, '→', {'data-r25-cat-page': '1', title: 'Mais categorias'});
    }
    function renderCategoryColumn() {
        var panel = d.getElementById('r25-cats'), grid = d.createElement('div'), start = state.categoryPage * PAGE_SIZE,
            end = Math.min(state.categories.length, start + PAGE_SIZE), i, item, b, selected;
        clear(panel);
        grid.className = 'r25-cat-grid';
        for (i = start; i < end; i++) {
            item = state.categories[i] || {};
            selected = state.selectedCategory && String(state.selectedCategory.id) === String(item.id);
            b = button(grid, categoryLabel(item.n || 'Categoria'), {
                'data-r25-category': String(i),
                'class': selected ? 'sel' : ''
            });
            b.title = categoryLabel(item.n || 'Categoria');
        }
        panel.appendChild(grid);
        renderCategoryPager(state.categories.length);
    }
    function renderGrid(items, mode) {
        var list = d.getElementById('r25-list'), grid = d.createElement('div'), start = state.page * PAGE_SIZE,
            end = Math.min(items.length, start + PAGE_SIZE), i, item, attr, title, meta, card, img, copy, span;
        clear(list);
        grid.className = 'r25-grid';
        for (i = start; i < end; i++) {
            item = items[i] || {};
            title = categoryLabel(item.n || item.name || (mode === 'episode' ? 'Episódio' : 'Item'));
            attr = {};
            if (mode === 'episode') attr['data-r25-episode'] = String(i);
            else attr['data-r25-item'] = String(i);
            card = button(grid, '', attr);
            card.className = 'r25-card';
            if (item.p) {
                img = d.createElement('img');
                img.className = 'r25-card-img';
                img.alt = '';
                img.src = imageUrl(item.p);
                img.onerror = function () { this.style.display = 'none'; };
                card.appendChild(img);
            }
            copy = d.createElement('span');
            copy.className = 'r25-card-copy';
            span = d.createElement('span');
            span.className = 'r25-card-title';
            span.textContent = title;
            copy.appendChild(span);
            meta = mode === 'episode' ? ('Temporada ' + (item.sn || '—') + ' · Episódio ' + (item.ep || '—')) : (item.y ? String(item.y) : (item.g || ''));
            if (item.r) meta += (meta ? ' · ' : '') + '★ ' + String(item.r);
            if (item.ds && !meta) meta = String(item.ds).replace(/[ \t\r\n]+/g, ' ').slice(0, 72);
            if (meta) {
                span = d.createElement('span');
                span.className = 'r25-card-meta';
                span.textContent = meta;
                copy.appendChild(span);
            }
            card.appendChild(copy);
        }
        list.appendChild(grid);
        renderPager(items.length, state.page);
    }
    function renderCategories() {
        state.view = 'categories';
        markActiveTab();
        updateTitle(typeName(state.type) + ' · categorias');
        updateStatus(state.categories.length ? 'Selecione uma categoria para carregar seu conteúdo' : 'Nenhuma categoria disponível');
        renderCategoryColumn();
        showMessage(state.categories.length ? 'As categorias permanecem à esquerda. Selecione uma para consultar os itens por category_id.' : 'Nenhuma categoria disponível.');
        focusFirst('[data-r25-category]');
    }
    function renderItems() {
        state.view = 'items';
        markActiveTab();
        renderCategoryColumn();
        updateTitle((state.selectedCategory ? categoryLabel(state.selectedCategory.n) + ' · ' : '') + typeName(state.type));
        updateStatus(state.items.length ? state.items.length + ' itens · capas/metadados quando fornecidos pela API' : 'Nenhum item nesta categoria');
        renderGrid(state.items, 'item');
        focusFirst('[data-r25-item]');
    }
    function renderEpisodes() {
        state.view = 'episodes';
        markActiveTab();
        renderCategoryColumn();
        updateTitle((state.selectedItem && categoryLabel(state.selectedItem.n) || 'Série') + ' · episódios');
        updateStatus(state.episodes.length ? state.episodes.length + ' episódios' : 'Nenhum episódio disponível');
        renderGrid(state.episodes, 'episode');
        focusFirst('[data-r25-episode]');
    }
    function renderDetail() {
        var list = d.getElementById('r25-list'), box, h, play, poster, copy, meta, synopsis;
        clear(list);
        clear(d.getElementById('r25-pager'));
        renderCategoryColumn();
        updateTitle(typeName(state.type) + ' · detalhes');
        updateStatus('Detalhes obtidos sob demanda via player_api.php');
        box = d.createElement('div');
        box.className = 'r25-detail';
        if (state.detail && state.detail.p) {
            poster = d.createElement('img');
            poster.className = 'r25-detail-poster';
            poster.alt = '';
            poster.src = imageUrl(state.detail.p);
            poster.onerror = function () { this.style.display = 'none'; };
            box.appendChild(poster);
        }
        copy = d.createElement('div');
        copy.className = 'r25-detail-copy';
        h = d.createElement('h2');
        h.textContent = categoryLabel(state.detail && state.detail.n || 'Filme');
        copy.appendChild(h);
        meta = [];
        if (state.detail && state.detail.y) meta.push(String(state.detail.y));
        if (state.detail && state.detail.r) meta.push('★ ' + String(state.detail.r));
        if (state.detail && state.detail.tmdb) meta.push('TMDB ' + String(state.detail.tmdb));
        if (meta.length) {
            var metaNode = d.createElement('div');
            metaNode.className = 'r25-card-meta';
            metaNode.textContent = meta.join(' · ');
            copy.appendChild(metaNode);
        }
        if (state.detail && state.detail.bg && String(state.detail.bg) !== String(state.detail.p || '')) {
            var backdrop = d.createElement('img');
            backdrop.className = 'r25-detail-backdrop';
            backdrop.alt = '';
            backdrop.src = imageUrl(state.detail.bg, 'backdrop');
            backdrop.onerror = function () { this.style.display = 'none'; };
            copy.appendChild(backdrop);
        }
        if (state.detail && state.detail.ds) {
            synopsis = d.createElement('p');
            synopsis.textContent = String(state.detail.ds).slice(0, 500);
            copy.appendChild(synopsis);
        }
        button(copy, '▶ Assistir', {'data-r25-action': 'play-detail'});
        button(copy, '← Voltar à lista', {'data-r25-action': 'detail-back'});
        box.appendChild(copy);
        list.appendChild(box);
        play = box.querySelector('[data-r25-action="play-detail"]');
        focus(play);
    }
    function loadCategories(t, keepFocus) {
        var token = ++state.requestToken;
        state.type = t;
        state.page = 0;
        state.categoryPage = 0;
        state.categories = [];
        state.items = [];
        state.episodes = [];
        state.selectedCategory = null;
        state.selectedItem = null;
        state.detail = null;
        state.view = 'categories';
        markActiveTab();
        updateTitle(typeName(t) + ' · categorias');
        updateStatus('Carregando categorias…');
        showMessage('Consultando player_api.php · ' + typeName(t));
        xtream.cats(t, function (error, items) {
            if (!state.open || token !== state.requestToken) return;
            if (error) {
                updateStatus('');
                showMessage('Falha ao consultar categorias · ' + error);
                return;
            }
            state.categories = items || [];
            renderCategories();
            if (keepFocus) focusFirst('[data-r25-category]');
        });
    }
    function loadItems(category) {
        var token = ++state.requestToken;
        state.selectedCategory = category;
        state.items = [];
        state.episodes = [];
        state.page = 0;
        state.view = 'items';
        updateTitle(category.n + ' · ' + typeName(state.type));
        updateStatus('Carregando somente a categoria selecionada…');
        showMessage('Consultando player_api.php · category_id=' + category.id);
        xtream.items(state.type, category, function (error, items) {
            if (!state.open || token !== state.requestToken) return;
            if (error) {
                updateStatus('');
                showMessage('Falha ao consultar itens · ' + error);
                return;
            }
            state.items = items || [];
            renderItems();
        });
    }
    function loadSeries(item) {
        var token = ++state.requestToken;
        state.selectedItem = item;
        state.episodes = [];
        state.view = 'episodes';
        updateTitle(item.n + ' · episódios');
        updateStatus('Carregando episódios…');
        showMessage('Consultando player_api.php · series_id=' + item.id);
        xtream.series(item, function (error, result) {
            if (!state.open || token !== state.requestToken) return;
            if (error) {
                updateStatus('');
                showMessage('Falha ao consultar episódios · ' + error);
                return;
            }
            state.episodes = result && result.eps || [];
            renderEpisodes();
        });
    }
    function loadVodDetail(item) {
        var token = ++state.requestToken;
        state.selectedItem = item;
        state.view = 'detail';
        updateTitle(item.n + ' · detalhes');
        updateStatus('Carregando detalhes…');
        showMessage('Consultando player_api.php · vod_id=' + item.id);
        xtream.vod(item, function (error, result) {
            if (!state.open || token !== state.requestToken) return;
            if (error) {
                updateStatus('');
                showMessage('Falha ao consultar detalhes · ' + error);
                return;
            }
            state.detail = result || item;
            renderDetail();
        });
    }
    function playItem(item) {
        var routes, token, routeIndex = 0;
        if (!item || !w.RawPlayer || typeof w.RawPlayer.play !== 'function') {
            updateStatus('Player local da firmware indisponível');
            return;
        }
        try { routes = xtream.routes(item) || []; } catch (e) { routes = []; }
        if (!routes.length || /\/get\.php(?:[?#]|$)/i.test(routes[0])) {
            updateStatus('Nenhuma rota de reprodução Xtream válida');
            return;
        }
        routes = routes.slice(0);
        token = ++state.playbackToken;
        function failedAll() {
            if (token !== state.playbackToken) return;
            state.playing = false;
            state.open = true;
            root.className = '';
            renderCurrent();
            updateStatus('As rotas de reprodução informadas falharam. Verifique conta, rede ou compatibilidade do stream.');
        }
        function attemptRoute() {
            var url = routes[routeIndex], failed = false;
            if (token !== state.playbackToken || routeIndex >= routes.length) return;
            if (!url || /\/get\.php(?:[?#]|$)/i.test(url)) {
                routeIndex++;
                attemptRoute();
                return;
            }
            state.playing = true;
            state.open = false;
            root.className = 'h';
            function onFailure() {
                if (failed || token !== state.playbackToken) return;
                failed = true;
                routeIndex++;
                if (routeIndex >= routes.length) {
                    failedAll();
                    return;
                }
                try { if (w.RawPlayer && typeof w.RawPlayer.close === 'function') w.RawPlayer.close(); } catch (e) {}
                setTimeout(attemptRoute, 0);
            }
            try {
                /* A reprodução continua exclusivamente no player nativo; o callback só solicita outra URL. */
                w.RawPlayer.play(item.n || 'M3U', url, item.t !== 'c', false, onFailure, false);
            } catch (e2) {
                onFailure();
            }
        }
        attemptRoute();
    }
    function selectItem(index, episode) {
        var a = episode ? state.episodes : state.items, item = a[index];
        if (!item) return;
        if (episode) {
            playItem(item);
        } else if (state.type === 'c') {
            playItem(item);
        } else if (state.type === 'm') {
            loadVodDetail(item);
        } else {
            loadSeries(item);
        }
    }
    function selectCategory(index) {
        var item = state.categories[index];
        if (item) loadItems(item);
    }
    function setType(t) {
        if (t !== 'c' && t !== 'm' && t !== 's') return;
        if (t === state.type && state.view === 'categories') return;
        loadCategories(t, true);
    }
    function renderCurrent() {
        if (state.view === 'items') renderItems();
        else if (state.view === 'episodes') renderEpisodes();
        else if (state.view === 'detail') renderDetail();
        else renderCategories();
    }
    function closeOverlay() {
        state.requestToken++;
        state.playbackToken++;
        state.open = false;
        state.playing = false;
        if (xtream && xtream.cancel) xtream.cancel();
        if (root) root.className = 'h';
        if (w.RawPlayer && typeof w.RawPlayer.rawExit === 'function') {
            try { w.RawPlayer.rawExit(); } catch (e) {}
        } else {
            var list = d.getElementById('tvlist');
            if (list) list.className = '';
            focus(d.getElementById('tvback'));
        }
    }
    function back() {
        var player = d.getElementById('player');
        if (state.playing && player && player.className === 'fs') return false;
        if (state.playing && player && player.className !== 'h') {
            state.playbackToken++;
            try { w.RawPlayer.close(); } catch (e) {}
            state.playing = false;
            state.open = true;
            root.className = '';
            renderCurrent();
            focusFirst(state.view === 'categories' ? '[data-r25-category]' : state.view === 'episodes' ? '[data-r25-episode]' : state.view === 'items' ? '[data-r25-item]' : '[data-r25-action="play-detail"]');
            return true;
        }
        if (!state.open) return false;
        if (state.view === 'detail') {
            state.view = 'items';
            renderItems();
            return true;
        }
        if (state.view === 'episodes') {
            state.view = 'items';
            renderItems();
            return true;
        }
        if (state.view === 'items') {
            state.view = 'categories';
            renderCategories();
            return true;
        }
        closeOverlay();
        return true;
    }
    function onClick(e) {
        var el = e.target, action, type, index, delta;
        while (el && el !== root && el.tagName !== 'BUTTON') el = el.parentNode;
        if (!el || el === root) return;
        action = el.getAttribute('data-r25-action');
        type = el.getAttribute('data-r25-type');
        if (action === 'back' || action === 'detail-back') { back(); return; }
        if (action === 'play-detail') { playItem(state.detail || state.selectedItem); return; }
        if (type) { setType(type); return; }
        index = el.getAttribute('data-r25-category');
        if (index !== null) { selectCategory(+index); return; }
        index = el.getAttribute('data-r25-item');
        if (index !== null) { selectItem(+index, false); return; }
        index = el.getAttribute('data-r25-episode');
        if (index !== null) { selectItem(+index, true); return; }
        delta = el.getAttribute('data-r25-cat-page');
        if (delta !== null) {
            var categoryPages = Math.ceil(state.categories.length / PAGE_SIZE), categoryNext = state.categoryPage + (+delta);
            if (categoryNext >= 0 && categoryNext < categoryPages) {
                state.categoryPage = categoryNext;
                renderCategoryColumn();
                focusFirst('[data-r25-category]');
            }
            return;
        }
        delta = el.getAttribute('data-r25-page');
        if (delta !== null) {
            var a = currentCollection(), nextPage = state.page + (+delta);
            if (nextPage >= 0 && nextPage < Math.ceil(a.length / PAGE_SIZE)) {
                state.page = nextPage;
                renderCurrent();
                focusFirst(state.view === 'episodes' ? '[data-r25-episode]' : '[data-r25-item]');
            }
        }
    }
    function pageButtons() {
        var a = root.querySelectorAll('#r25-pager button'), out = [], i;
        for (i = 0; i < a.length; i++) if (visible(a[i])) out.push(a[i]);
        return out;
    }
    function categoryButtons() {
        var a = root.querySelectorAll('#r25-cats [data-r25-category]'), out = [], i;
        for (i = 0; i < a.length; i++) if (visible(a[i])) out.push(a[i]);
        return out;
    }
    function categoryPagerButtons() {
        var a = root.querySelectorAll('#r25-cat-pager button'), out = [], i;
        for (i = 0; i < a.length; i++) if (visible(a[i])) out.push(a[i]);
        return out;
    }
    function listButtons() {
        var a = root.querySelectorAll('#r25-list button'), out = [], i;
        for (i = 0; i < a.length; i++) if (visible(a[i])) out.push(a[i]);
        return out;
    }
    function gridTarget(k, list, source, pager) {
        var i = list.indexOf(source), row, col, target = null, count = list.length;
        if (i < 0) return null;
        row = Math.floor(i / 2); col = i % 2;
        if (k === 37 && col === 1) target = list[i - 1];
        else if (k === 39 && col === 0 && i + 1 < count) target = list[i + 1];
        else if (k === 38) {
            if (row > 0) target = list[i - 2];
            else target = root.querySelector('[data-r25-type="' + state.type + '"]');
        } else if (k === 40) {
            if (i + 2 < count) target = list[i + 2];
            else if (pager.length) target = pager[0];
        }
        return target;
    }
    function moveRawFocus(k, source) {
        var backButton = d.getElementById('r25-back'), tabs = activeTabs(), cats = categoryButtons(),
            catPager = categoryPagerButtons(), list = listButtons(), pager = pageButtons(), target = null, i, row, col;
        if (tabs.indexOf(source) >= 0) {
            i = tabs.indexOf(source);
            if (k === 37 && i > 0) target = tabs[i - 1];
            else if (k === 39 && i + 1 < tabs.length) target = tabs[i + 1];
            else if (k === 40) target = cats.length ? cats[0] : (list.length ? list[0] : pager[0]);
        } else if (cats.indexOf(source) >= 0) {
            i = cats.indexOf(source); row = i;
            if (k === 38 && row > 0) target = cats[i - 1];
            else if (k === 38 && row === 0) target = root.querySelector('[data-r25-type="' + state.type + '"]');
            else if (k === 40 && i + 1 < cats.length) target = cats[i + 1];
            else if (k === 40 && catPager.length) target = catPager[0];
            else if (k === 39 && state.selectedCategory && list.length) target = list[0];
        } else if (catPager.indexOf(source) >= 0) {
            i = catPager.indexOf(source);
            if (k === 37 && i > 0) target = catPager[i - 1];
            else if (k === 38 && cats.length) target = cats[cats.length - 1];
        } else if (source && source.parentNode && source.parentNode.id === 'r25-pager') {
            i = pager.indexOf(source);
            if (k === 37 && i > 0) target = pager[i - 1];
            else if (k === 39 && i + 1 < pager.length) target = pager[i + 1];
            else if (k === 38 && list.length) target = list[list.length - 1];
        } else if (list.indexOf(source) >= 0) {
            if (state.view === 'detail') {
                i = list.indexOf(source);
                if ((k === 37 && i > 0) || (k === 39 && i + 1 < list.length)) target = list[i + (k === 37 ? -1 : 1)];
                else if (k === 37 && cats.length) target = cats[Math.max(0, cats.indexOf(root.querySelector('#r25-cats .sel')))];
                else if (k === 38) target = root.querySelector('[data-r25-type="' + state.type + '"]') || tabs[1];
            } else {
                target = gridTarget(k, list, source, pager);
                if (k === 37 && list.indexOf(source) % 2 === 0 && cats.length) {
                    var selected = root.querySelector('#r25-cats .sel');
                    if (selected) target = selected;
                }
            }
        }
        if (target && visible(target)) focus(target);
        else if (source && visible(source)) focus(source);
        else if (backButton && visible(backButton)) focus(backButton);
    }
    function keyCode(e) {
        return (e && (e.which || e.keyCode)) || (w.event && (w.event.which || w.event.keyCode)) || 0;
    }
    function isBackKey(k) {
        return ',4,8,27,158,166,461,462,464,528,1061,10009,'.indexOf(',' + k + ',') >= 0;
    }
    function prevent(e) {
        if (e && e.preventDefault) e.preventDefault();
        else if (e) e.returnValue = false;
    }
    function callHandler(fn, e) {
        if (typeof fn === 'function') return fn.call(d, e);
    }
    function armBackReset() {
        clearTimeout(backLatch);
        backLatch = setTimeout(function () { backLatch = 0; backCode = 0; }, 900);
    }
    function dispatchBack(e, source, fn) {
        var k = keyCode(e), now = new Date().getTime();
        if (!isBackKey(k)) return false;
        prevent(e);
        if (source === 'keyup') {
            if (backLatch && (!backCode || backCode === k)) {
                clearTimeout(backLatch);
                backLatch = 0;
                backCode = 0;
                return true;
            }
            if (lastBackCode === k && now - lastBackTime < 650) return true;
        } else {
            if (backLatch && (!backCode || backCode === k)) return true;
            if (source !== 'keydown' && lastBackCode === k && now - lastBackTime < 650) return true;
            if (source === 'keydown' && e && e.repeat) return true;
        }
        backCode = k;
        lastBackCode = k;
        lastBackTime = now;
        armBackReset();
        callHandler(fn, e);
        return true;
    }
    function playerFullscreen() {
        var p = d.getElementById('player');
        return !!(p && p.className === 'fs');
    }
    function isControlButton(el) {
        var ctrl = d.getElementById('ctrl');
        return !!(ctrl && el && (el.parentNode === ctrl || ctrl.contains && ctrl.contains(el)));
    }
    function fullscreenMove(k, source) {
        var ctrl = d.getElementById('ctrl'), buttons = ctrl ? ctrl.querySelectorAll('button') : [], list = [], i, index = -1, target = null;
        if (!ctrl) return;
        for (i = 0; i < buttons.length; i++) if (visible(buttons[i])) list.push(buttons[i]);
        if (k === 40) {
            ctrl.className = 'hide';
            if (source && source.blur) source.blur();
            return;
        }
        if (!list.length) return;
        for (i = 0; i < list.length; i++) if (list[i] === source) index = i;
        if (index < 0) {
            target = k === 39 ? (list[1] || list[0]) : list[0];
        } else if (k === 37 && index > 0) target = list[index - 1];
        else if (k === 39 && index + 1 < list.length) target = list[index + 1];
        else target = list[index];
        ctrl.className = '';
        if (target) focus(target);
    }
    function isCategoryScreen() {
        var tvlist = d.getElementById('tvlist');
        return !!(tvlist && visible(tvlist));
    }
    function isMenuScreen() {
        var menu = d.getElementById('menu');
        return !!(menu && visible(menu));
    }
    function moveNativeGrid(k, source) {
        var a = [], i, el, target = null, tv, raw, back, rawIn, col, row;
        if (isMenuScreen()) {
            tv = d.getElementById('tv');
            raw = d.getElementById('rawLaunch');
            if (visible(tv)) a.push(tv);
            if (visible(raw)) a.push(raw);
            i = a.indexOf(source);
            if (i < 0) target = k === 37 || k === 38 ? a[0] : a[a.length - 1];
            else if (k === 37 && i > 0) target = a[i - 1];
            else if (k === 39 && i + 1 < a.length) target = a[i + 1];
        } else if (isCategoryScreen()) {
            var cats = d.getElementById('cats');
            a = cats ? cats.querySelectorAll('button') : [];
            var visibleCats = [];
            for (i = 0; i < a.length; i++) if (visible(a[i])) visibleCats.push(a[i]);
            i = visibleCats.indexOf(source);
            back = d.getElementById('tvback');
            rawIn = d.getElementById('rawIn');
            if (i >= 0) {
                row = Math.floor(i / 2); col = i % 2;
                if (k === 37 && col === 1) target = visibleCats[i - 1];
                else if (k === 39 && col === 0 && i + 1 < visibleCats.length) target = visibleCats[i + 1];
                else if (k === 38 && row > 0) target = visibleCats[i - 2];
                else if (k === 40 && i + 2 < visibleCats.length) target = visibleCats[i + 2];
                else if (k === 40) target = col && visible(rawIn) ? rawIn : (visible(back) ? back : rawIn);
            } else if (source === back || source === rawIn) {
                if (k === 37 && source === rawIn) target = back;
                else if (k === 39 && source === back) target = rawIn;
                else if (k === 38 && visibleCats.length) target = visibleCats[Math.max(0, visibleCats.length - (source === rawIn && visibleCats.length > 1 ? 2 : 1))];
            } else if (visibleCats.length) target = visibleCats[0];
            else target = visible(back) ? back : rawIn;
        }
        if (target && visible(target)) focus(target);
        else if (source && visible(source)) focus(source);
    }
    function isArrow(k) { return k === 37 || k === 38 || k === 39 || k === 40; }
    function fakeUp() {
        if (typeof oldDown !== 'function') return;
        callHandler(oldDown, {which:38,keyCode:38,preventDefault:function(){},returnValue:true});
    }
    function patchedKeydown(e) {
        var k = keyCode(e), source = d.activeElement;
        if (dispatchBack(e, 'keydown', oldDown)) return;
        if (state.open && root && root.className !== 'h') {
            if (w.RawM3U.key(e)) return;
        }
        if (!isArrow(k)) return callHandler(oldDown, e);
        if (playerFullscreen()) {
            prevent(e);
            fakeUp();
            fullscreenMove(k, source);
            return;
        }
        if (isMenuScreen() || isCategoryScreen()) {
            callHandler(oldDown, e);
            moveNativeGrid(k, source);
            return;
        }
        return callHandler(oldDown, e);
    }
    function patchedPress(e) {
        if (dispatchBack(e, 'keypress', oldPress)) return;
        return callHandler(oldPress, e);
    }
    function patchedUp(e) {
        if (dispatchBack(e, 'keyup', oldUp)) return;
        return callHandler(oldUp, e);
    }
    function patchedIr(e) {
        if (dispatchBack(e, 'irkeypress', oldIr || oldPress)) return;
        return callHandler(oldIr || oldPress, e);
    }
    function rawKey(e) {
        var k = keyCode(e), source = d.activeElement;
        if (!state.open || !root || root.className === 'h') return false;
        if (isBackKey(k)) {
            prevent(e);
            back();
            return true;
        }
        if (isArrow(k)) {
            prevent(e);
            moveRawFocus(k, source);
            return true;
        }
        if (k === 13 || k === 41) {
            prevent(e);
            if (source && source.click) source.click();
            return true;
        }
        return false;
    }
    function open() {
        var token = ++state.requestToken;
        makeRoot();
        state.open = true;
        state.playing = false;
        state.view = 'categories';
        state.page = 0;
        state.categoryPage = 0;
        root.className = '';
        updateTitle('M3U bruto · API');
        updateStatus('Autenticando…');
        showMessage('Consultando credenciais e player_api.php…');
        focus(d.getElementById('r25-back'));
        if (!xtream || typeof xtream.auth !== 'function') {
            updateStatus('');
            showMessage('API Xtream indisponível');
            return;
        }
        xtream.auth(function (error) {
            if (!state.open || token !== state.requestToken) return;
            if (error) {
                updateStatus('');
                showMessage('Falha de autenticação · ' + error);
                return;
            }
            loadCategories('c', true);
        });
    }
    function install() {
        var remoteRaw;
        if (installed) return true;
        if (!w.RawPlayer || typeof w.RawPlayer.play !== 'function' ||
            !w.RawM3U || typeof w.RawM3U.open !== 'function' || !d.body || !xtream) return false;
        oldDown = d.onkeydown;
        oldPress = d.onkeypress;
        oldUp = d.onkeyup;
        oldIr = d.onirkeypress;
        makeRoot();
        remoteRaw = {open:open,back:back,key:rawKey,ready:true,version:'0.56-beta.6.5.25-alpha.2'};
        w.RawM3U = remoteRaw;
        var launch = d.getElementById('rawLaunch'), inside = d.getElementById('rawIn');
        if (launch) launch.onclick = open;
        if (inside) inside.onclick = open;
        d.onkeydown = patchedKeydown;
        d.onkeypress = patchedPress;
        d.onkeyup = patchedUp;
        d.onirkeypress = patchedIr;
        installed = true;
        remoteTV.firmwareNativePatch = '0.56-beta.6.5.25-alpha.2';
        return true;
    }
    function playerReady() {
        return !!(w.RawPlayer && typeof w.RawPlayer.play === 'function' &&
            w.RawM3U && typeof w.RawM3U.open === 'function');
    }
    function markReady() {
        if (!install()) {
            if (w.console && typeof w.console.error === 'function')
                w.console.error('Remote TV: patch API/foco da UI local não pôde instalar.');
            return;
        }
        if (remoteTV && typeof remoteTV.ready === 'function') remoteTV.ready('player1');
    }
    if (!remoteTV || typeof remoteTV.ready !== 'function' || !d.body ||
        !d.getElementById('menu') || !d.getElementById('rawLaunch') || typeof w.YTCore === 'undefined') return;
    if (playerReady()) {
        markReady();
        return;
    }
    var script = d.createElement('script');
    script.async = false;
    script.src = 'ui.js';
    script.onload = markReady;
    script.onerror = function () {
        if (w.console && typeof w.console.error === 'function')
            w.console.error('Remote TV: falha ao carregar YouTubeLocal/ui.js local.');
    };
    d.body.appendChild(script);
}(window, document));
