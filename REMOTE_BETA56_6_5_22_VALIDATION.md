# Remote TV 0.56-beta.6.5.22 — release diagnóstica de inicialização

## Objetivo

Esta release serve para uma comparação física controlada após a interface vazia observada na 6.5.21. Ela reativa os módulos históricos intactos da 6.5.19, preparada em 16/11/2026, sem incorporar código modificado em 07/12. Se a 6.5.22 abrir na Philco, o conjunto web introduzido depois da base .19 fica como principal suspeito; se a interface continuar vazia, a falha passa a apontar mais para transferência, staging/ativação nativa ou compatibilidade específica do runtime. O resultado físico ainda é necessário para decidir entre essas camadas.

## Proveniência do pacote

O snapshot `manifest.beta56-6-5-19.json` foi reconstruído sem alterações a partir do `manifest.json` no commit histórico `90b4983` (6.5.19, 16/11/2026). A 6.5.22 altera somente `version` e `release` nesse manifesto; os 48 módulos, caminhos, bytes e SHA-256 são idênticos à base .19. Entre eles estão o app .19, Xtream UI .18 e router .16. Nenhum módulo JavaScript, CSS, HTML, dado, biblioteca nativa ou firmware foi modificado.

A preparação é somente APP/web. Não usa pacote de fábrica, não altera flash, kernel, MSLIB, CONFIG, customer, decoder, playlists ou credenciais. A documentação da placa associa a imagem analisada à plataforma MStar/CVTE 6308/Nugget; MSD6308 aparece como identificação provável, não confirmada [1]. O inventário de browser identifica MstarLauncher/MWB com Qt 4.8.2 e WebKit 537.4, enquanto o QJY Browser 2.0.4 é um componente separado com WebCore modificado [2] [3]. Assim, o teste Chromium é apenas um smoke test do bundle e não valida o runtime efetivo da TV nem demonstra a causa da falha. O contrato de atualização do repositório recomenda mudanças APP-only para esta classe de ajuste [4].

## Verificações executadas

- `NODE_PATH=/tmp/remote-tv-test/node_modules node tests/beta56-6-5-22.diagnostic.cjs`: **PASS**. Confere igualdade ativa/arquivada, compara todos os metadados e os 48 módulos com o snapshot .19, valida bytes/SHA-256 e analisa todos os módulos JavaScript como ECMAScript 5.
- `NODE_PATH=/tmp/remote-tv-test/node_modules node tests/remote42.test.cjs`: **50 PASS**. O jsdom emite avisos esperados de Canvas não implementado; a suíte conclui com `TOTAL 50 passed`.
- Chromium 156 headless, carregando os 48 módulos reais na ordem do manifesto com bridge nativo simulado: **PASS**. `player1` sinaliza pronto, foco em `tv`, entradas M3U presentes e nenhum erro de página/console. A renderização da .22 é pixel a pixel igual às capturas .19 e .21 no mesmo Chromium.
- `git diff --check`: **PASS**.

Esses resultados confirmam integridade e boot web em Chromium, não a aplicação pela firmware nem a execução no WebKit legado da Philco. Não há neste ambiente imagem de sistema, QEMU, QtWebKit/QJY ou emulador da placa. Não foram obtidos logs físicos da TV.

## Ativação e leitura do resultado

A publicação mantém o marcador `version` na 6.5.21 durante a preparação; ele é alterado para `0.56-beta.6.5.22` somente no commit final, após manifesto, snapshot, teste e CI estarem publicados e verificados. A TV deve ser reaberta pelo launcher, sem limpar dados. Após a abertura, verificar se os componentes reaparecem e registrar a versão completa mostrada pelo Log, se disponível. A interface não mostrar componentes na .22 também é evidência útil: nesse caso, preservar o estado local e registrar o resultado, sem reflashear o firmware.

A 6.5.22 não inclui os ajustes de watchdog e retry adicionados na 6.5.21; o propósito é diagnóstico e recuperação da interface, não uma afirmação de melhoria de reprodução prolongada.

## Referências

[1]: https://github.com/HyakkimaruPY/philco-estudos/blob/main/estudo-philco/hardware/PLATFORM_IDENTITY.md "Identificação da plataforma Philco"
[2]: https://github.com/HyakkimaruPY/philco-estudos/blob/main/estudo-philco/docs/ui/02-mwb-qtwebkit.md "Inventário do MWB e QtWebKit"
[3]: https://github.com/HyakkimaruPY/philco-estudos/blob/main/estudo-philco/docs/ui/03-qjy-browser.md "Inventário do QJY Browser"
[4]: https://github.com/HyakkimaruPY/philco-estudos/blob/main/estudo-philco/docs/safety/00-updater-contract.md "Contrato de atualização de firmware"
