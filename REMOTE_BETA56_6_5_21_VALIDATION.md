# Remote TV 0.56-beta.6.5.21 — watchdog live e entrada Xtream/M3U bruto

Base local verificada: `2f747389` (`0.56-beta.6.5.20`). A release 6.5.21 foi preparada no clone local como staging; o arquivo `version` continua em `0.56-beta.6.5.20`. Nenhuma ativação na TV ou publicação remota foi realizada nesta sessão.

## O que foi corrigido

No player nativo, a versão 6.5.20 passou a exigir avanço do relógio nativo para aceitar `NormalPlay`. Isso faz a confirmação falhar em firmware no qual `getCurrentPlayTime()` não está disponível ou não avança, mesmo quando o modo indica reprodução normal. A 6.5.21 volta a aceitar `NormalPlay` nesses aparelhos e registra `clockUnavailable`/diagnóstico para distinguir esse estado. Se o relógio já comprovou avanço, a parada posterior por 12 segundos continua disparando recuperação. O watchdog também mantém o caminho de recuperação por buffer persistente e não desmonta o decoder por buffering breve.

Na tela “M3U bruto”, erro de configuração, rede ou autenticação deixa de produzir apenas a mensagem de espera: a UI oferece “Tentar novamente”. O retry reentra pelo mesmo ponto oficial `open()` e usa os módulos Xtream ativos, sem alterar a API ou baixar listas completas.

Os arquivos novos são `apps/player1/app.beta56-6-5-21.js` e `system/readable/xtream-ui.beta56-6-5-21.js`. O manifesto ativo e o arquivado foram atualizados para `0.56-beta.6.5.21`; seus 48 módulos passaram pela conferência local de bytes e SHA-256. Os dois gates de CI foram ajustados para aceitar a versão e executar os testes focados sem aplicar indevidamente a suíte antiga 6.5.2.

## Evidência executada

`NODE_PATH=/tmp/remote-tv-test/node_modules node tests/beta56-6-5-21.player.cjs`: **5 PASS** — parse ES5, `NormalPlay` sem relógio por 60 minutos, relógio que avança e depois congela, buffering transitório e recuperação do fluxo Xtream após erro temporário do endpoint de configuração.

`NODE_PATH=/tmp/remote-tv-test/node_modules node tests/remote42.test.cjs`: **50 PASS**. O jsdom imprimiu avisos conhecidos de `HTMLCanvasElement.getContext` não implementado, mas a suíte terminou com `TOTAL 50 passed`.

A conferência do manifesto/arquivo arquivado verificou igualdade e integridade dos 48 módulos. O app e a UI 6.5.21 foram analisados com Acorn em modo ECMAScript 5; `git diff --check` passou. A suíte simulada não reproduz o decoder da TV nem comprova correção de tela preta em hardware.

## Limitação importante do watchdog

O watchdog pode recuperar quando o estado nativo deixa de indicar reprodução, quando surge buffer persistente ou quando um relógio que antes avançava para. Ele não tem como provar que há pixels sendo decodificados quando `NormalPlay` e o relógio continuam avançando. A interface nativa documentada no projeto não expõe contagem de frames nem evento equivalente. Portanto, tela preta com áudio e relógio aparentemente saudáveis ainda exige log da Philco/bridge ou teste físico; esta alteração corrige uma condição comprovada de falso negativo do watchdog, mas não demonstra que explica todos os casos de tela preta após 30–60 minutos.

## Validação recomendada na Philco

Depois da publicação e ativação da versão 6.5.21, reabrir o player por completo e confirmar a versão no Log. Testar pelo menos um canal ao vivo durante 60 minutos; em particular, verificar firmware com o relógio indisponível e firmware em que o relógio avança. Se a tela ficar preta, anotar se áudio continua, o modo nativo, `clockAvailable`, `clockIdleMs`, `P ready` e `P recovery`. No M3U bruto, testar endpoint temporariamente indisponível, autenticação recusada e sucesso após retry. A TV física deve ser validada antes de afirmar que o problema de reprodução prolongada foi resolvido.

## Referências

A propriedade `currentTime` representa a posição temporal da mídia, mas não é, por si só, uma observação de frames visíveis do decoder; isso embasa a cautela em usar relógio como único sinal de saúde [1]. O RFC 8216 descreve playlist, segmentos e comportamento HLS; não especifica a API `getCurrentPlayTime()` da Philco [2]. A documentação do hls.js e a especificação de autoria HLS da Apple são referências para streaming e compatibilidade, não documentação do bridge nativo deste projeto [3] [4].

[1]: https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/currentTime "MDN HTMLMediaElement currentTime"
[2]: https://www.rfc-editor.org/rfc/rfc8216.html "RFC 8216 HTTP Live Streaming"
[3]: https://github.com/video-dev/hls.js/blob/master/docs/API.md?plain=1 "hls.js API"
[4]: https://developer.apple.com/streaming/hls-authoring-specification-for-apple-devices.html "Apple HLS Authoring Specification for Apple Devices"
