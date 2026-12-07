# Remote TV Philco 0.56-beta.6.5.20 — fallbacks da tela preta (H1, H2, H3)

Base: `fcaa53c65954f66c3405258acb5a883d31cda15f` (release 2026.11.16-beta.56.6.5.19, version 0.56-beta.6.5.19). Nova release: `2026.11.16-beta.56.6.5.20`, version `0.56-beta.6.5.20`.

## Sintoma

Ao abrir/trocar de canal, tela preta sem som nem imagem; só destrava trocando para outro canal e voltando ao anterior. O usuário não conseguiu capturar o log, então esta release aplica fallback defensivo para as 3 hipóteses, sem depender de log. Não promete que o bug está 100% resolvido sem teste na TV.

## O que mudou

### H1 — prova de reprodução no nativo (`apps/player1/app.beta56-6-5-20.js`, `monitorNativePlayback`)
- `ready` não é mais confirmado só por modo `NormalPlay`: sem avanço do relógio (`getCurrentPlayTime()`), o monitor não confirma, não marca `nativeReady` nem revela a superfície (`setVideoAlpha` continua 100).
- `NormalPlay` sem avanço de relógio por 6 s falha com `startup-unconfirmed-clock` e avança para o próximo perfil/rota.
- Após confirmação, relógio parado por 12 s falha com `av-sync-native-clock` e recria o decoder.
- Os timers existentes (25 s sem confirmação, 12 s de buffer) ficam como backstop. Watchdog de boot (`ready_timeout_ms` 2200) não mudou.

### H2 — relay HLS mais cedo
- `system/readable/xtream-stream-router.beta56-6-5-17.js`, `liveRoutes()`: o relay HLS 720p passa a ser a 2ª rota, logo após a primeira rota direta. O direto continua primeiro; o relay 1080p continua no fim.
- `app.beta56-6-5-20.js`, `tryNextPlaybackRoute()`: após o 1º perfil nativo travar sem relógio (`startup-unconfirmed-clock` / `av-sync-native-clock`), pula os demais perfis daquele URL direto e esgota a rota, para a UI avançar logo para o relay — em vez de queimar 4 perfis + HTML no mesmo URL.

### H3 — retry do controle e reinício ao reselecionar
- `app.beta56-6-5-20.js`, `pumpControl35()` / `startControlSession()`: `/control/start` é retentado 2 vezes (400 ms entre tentativas) em erro/timeout, com status e diagnóstico `U control retry n/2`. Esgotadas as retentativas, o callback de abertura é chamado mesmo assim para tentar as rotas diretas, em vez de deixar a tela parada em "Abrindo canal…"; se não houver callback, mantém a mensagem de falha anterior.
- Reselecionar o mesmo canal reinicia a reprodução (`stop` + `play`) em vez de só ir para a tela cheia:
  - `app.beta56-6-5-20.js`, `selectChannel()`
  - `system/readable/xtream-ui.beta56-6-5-19.js`, `chooseLive()` (o duplo OK em menos de 550 ms continua ignorado; o botão "Tela cheia" continua existindo)
  - `system/readable/common-player-ui.beta56-4.js`, `selectChannel()` (o botão "Tela cheia" continua existindo)

## Arquivos novos e integridade

| Módulo | Arquivo | Bytes | SHA-256 |
|---|---|---|---|
| app | `apps/player1/app.beta56-6-5-20.js` | 52902 | `8965cdf035cc48bb28d5173728a97735547d6c622d1089db65a6a70cd8d89cc6` |
| xtream-stream-router | `system/readable/xtream-stream-router.beta56-6-5-17.js` | 3253 | `5cbf722a08bbfda47f9751bdd52950ad5ede632554e965e8c46af0b10ce62107` |
| xtream-ui | `system/readable/xtream-ui.beta56-6-5-19.js` | 143287 | `9b85ce70e162b8f71276da422d1ee201e9559ad4785fa1a1f47f704c8e275795` |
| common-player-ui | `system/readable/common-player-ui.beta56-4.js` | 31935 | `88b1808100f9080c26937185c60d20ebc63044ea4ea681681f20877fa335a2b5` |

Os demais 44 módulos do `manifest.json` não mudaram (mesmos caminhos, bytes e SHA-256). `manifest.json` e `manifest.beta56-6-5-20.json` apontam para os arquivos acima, release `2026.11.16-beta.56.6.5.20`. `version` foi publicado por último, com `0.56-beta.6.5.20`.

## Verificação feita aqui

- Leitura dos trechos exatos alterados antes de editar; diff conferido linha a linha contra a base .19 (só os trechos acima mudaram, fora versionamento interno dos arquivos).
- Conferência de delimitadores `{ } ( ) [ ]` dos 4 arquivos novos por inspeção de texto; ES5 mantido (só `var`, funções e `setTimeout`, sem sintaxe moderna).
- Hashes/bytes calculados sobre o texto final UTF-8 e conferidos por releitura via API após a publicação.
- Não foi executado, compilado, clonado ou testado código do repositório aqui; não houve teste em TV real.

## Validação física pendente na TV

- Reabrir o player por completo e confirmar no Log a versão 0.56-beta.6.5.20.
- Abrir um canal e observar: se travar, deve falhar em ~6 s e tentar a próxima rota/relay, em vez de ficar preto parado; reselecionar o mesmo canal deve reiniciar.
- Se ainda ficar preto, anotar o que aparece no Log (`P ready` / `P recovery startup-unconfirmed-clock` / `U control retry` / `P relay early` / rota ativa) para separar H1 × H2 × H3.
- Não tocar na parte LG/projetor; kernel, decoder e firmware não mudaram.
