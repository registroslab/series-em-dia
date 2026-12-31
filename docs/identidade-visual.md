# Identidade visual da linha "em Dia"

Guia comum de **Casa em Dia**, **Família em Dia** e **Séries em Dia**. Versão 1, aprovada em 31/12/2026.

- Este arquivo é idêntico nos três projetos. Mudou em um, copie para os outros dois.
- Se divergir de uma regra visual mais antiga do projeto, vale este guia.
- Uma tela ainda não adaptada continua com o visual antigo até a sua vez. Ver "Situação" no fim.
- Visual próprio e pessoal: não usar paleta, cabeçalho ou logotipo de nenhuma empresa.

## 1. Ideia

Mesma estrutura, cor diferente. Quem usa um app sabe usar os outros; pela cor e pelo ícone, sabe em qual está.

| Igual nos três | Próprio de cada um |
|---|---|
| Topo, barra inferior, letra, fundo, cartões, botões, campos, avisos e tela de conexão | Cor principal, cor de destaque, ícone e um elemento visual |

## 2. Cores

### Comuns

| Variável | Uso | Valor |
|---|---|---|
| `--fundo` | Fundo da tela | `#F4F6F3` |
| `--cartao` | Cartões, campos e barra inferior | `#FFFFFF` |
| `--texto` | Texto principal | `#17211D` |
| `--suave` | Texto secundário e aba inativa | `#5B6661` |
| `--linha` | Divisões e borda de cartão | `#DDE2DC` |
| `--contorno` | Borda de campo e de botão secundário | `#7A857F` |
| `--erro` | Erro, excluir e remover | `#9B2C2C` |

### De cada app

| Variável | Casa | Família | Séries |
|---|---|---|---|
| `--principal` | `#0C3B2E` | `#12402F` | `#10233A` |
| `--destaque` | `#E89A6B` | `#F5B83D` | `#A3BA97` |
| `--icone` (fundo do ícone) | `#CF9C75` | `#F5B83D` | `#A3BA97` |

- `--principal`: topo, botão principal, aba ativa e foco. Texto branco por cima.
- `--destaque`: faixa do topo, marca da aba ativa e realces. Texto `--texto` por cima. **Nunca** como cor de texto ou de ícone sobre fundo claro: não dá leitura.
- `theme_color` do manifesto e `theme-color` da página: `--principal`. `background_color`: `--fundo`.
- Só tema claro.
- Contraste mínimo: 4,5:1 em texto; 3:1 em contorno de campo, ícone e foco.
- Cor nunca é o único sinal: acompanhe de texto, sinal ou ícone.

## 3. Letra

**Figtree**, guardada no próprio app (`woff2`, com o arquivo de licença). Não buscar letra na internet: assim o app abre igual sem conexão. Reserva: `system-ui, sans-serif`.

| Uso | Celular | Computador | Peso |
|---|---|---|---|
| Título da tela | 26 px | 30 px | 700 |
| Título de seção ou cartão | 18 px | 18 px | 700 |
| Número de destaque | 24 px | 28 px | 700 |
| Texto e campos | 16 px | 16 px | 400 |
| Botão | 16 px | 16 px | 600 |
| Apoio | 14 px | 14 px | 400 |
| Mínimo (aba, rótulo de gráfico) | 12 px | 12 px | 400 a 600 |

- Campo nunca com menos de 16 px: o iPhone amplia a tela sozinho.
- Números em coluna: `font-variant-numeric: tabular-nums`.

## 4. Medidas

| Item | Valor |
|---|---|
| Margem lateral | 16 px no celular, 28 px no computador |
| Espaço entre blocos | 16 px |
| Espaço dentro do cartão | 16 px |
| Canto do cartão e da janela | 12 px |
| Canto de botão, campo e aviso | 10 px |
| Botão e campo | 48 px de altura |
| Área mínima de toque | 44 × 44 px |
| Borda | 1 px |
| Sombra | Só no que flutua: janela, menu e aviso |

Somar `env(safe-area-inset-*)` no topo e embaixo. Nenhuma tela rola de lado; conferir em 375 e 390 px.

## 5. Partes comuns

**Topo.** Fundo `--principal`, 56 px, faixa de 4 px em `--destaque` embaixo. À esquerda, o ícone do app em 32 px e o nome em 17 px, peso 700. À direita, o botão de engrenagem, com nome acessível "Ajustes". Fica fixo ao rolar.

**Barra inferior (celular).** Fundo branco, 62 px, de 4 a 5 itens, cada um com ícone e texto. Item ativo: texto e ícone em `--principal`, peso 600 e marca de 3 px em `--destaque` em cima. Até cinco destinos cabem na barra; acima disso, três e "Mais".

**Computador (a partir de 1000 px).** Até cinco destinos: abas logo abaixo do topo. Acima disso: menu lateral em `--principal`. O conteúdo aproveita a largura.

**Botões.**
- Principal: fundo `--principal`, texto branco. No máximo um por bloco.
- Secundário: fundo branco, borda `--contorno`, texto `--principal`.
- Perigo: fundo branco, borda e texto `--erro`.

**Campos.** Rótulo sempre visível em cima, peso 600. Exemplo dentro do campo não substitui o rótulo.

**Cartões.** Fundo branco, borda `--linha`, sem sombra. Lista longa é um cartão só, com linhas divisórias, e não um cartão por item.

**Avisos.** Acima da barra inferior, fundo `--texto`, texto branco. Erro usa `--erro` e fica mais tempo. Quando der para desfazer, o aviso traz o botão "Desfazer".

**Versão nova.** Faixa logo abaixo do topo, em tom claro do destaque, com "Há uma versão nova do app." e o botão principal **Atualizar**. Fica até a pessoa tocar; o app nunca recarrega sozinho durante o uso.

**Carregando e vazio.** Texto curto em `--suave`: "Carregando…", "Nenhum lançamento neste mês."

**Foco do teclado.** Contorno de 3 px em `--principal`, afastado 2 px; sobre fundo escuro, em branco.

**Movimento.** Curto e só quando ajuda. Respeitar `prefers-reduced-motion`.

## 6. Conexão e Ajustes

Tela de conexão igual nos três, nesta ordem: ícone e nome do app, uma frase de explicação, **Endereço da API**, **Código de acesso**, "Mostrar código" e o botão **Entrar**. A Família acrescenta "Seu nome (opcional)".

Ajustes, nesta ordem: situação da conexão, opções próprias do app, versão e **Sair deste aparelho**.

## 7. O que é de cada app

**Casa.** Receita em `#0E6B52`, despesa em `#B4471A`, sempre com sinal ou rótulo. Cartão de saldo em `#0E6B52`. Barra de despesa em `#E89A6B`. Menu lateral no computador, porque tem mais de cinco destinos.

**Família.** Cartão de pessoa em forma de folha: `22px 6px 22px 6px`; a pessoa em foco, `30px 8px 30px 8px`, fundo `--principal`. Nome da pessoa em foco em **Young Serif**. No organograma, só o leque, com as cores atuais. Dentro do cartão da pessoa em foco, que já é `--principal`, o botão principal usa `--destaque` com texto `--texto`. Busca logo abaixo do topo; no computador, ao lado das abas.

**Séries.** Cores por série, escala de notas e cores da retrospectiva continuam as de `docs/design.md`. Quadradinhos de episódio com canto reto. **Archivo** condensada só em número grande e código de episódio ("T1 E8", "154 h"), guardada no próprio app. A retrospectiva mantém o visual próprio, em tela cheia. Situação do envio, como "Salvo", sempre visível, com os textos atuais.

## 8. Ícones

**Do app.** Aprovados: não redesenhar. Traço `#292B27`, espessura 34 na base de 512, pontas arredondadas e o visto que identifica a linha. Casa, TV com antena e pinheiro. Fundo em `--icone`, raio 112 na base de 512. Os arquivos do iPhone são quadrados e sem transparência, porque o aparelho arredonda sozinho.

**Da interface.** SVG de 24 px, só contorno, espessura 1,8, pontas arredondadas. Sem emoji. Mesmo desenho para a mesma função nos três.

## 9. Textos

Diretos e em português do Brasil. Só a primeira letra maiúscula em títulos e botões. O botão diz o que faz: "Salvar", "Adicionar filho". Erro diz o que houve e o que fazer.

| Usar sempre | Não usar |
|---|---|
| Código de acesso | Chave, senha, código |
| Endereço da API | Endereço, URL |
| Entrar | Conectar, ligar |
| Sair deste aparelho | Desconectar |
| Ajustes | Configurações, este aparelho |

## 10. Conferência por tela

- [ ] Sem rolagem lateral em 375 e 390 px
- [ ] Texto e contornos com o contraste mínimo
- [ ] Toque de 44 px ou mais
- [ ] Foco do teclado visível
- [ ] Topo e barra inferior respeitam as áreas do iPhone
- [ ] Letra e telas abrem sem internet
- [ ] Nada do que a tela fazia deixou de funcionar

## Situação

| App | Ícone | Telas |
|---|---|---|
| Casa | Pronto | Adaptadas e publicadas em 31/12/2026 |
| Família | Pronto | Adaptadas e publicadas em 31/12/2026 |
| Séries | Pronto | Adaptadas e publicadas em 31/12/2026 |
