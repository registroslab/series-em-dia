# Dados e API

## 1. Planilha

Crie por `prepararPlanilha()`, que pode rodar de novo sem apagar nada. Todas as colunas de data e as de lista usam formato de texto (`@`), para o Sheets não converter.
Listas ficam em JSON na célula. Horários de sistema: ISO 8601.

### `Series` (uma linha por série)
| Coluna | Conteúdo |
|---|---|
| `serie_id` | ID no TMDB (chave) |
| `nome`, `nome_original` | |
| `ano_estreia` | |
| `generos`, `paises`, `criadores`, `emissoras` | JSON de textos. Países pelo código (BR), traduzido na tela |
| `poster`, `fundo` | caminho da imagem no TMDB |
| `situacao_tmdb` | valor original (`Returning Series`, `Ended`, `Canceled`…) |
| `nota_tmdb`, `votos_tmdb` | |
| `classificacao` | Brasil |
| `onde_assistir` | JSON: assinatura, aluguel, compra, link |
| `cor` | cor da série na interface, escolhida ao adicionar |
| `rodada_atual` | começa em 1 |
| `abandonada` | TRUE ou FALSE |
| `minha_nota` | 1 a 5 ou vazio |
| `streaming_assistido` | texto; sugerido a partir de `onde_assistir` |
| `anotacao` | |
| `adicionada_em`, `catalogo_em`, `removida_em` | |

### `Episodios` (cópia do catálogo mais os campos do usuário)
`serie_id`, `temporada`, `episodio` (chave tripla), `titulo`, `data_exibicao`, `duracao_tmdb`, `imagem`, `nota_tmdb`, `votos_tmdb`, `convidados` (JSON), `duracao_manual`, `minha_nota`, `comentario`

### `Elenco`
`serie_id`, `pessoa_id`, `nome`, `foto`, `episodios`, `ordem`. Guardar os 15 primeiros.

### `Visualizacoes`
| Coluna | Conteúdo |
|---|---|
| `id` | UUID criado no aparelho |
| `serie_id`, `temporada`, `episodio`, `rodada` | |
| `data_assistido` | `AAAA-MM-DD`; vazio significa "não lembro" |
| `criado_em`, `removido_em` | |

Só pode haver uma ativa por série, temporada, episódio e rodada.

**Atualizar o catálogo nunca altera** as colunas do usuário nem `Visualizacoes`. Episódio que sumir do TMDB, mas tiver visualização, é mantido.

## 2. API

Web app do Apps Script: executar como **eu**, acesso para **qualquer pessoa**. A proteção é o código de acesso, conferido em toda ação.

- Tudo por `POST`, corpo JSON, com `Content-Type: text/plain;charset=utf-8`. Com `application/json` o navegador faz uma consulta prévia (CORS) que o Apps Script não responde.
- O código vai no corpo, nunca na URL. `doGet` devolve só `{"ok":true,"app":"series-em-dia"}`.
- O Apps Script responde sempre HTTP 200: o erro vem no corpo.
- Não enviar cabeçalhos personalizados e deixar o `fetch` seguir o redirecionamento.

Pedido: `{ "acesso": "…", "acao": "marcar", "dados": { … } }`
Sucesso: `{ "ok": true, "dados": { … } }`
Erro: `{ "ok": false, "erro": { "codigo": "ACESSO_NEGADO", "mensagem": "…" } }`

Códigos: `ACESSO_NEGADO`, `DADOS_INVALIDOS`, `NAO_ENCONTRADO`, `TMDB_INDISPONIVEL`, `OCUPADO`, `INTERNO`. Mensagem interna nunca traz ID, chave ou pilha de erro.

| Ação | Dados | Devolve |
|---|---|---|
| `carregar` | | séries, episódios, elenco, visualizações ativas, horário |
| `buscar` | `texto` | até 20 resultados |
| `adicionar` | `serie_id` | série completa |
| `marcar` | `itens`: id, serie_id, temporada, episodio, rodada, data_assistido | ids gravados |
| `desmarcar` | `ids` | ids removidos |
| `mudarData` | `id`, `data_assistido` | visualização |
| `novaRodada` | `serie_id`, `rodada`, `itens` (vazio, ou todos) | série |
| `desfazerRodada` | `serie_id`, `rodada` | série e visualizações |
| `salvarSerie` | `serie_id`, campos do usuário | série |
| `salvarEpisodio` | chave tripla, campos do usuário | episódio |
| `removerSerie` | `serie_id` | |
| `parecidas` | `serie_id` | lista, sem gravar |
| `atualizarCatalogo` | `serie_id` ou vazio | contagens |

### Cuidados
- Escrita dentro de `LockService.getScriptLock()`, com espera de até 20 s; senão, `OCUPADO`.
- Ler e gravar em bloco (`getValues`, `setValues`), nunca célula a célula.
- Repetir a mesma ação tem o mesmo efeito: `marcar` com `id` existente não duplica; `novaRodada` só avança se `rodada` for a atual mais 1.
- `marcar` devolve os `ids` na ordem dos itens. Se o episódio já estava marcado na rodada com outro `id`, vem o que já existia: o aparelho deve passar a usar esse.
- Um `id` já desmarcado não volta a valer. Para marcar de novo, criar outro.
- `adicionar` uma série removida reativa a linha e recupera o histórico.
- Validar tudo no servidor: tipos, série na lista, episódio existente, data válida e não futura, textos de até 2000 caracteres.
- Texto que comece com `=`, `+`, `-` ou `@` não pode virar fórmula.
- `gerarAcesso()` cria um código de pelo menos 32 caracteres aleatórios, grava em `ACESSO_TOKEN` e mostra uma vez no registro do editor. Rodar de novo troca o código e desconecta os aparelhos.

### No aparelho
A URL da API e o código são digitados na primeira abertura e ficam no `localStorage`. Todos os sites do mesmo usuário em `usuario.github.io` compartilham esse espaço: use o prefixo `series-em-dia:` nas chaves e não publique ali código de terceiros.
Todo texto vindo da API entra na tela com `textContent`, nunca `innerHTML`.

## 3. Atualização automática

`atualizarCatalogoDiario()`, uma vez por dia, de madrugada:
- Séries em andamento: a cada 3 dias. Encerradas: a cada 90 dias. Sempre as mais antigas primeiro.
- Parar antes de 5 minutos de execução e continuar no dia seguinte.
- Falha numa série não interrompe as outras. No fim, registrar as contagens e quantas falharam.

`copiarPlanilhaSemanal()`, no domingo de madrugada, ligada por `ativarCopiaSemanal()`:
- Copia a planilha para uma pasta particular do Drive e guarda as 8 últimas.
- Só manda para a lixeira cópias que ela criou (IDs na propriedade `COPIAS_IDS`; a pasta fica em `COPIAS_PASTA_ID`).
- Precisa das permissões de Drive e de gatilhos, declaradas em `appsscript.json`.
