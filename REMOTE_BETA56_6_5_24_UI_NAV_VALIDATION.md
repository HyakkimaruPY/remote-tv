# Philco Beta 6.5.24 — interface e navegação

**Data:** 07/12/2026
**Repositório:** `HyakkimaruPY/remote-tv`
**Versão publicada em `main`:** `0.56-beta.6.5.24`
**Release:** `2026.12.07-beta.56.6.5.24`
**Commit em `main`:** `3ddccd210c109bc6e9b642cc52aff7502acd5231`

## Base e escopo

A base é a versão estável `.23`, commit `5c79c7b2d17cf4e5318aea9bcbe4f7d386dc0802`, preservada pela tag `stable-philco-6.5.23`. A `.24` limita-se à apresentação visual/navegação das telas do menu e de categorias. Não altera conexão, HTML/DOM da firmware, handlers locais nem lógica de reprodução.

O manifesto contém apenas dois módulos: o novo CSS `apps/player1/style.firmware-native.beta56-6-5-24.css` e o mesmo loader da `.23`, `system/readable/firmware-local-player-loader.beta56-6-5-23.js`, com descriptor/hash/bytes idênticos ao manifesto `.23`. Não há módulo HTML nem app/player remoto. O arquivo original de firmware `YouTubeLocal/ui.js` não foi alterado. A tag de estabilidade `.23` continua apontando para o commit-base informado acima.

## Alterações visuais

- Menu inicial em 1280×720 com dois cartões mais organizados para o player local e M3U bruto.
- Foco de alto contraste e escala discreta para navegação por controle remoto; dicas textuais de setas, OK e retorno.
- Categorias em duas colunas, com foco destacado e retorno acessível.
- CSS não seleciona `#player`, `#stage`, `video` ou controles do player, e não implementa transporte/rede.

A estrutura foi conferida contra o HTML original fornecido: os botões `#tv` e `#rawLaunch` são filhos diretos de `#menu`; as categorias são renderizadas dentro de `#cats`; os controles de retorno são `#tvback` e `#rawIn`. A verificação automatizada também injeta o CSS em um DOM representativo e confirma que os nós do menu e player permanecem intactos.

**CSS:** 5.511 bytes; SHA-256 `ff79cee97458c0102c9fe8fd558115535e08aa6d7c5fb9a4ec086e4d27ce3781`.

## Verificações

**Local — PASS:** integridade de manifesto, tamanho e SHA-256 dos módulos; parse ES5 do loader; teste focado de CSS/DOM/loader; `node --check` dos arquivos JavaScript exigidos pelo CI; testes de update, comportamento live, VOD/HLS e artwork/regressões.

**CI remoto — PASS:**

- Preparação com marcador `.23`, branch `beta56-6-5-24-ui-nav`, commit `5e2250f610e98a843ac5fa5e610d6e5d776afde8`: [run 47916792017](https://github.com/HyakkimaruPY/remote-tv/actions/runs/47916792017).
- Marcador `.24` em commit separado `3ddccd210c109bc6e9b642cc52aff7502acd5231`: [run 47916969940](https://github.com/HyakkimaruPY/remote-tv/actions/runs/47916969940).
- Publicação em `main` por fast-forward, após confirmar que a ponta ainda era a `.23`: [run pós-publicação 47917081804](https://github.com/HyakkimaruPY/remote-tv/actions/runs/47917081804), concluído com sucesso.

A leitura remota após a publicação confirmou que `main` contém marcador e manifesto `.24`, com o loader local da `.23`. A stable `.23` e sua tag não foram movidas.

## Limite e confirmação na TV

Os testes locais e o CI validam integridade, parsing e comportamento DOM simulado; não substituem execução no WebKit/controle remoto/decoder da TV. Ainda é necessário reabrir o launcher na Philco, confirmar `.24` no Log, percorrer menu e categorias com setas/OK/Voltar e verificar que o player nativo da firmware continua conectando e reproduzindo. Não há confirmação de que a TV já baixou ou aplicou a release apenas porque `main` foi atualizado.
