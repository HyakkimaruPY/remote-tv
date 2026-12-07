/* Remote TV 6.5.23: reutiliza a UI/player que já vem na firmware Philco. */
(function (w, d) {
    'use strict';
    var R = w.RemoteTV;

    function playerReady() {
        return !!(w.RawPlayer && typeof w.RawPlayer.play === 'function' &&
            w.RawM3U && typeof w.RawM3U.open === 'function');
    }

    function markReady() {
        if (playerReady() && R && typeof R.ready === 'function') {
            R.ready('player1');
        } else if (w.console && typeof w.console.error === 'function') {
            w.console.error('Remote TV: UI/player local da firmware não inicializou.');
        }
    }

    if (!R || typeof R.ready !== 'function' || !d.body ||
        !d.getElementById('menu') || !d.getElementById('rawLaunch') ||
        typeof w.YTCore === 'undefined') {
        return;
    }

    if (playerReady()) {
        markReady();
        return;
    }

    /* Sem módulo HTML: o endereço-base continua sendo YouTubeLocal/index.html,
       portanto este caminho relativo aponta para o ui.js da própria firmware. */
    var script = d.createElement('script');
    script.async = false;
    script.src = 'ui.js';
    script.onload = markReady;
    script.onerror = function () {
        if (w.console && typeof w.console.error === 'function') {
            w.console.error('Remote TV: falha ao carregar YouTubeLocal/ui.js local.');
        }
    };
    d.body.appendChild(script);
}(window, document));
