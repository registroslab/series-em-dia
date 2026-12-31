# Séries em Dia

App pessoal, de um único usuário, para registrar séries assistidas por temporada e episódio. Uso principal no celular.
Responda e escreva o código (nomes, comentários, textos da tela, commits) em português do Brasil.

## Arquitetura

- `app/`: interface estática em HTML, CSS e JavaScript puro (módulos ES), sem framework e sem etapa de build. Publicada no GitHub Pages.
- `apps-script/`: API em Google Apps Script. Lê e grava na planilha do usuário e consulta o TMDB.
- Planilha Google: única fonte dos dados do usuário.
- O navegador nunca fala com a API do TMDB. Só as imagens vêm direto de `image.tmdb.org`.

## Leia antes de programar

| Assunto | Arquivo |
|---|---|
| Telas, regras e cálculos | `docs/especificacao.md` |
| Abas, colunas e contrato da API | `docs/dados-e-api.md` |
| Chamadas ao TMDB, créditos, limites | `docs/tmdb.md` |
| Identidade comum aos três apps "em Dia" (vale sobre o `design.md`) | `docs/identidade-visual.md` |
| Cores por série, escala de notas, retrospectiva e ícone | `docs/design.md` |
| Ordem do trabalho e critérios de aceite | `docs/plano.md` |

`docs/telas/` tem as imagens aprovadas. `docs/prototipo/prototipo-D.dc.html` é o código do protótipo: use como referência de layout e de regra, não copie a estrutura (depende de um runtime que não existe aqui) nem os dados fictícios.
Se o protótipo e a especificação divergirem, vale a especificação.

## Regras que não podem ser quebradas

1. **O repositório é público.** Nunca grave em arquivo versionado: chave do TMDB, token de acesso, ID da planilha, ID do script, URL da implantação ou histórico do usuário. Antes de cada commit, confira o `git diff --staged`.
2. IDs e segredos do Apps Script ficam em Propriedades do script. O `CONFIG` guarda só o nome das chaves.
3. **Nada de sinopse nem trailer.** O usuário retirou os dois. Não peça, não guarde e não mostre `overview` nem `videos`.
4. Imagem e nota do TMDB de episódio não assistido ficam escondidas até o usuário tocar em "mostrar".
5. Data de "assistido" é texto `AAAA-MM-DD`, no fuso America/Fortaleza. Nunca `new Date('AAAA-MM-DD')` para exibir ou agrupar: muda o dia.
6. Visualização nunca é apagada: desfazer preenche `removido_em`.
7. Marcar um episódio exige um toque só. Nota e comentário são sempre opcionais.
8. Toda conta do painel fica em `app/js/calculos.js`, em funções puras, sem tocar na tela.

## Como trabalhar neste projeto

- Uma fase do `docs/plano.md` por vez. Ao fim de cada uma, mostre o que testar e espere o aval.
- Mudanças pequenas e pontuais. Altere só o que foi pedido, sem reorganizar o resto.
- Problema fora do pedido: aponte no final, não corrija por conta própria.
- Se uma correção falhar, procure a causa antes de tentar outra. Peça o erro ou o log quando faltar evidência.
- Não instale dependência sem explicar o motivo e perguntar.
- Passo manual na conta Google ou no GitHub: explique clique a clique e espere a confirmação.

## Comandos

- Testes: `node --test`
- Ver a interface: `npx serve app` (módulos ES não abrem direto do arquivo)
- Enviar a API: `cd apps-script && clasp push`
- Publicar nova versão da API na MESMA URL: `clasp deploy -i <ID_DA_IMPLANTACAO>` (confira o nome do comando com `clasp --help`, pois mudou na versão 3). Só `push` não atualiza o app publicado.

## Estilo do Apps Script

- Cabeçalho com título, versão e histórico. `CONFIG` no topo. Função auxiliar termina com `_`.
- Inclua `diagnosticar()` (confere propriedades, abas e chave do TMDB, sem imprimir segredos).
- Colunas localizadas pelo nome do cabeçalho, nunca por posição fixa.
- Rotina agendada: registrar pela biblioteca `MonitorLog`, padrão do usuário (`MonitorLog.executar(nome, fn)` e `MonitorLog.resumo(texto, itens)`). O resumo leva só contagens. Pergunte antes o nome da automação e se a biblioteca está acessível nesta conta Google. Se não estiver, combine uma alternativa com ele.
