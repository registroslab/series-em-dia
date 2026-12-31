# Especificação

## 1. Navegação

Quatro abas fixas embaixo: **Mapa**, **Próximos**, **Buscar**, **Resumo**.
Páginas internas: Série, Episódio, Notas (pelo Resumo), Retrospectiva (pelo Resumo, tela cheia, sem abas) e Ajustes (pela engrenagem do topo).

## 2. Informações

### Série
| Origem | Campos |
|---|---|
| TMDB | pôster, nome, título original, gêneros, países, ano de estreia, criadores, emissora, nota média, situação, temporadas, total de episódios, elenco, classificação indicativa (Brasil), onde assistir no Brasil, séries parecidas |
| Usuário | nota (1 a 5), streaming em que assistiu, anotação, abandonada, quantas vezes viu |
| Calculado | progresso, horas vistas, horas que faltam, primeiro e último dia assistido |

### Episódio
| Origem | Campos |
|---|---|
| TMDB | temporada, número, título, data de exibição, duração, imagem da cena, nota, número de votos, atores convidados |
| Usuário | data em que assistiu, cada vez que reviu, nota (1 a 5), comentário, duração corrigida |

**Fora do projeto:** sinopses e trailers, da série e do episódio.

## 3. Situação da série

Calculada nesta ordem, nunca gravada (exceto `abandonada`):

1. **Abandonada**: marcada pelo usuário.
2. **Quero ver**: primeira rodada, nenhum episódio visto.
3. **Assistindo**: há episódio já exibido e não visto na rodada atual.
4. **Em dia**: viu tudo que já foi exibido, mas a série não terminou.
5. **Completa**: viu tudo e a série terminou ou foi cancelada.

Uma série em dia volta sozinha para Assistindo quando estreia episódio novo.
Especiais (temporada 0) aparecem na página da série, mas não entram em progresso, situação ou "faltam". As horas deles contam.
Episódio sem data de exibição, ou com data futura, não pode ser marcado e não conta como faltante.

## 4. Telas

### Mapa (`telas/01-mapa.png`)
- Filtros com contagem: Assistindo, Quero ver, Completas (inclui Em dia, com esse rótulo). Abandonadas ficam num link discreto no fim.
- Cada série: pôster, nome, streaming, quantos faltam, uma fileira por temporada e um quadradinho por episódio.
- Visto: preenchido na cor da série. Próximo: borda grossa. Não visto: contorno fino.
- Botão com o próximo episódio ("T3 E5 ✓") marca com a data de hoje. Mostrar "Desfazer" por alguns segundos.
- Temporadas longas (mais de 10 episódios) quebram em mais linhas, sem rolagem lateral. Acima de 4 temporadas, mostrar só a atual e um resumo das anteriores.
- Ordem: último episódio visto primeiro.
- Em Assistindo, as paradas há mais de 30 dias (mesma regra do Resumo) vão para um grupo com título próprio, no fim da lista. A contagem do filtro continua a soma das duas. Marcar um episódio não tira a série do lugar na hora: o grupo é refeito ao abrir a tela ou trocar o filtro.

### Próximos (`telas/02-proximos.png`)
- **Para assistir agora**: próximo episódio de cada série em Assistindo, com botão de marcar.
- **Vão estrear**: episódios futuros das séries da lista, por data, com "em N dias". Não inclui abandonadas.

### Buscar
- Campo de busca no TMDB (espera de 400 ms ao digitar, mínimo de 2 letras). Resultado: pôster, nome, ano, país e "Adicionar" ou "Abrir".
- Adicionar entra como Quero ver.

### Página da série (`telas/07-assistir-de-novo.png`)
- Topo com imagem e nome; dados da seção 2; nota em estrelas.
- **Assisti em**: Hoje, Outra data, Não lembro. Vale para tudo que for marcado nessa página. Volta para Hoje ao abrir outra série. Data futura não é aceita.
- Temporadas com os números dos episódios. Toque marca ou desmarca. "Marcar todos" não altera a data dos que já estavam marcados.
- Toque longo, ou botão "detalhes", abre a página do episódio.
- **Assistir de novo**: disponível em Completa ou Em dia.
  - *Começar de novo*: abre nova rodada, com os episódios desmarcados. O histórico anterior permanece.
  - *Já revi inteira*: abre nova rodada com tudo marcado na data escolhida.
  - *Desfazer a Nª vez*: remove só a rodada atual e volta à anterior. Pede confirmação se já houver episódio marcado nela.
- Remover a série da lista: pede confirmação e mantém o histórico na planilha.

### Página do episódio
- Dados da seção 2. Se não foi visto, a imagem e a nota do TMDB ficam cobertas por "mostrar".
- Lista das vezes em que assistiu, com data editável. Nota e comentário opcionais.

### Resumo (`telas/03-resumo-parte1.png` a `parte4.png`)
De cima para baixo: tempo acumulado; ano atual e anterior (barras e meses, toque no mês mostra os valores); retrospectivas; seletor de período (ano atual, ano anterior, tudo); gêneros; streaming; dias da semana; horas por série; atores; países; melhores episódios (5); vistas mais de uma vez; para zerar a lista; paradas há mais de 30 dias.
O seletor vale para gêneros, streaming, dias da semana, séries, atores e países.
Os anos vêm da data atual, nunca fixos em 2026 e 2025. Ano sem dados não vira opção.

### Notas (`telas/04-notas.png`)
- Os 10 episódios vistos com maior nota no TMDB.
- Quadro por série: uma linha por temporada, cor mais escura para nota maior. Não visto fica vazio.
- Fora do ranking, mas presentes no quadro: episódios com menos de `MIN_VOTOS` votos (inicial: 10, ajustável em `CONFIG`).

### Retrospectiva (`telas/05-retrospectiva-abertura.png` e `telas/06-retrospectiva-cartao-final.png`)
Oito telas: horas, série do ano, gênero, melhor episódio, ator, país, maratona e cartão final.
O cartão final tem "Compartilhar", que gera imagem 1080 × 1920 e abre o compartilhamento do celular (ou baixa o arquivo). O cartão não usa pôster: imagem de outro site impede gerar o arquivo.
Se faltar dado (ex.: nenhum elenco), a tela é pulada.

### Ajustes
Situação da conexão, atualizar catálogo agora, exportar meus dados (JSON), código de acesso, créditos do TMDB e do JustWatch, versão e sair deste aparelho.

## 5. Regras de cálculo

"Visualização" é um episódio visto uma vez, numa rodada. Só contam as ativas (`removido_em` vazio).

| Medida | Regra |
|---|---|
| Duração | `duracao_manual`; se vazia, a do TMDB; se vazia, a mediana da série; se não houver, 0 e aviso "sem duração" |
| Tempo acumulado | Soma da duração de todas as visualizações, inclusive revisões e sem data |
| Episódios diferentes | Combinações únicas de série, temporada e episódio. Rever não aumenta |
| Horas revendo | Visualizações com rodada maior que 1 |
| Séries completas | Completas, mais as que já têm rodada maior que 1 |
| Ano atual × anterior | De 1º de janeiro até o mesmo dia e mês nos dois anos. Sem data não entra e é informado à parte |
| Gênero | A duração é dividida igualmente entre os gêneros da série, para a soma fechar com o total |
| Streaming | Pelo `streaming_assistido` da série |
| Ator | Duração inteira para cada ator do elenco guardado. É aproximação: supõe presença em todos os episódios |
| País | Duração inteira para cada país da série. Com mais de um país, a soma passa do total |
| Dia da semana e maratona | Só visualizações com data. Maratona: maior número num mesmo dia; empate, o mais antigo |
| Ritmo | Minutos dos últimos 90 dias ÷ (90 ÷ 7) |
| Para zerar a lista | Minutos já exibidos e não vistos na 1ª rodada, sem abandonadas. Semanas = arredondar para cima (minutos ÷ ritmo) |
| Paradas | Em Assistindo, com última data há mais de 30 dias. Sem data nenhuma, não aparece |
| Melhores episódios | Maior nota; empate, menor id da série, depois temporada e episódio |

Exibição: `34,4 h`, vírgula decimal, uma casa. O número grande do topo é arredondado para inteiro. Guarde e calcule em minutos; arredonde só ao mostrar.

`testes/dados/entrada.json` e `esperado.json` trazem um caso completo já conferido.
Nesses arquivos o elenco vem como lista de nomes dentro da série; na planilha ele fica na aba `Elenco`. A função de cálculo recebe o formato dos testes, e a camada que carrega os dados faz a conversão.

## 6. Uso sem internet e velocidade

- O Apps Script pode demorar alguns segundos. A tela abre com a última cópia guardada no aparelho e atualiza por trás.
- Marcar muda a tela na hora e entra numa fila. Falhou: tenta de novo quando a conexão voltar.
- Mostrar discretamente: salvo, salvando, sem conexão (N pendentes).
- Reenviar a mesma ação não pode duplicar: o `id` da visualização nasce no aparelho.

## 7. Acessibilidade

Alvos de toque de pelo menos 44 px, contraste de 4,5:1 no texto, nome acessível nos botões de ícone e nos quadradinhos, e respeito a "reduzir movimento".
