# Plano

Uma fase por sessão do Claude Code. Ao terminar: testar, fazer o commit e usar `/clear` antes da próxima.
Cole o texto de cada fase como está.

## Fase 1. API e planilha

> Leia o CLAUDE.md, docs/dados-e-api.md e docs/tmdb.md. Vamos fazer a fase 1 do docs/plano.md. Antes de escrever código, apresente o plano e me guie nos passos manuais (clasp, planilha, propriedades). Confirme os campos do TMDB com uma chamada real antes de fixar os nomes.

- [x] `appsscript.json` com fuso America/Fortaleza e só as permissões necessárias
- [x] `prepararPlanilha()`, `gerarAcesso()`, `diagnosticar()`
- [x] Todas as ações da API
- [x] Atualização diária do catálogo

**Aceite:** `diagnosticar()` sem erro. Buscar, adicionar, marcar, desmarcar e rever funcionam por um teste no terminal. Código errado devolve `ACESSO_NEGADO`. Repetir `marcar` com o mesmo `id` não duplica. Nenhum segredo no `git diff`.

## Fase 2. Cálculos

> Leia o CLAUDE.md e a seção 5 de docs/especificacao.md. Faça a fase 2: crie app/js/calculos.js até `node --test` passar. Não altere os arquivos de testes/dados. Acrescente testes para os casos que faltam.

- [x] `calcularResumo(dados)` no formato de `testes/dados/esperado.json`
- [x] Situação da série, próximo episódio, estreias, retrospectiva
- [x] Testes extras: lista vazia, 29 de fevereiro, episódio futuro, especiais, sem duração, sem data, abandonada, poucos votos, terceira rodada

**Aceite:** testes passando.

## Fase 3. Telas principais

> Leia o CLAUDE.md, docs/especificacao.md e docs/design.md e veja as imagens em docs/telas. Faça a fase 3: entrada com código de acesso, Mapa, Próximos, Buscar, Série e Episódio. Comece pelo Mapa e me mostre antes de seguir.

- [x] Entrada, Mapa, Próximos, Buscar, Série e Episódio
- [x] Cópia local, fila de envio e indicador de gravação
- [x] Publicação no GitHub Pages por GitHub Actions, só da pasta `app/`

**Aceite:** no celular, marcar o próximo episódio leva um toque. Em modo avião, a marcação aparece e é enviada quando a conexão volta. Imagem e nota de episódio não visto ficam escondidas. Nada de sinopse ou trailer.

## Fase 4. Resumo e Notas

> Leia o CLAUDE.md, docs/especificacao.md e docs/design.md e veja as imagens 03 e 04 em docs/telas. Faça a fase 4: Resumo e Notas, usando só as funções de calculos.js.

- [x] Resumo e Notas
- [x] Contas que faltavam em `calculos.js`, com testes
- Os botões da retrospectiva no Resumo entram na fase 5

**Aceite:** com os dados de teste, os números são iguais aos de `esperado.json`: 102 h no total, 54,4 h em 2026, 27,8 h em 2025, 96% a mais.

## Fase 5. Retrospectiva

> Leia o CLAUDE.md, docs/especificacao.md e docs/design.md e veja as imagens 05 e 06 em docs/telas. Faça a fase 5: retrospectiva e compartilhamento do cartão final.

- [x] Botões no Resumo e as oito telas
- [x] Cartão final em imagem 1080 × 1920, com compartilhamento ou download

**Aceite:** no celular, "Compartilhar" abre as opções do aparelho com a imagem. Nomes longos não estouram a tela.

## Fase 6. Instalar no celular e revisão

> Leia o CLAUDE.md. Faça a fase 6: confira o manifesto e os ícones que já estão prontos em app/, abertura sem internet, exportação dos dados e créditos. Depois revise o projeto inteiro procurando segredo exposto, perda de dados, duplicidade e erro de data. Liste os achados por gravidade antes de corrigir.

**Aceite:** instala na tela inicial. Uma versão nova do app aparece sem limpar o cache. Créditos do TMDB e do JustWatch visíveis.

## Decisões tomadas

- Nome do app: **Séries em Dia**. Repositório e pasta: `series-em-dia`.
- Ícone: TV com visto, fundo verde. Pronto em `app/icones/`.
- Atualização diária sem a `MonitorLog`: as contagens ficam no registro de execuções do Apps Script.

## Decisões em aberto

1. Plano do GitHub: no gratuito, o Pages exige repositório público. O histórico continua protegido na planilha.
2. Cadastro do que já foi visto: pela tela, com "Não lembro", ou importando uma lista.
