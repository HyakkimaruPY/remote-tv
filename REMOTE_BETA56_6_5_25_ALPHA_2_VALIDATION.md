# Remote TV Philco — Alpha 2

## Preparação

**Versão preparada:** `0.56-beta.6.5.25-alpha.2`

**Base:** `origin/main` em `98e37cba`

**Manifesto arquivado:** `manifest.beta56-6-5-25-alpha-2.json`
**Módulo:** `system/readable/firmware-native-api-layout-recovery.beta56-6-5-25-alpha-2.js`

O manifesto e os dois módulos foram publicados e conferidos no commit `27527845`. Em commit separado, o marcador `version` foi atualizado para `0.56-beta.6.5.25-alpha.2` depois da verificação dos bytes e hashes. A `.24` continua preservada.

A Alpha 2 substitui o módulo de interface/catálogo do M3U bruto. Ela mantém a reprodução no `RawPlayer` local, consulta o `player_api.php` e as categorias por `category_id`, organiza a navegação em painéis e tenta uma rota Xtream alternativa quando o player informa falha pelo callback. A `.24` permanece preservada e seu CSS não foi alterado.

A preparação não modifica o decoder nem o player nativo. Não adiciona correção para o HTTP 403 do M3U comum, pois esse caminho pertence ao player local e não é necessário para a alteração do M3U bruto.

## Evidências das capturas

As imagens enviadas mostram, no M3U comum, respostas `HTTP 200` seguidas de abertura HLS e `HTTP 403` em pedido posterior. No M3U bruto, o log mostra início/cancelamento de sessões e a tela de vídeo preta, sem status HTTP para a URL de reprodução. As telas do bruto ainda exibem o layout antigo porque a Alpha 2 não estava ativa quando as imagens foram capturadas.

## Verificações

- `NODE_PATH=node_modules node tests/beta56-6-5-25.alpha-2.layout-recovery.cjs` — 7 cenários PASS com DOM/requests simulados.
- `NODE_PATH=node_modules node tests/beta56-6-5-25.raw-api-focus.cjs` — 5 cenários PASS antes de substituir o manifesto ativo.
- `node --check` e parse Acorn ES5 do módulo — PASS.
- Conferência de bytes e SHA-256 dos módulos listados no manifesto — executada na validação de release.
- `git diff --check` — PASS.

O teste `.24` (`tests/beta56-6-5-24.interface-only.cjs`) não roda sobre esta árvore como teste de versão ativa: ele exige que `manifest.json` seja a `.24`, mas o remoto já estava na Alpha 1. O manifesto arquivado da `.24` permanece intacto.

## Limites

A suíte Alpha 2 simula `RawPlayer.play` e seu callback; ela não reproduz o firmware nem consulta uma conta Xtream real. A TV ainda precisa confirmar que a categoria é exibida no painel novo, que o canal inicia e que uma falha dispara a troca de rota. A versão publicada permanece Alpha 2, não Beta 2.
