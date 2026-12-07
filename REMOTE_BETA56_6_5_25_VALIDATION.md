# Philco 6.5.25 — Alpha 1: API do M3U bruto e navegação

**Ativada em `main`** como `0.56-beta.6.5.25-alpha.1`, release `2026.12.07-alpha.1`, no commit `ef339299eee1855e201e768e3186dccfcba134b7`. A preparação foi publicada antes no commit `21194de1827805a54564be7558221713a1156798`, com `.24` mantida no marcador até a conferência remota. A versão estável `.24` e a tag `stable-philco-6.5.23` foram preservadas para rollback.

## Mudanças

O CSS funcional `.24` e o player/decoder nativos do firmware foram preservados. O módulo novo combina o core API-only usado como referência na `.21` com a adaptação da UI local. Ele lê a URL de configuração `credenciais.temp`, extrai as credenciais localmente, autentica por `player_api.php` e busca categorias/listagens por tipo, enviando `category_id` nos pedidos de itens. Detalhes de filmes/séries são carregados sob demanda. Não baixa a playlist por `get.php`; a reprodução continua exclusivamente por `RawPlayer.play`.

A navegação inclui foco direcional em grades/categorias e na lista de canais M3U comum, controles fullscreen e deduplicação de Back entre teclado e IR. A troca de conta invalida caches em memória sem apagar favoritos, progresso ou continuar. A CI reconhece e testa a Alpha 1.

## Evidência

Os blobs de `version`, manifesto ativo/arquivado, módulo, teste, workflow e relatório foram lidos no GitHub após o staging e conferiram byte a byte com a preparação. O marcador permaneceu `.24` durante o staging. A execução GitHub Actions **47943143652** para o commit de preparação terminou **success**.

A suíte `tests/beta56-6-5-25.raw-api-focus.cjs` passou em harness jsdom com respostas de rede simuladas; cobre manifesto/SHA, parse ES5, bloqueio de `get.php`, live/filmes/séries, `category_id`, detalhes, preservação do storage, `RawPlayer.play`, foco e Back/IR. Também passaram localmente `tests/beta56-6-1.update.cjs` (5 cenários), `tests/beta56-5.live.cjs` (17), `tests/beta56-5.vod.cjs` (8) e `tests/beta56-5.artwork.cjs`.

Após a promoção do marcador, os blobs finais de `version`, manifesto ativo/arquivado, módulo e relatório foram confirmados no GitHub. A CI de ativação **47943296091**, para o commit `ef339299eee1855e201e768e3186dccfcba134b7`, também terminou **success**.

## Validação em campo pendente

Os testes não autenticaram em uma conta real nem contataram o provedor; o CI confirma a validação automatizada, não o serviço Xtream real. Ainda não houve validação em TV Philco física. Na TV, reabra completamente o launcher, confira no Log que a versão exibida é Alpha 1 e teste o M3U bruto, a navegação e o retorno fullscreen. Registre o resultado antes de qualquer promoção para Beta 2; se houver falha, a `.24` continua como referência estável para rollback.
