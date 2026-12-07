# Philco 6.5.25 — Alpha 1: API do M3U bruto e navegação

**Preparação de ativação.** Esta candidata usa `manifest.version=0.56-beta.6.5.25-alpha.1` e `manifest.release=2026.12.07-alpha.1`. Durante a publicação dos arquivos, `version` permanece em `0.56-beta.6.5.24`; ele só será promovido depois da conferência remota. A versão estável `.24` e a tag `stable-philco-6.5.23` não foram alteradas.

## Base e escopo

Base: `main` no commit `0dbd100c4601d25adb0bd5c99cfeed4a860ec298`, release `.24`, em branch de preparação `beta56-6-5-25-raw-api-focus`.

O CSS funcional `.24` e o player/decoder nativos do firmware foram preservados. O módulo novo combina o core API-only usado como referência na `.21` com uma adaptação da UI local. Ele lê a URL de configuração `credenciais.temp`, extrai as credenciais localmente, autentica por `player_api.php` e busca categorias/listagens por tipo, enviando `category_id` nos pedidos de itens. Detalhes de filmes/séries são carregados sob demanda. Nenhum endpoint `get.php` é usado para baixar a lista e a reprodução segue exclusivamente por `RawPlayer.play`.

A navegação inclui foco direcional em grades/categorias, a lista de canais M3U comum, controles fullscreen e deduplicação de Back entre eventos de teclado e IR. A troca de conta invalida caches em memória, sem apagar favoritos, progresso ou continuar. A CI reconhece a Alpha 1 e executa a suíte dedicada.

## Evidência local

`NODE_PATH=/tmp/remote-tv-test/node_modules node tests/beta56-6-5-25.raw-api-focus.cjs` — PASS, com cinco grupos de cenários: manifesto/SHA, parse ES5, rede simulada para live/filmes/séries e `category_id`, preservação de storage, reprodução no player nativo, navegação e Back/IR. Também passaram `tests/beta56-6-1.update.cjs` (5 cenários), `tests/beta56-5.live.cjs` (17), `tests/beta56-5.vod.cjs` (8) e `tests/beta56-5.artwork.cjs`. Os módulos passam `node --check`; o manifesto e seu arquivo arquivado conferem em versão, bytes e SHA-256.

## Limites e ativação

As respostas de API foram simuladas; não autenticamos em uma conta real nem contatamos o provedor. Ainda não há resultado da CI remota nem validação física na Philco. O procedimento de ativação é publicar e comparar remotamente módulo/manifestos/relatório mantendo `version` em `.24`, e somente depois alterar `version` para a Alpha 1 em commit separado. A TV deve ser reaberta completamente; o resultado de cache/download/aplicação e o comportamento físico devem ser reportados antes de qualquer promoção para uma Beta 2.
