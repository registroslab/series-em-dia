# Design

Visual próprio e pessoal. **Não usar** paleta, cabeçalho ou logotipo de nenhuma empresa.
Referência: imagens em `telas/` (base de 390 × 844).

## Cores

| Uso | Valor |
|---|---|
| Fundo | `#D5E1EA` |
| Texto, barras, botão principal, abas | `#10233A` |
| Texto secundário | `#34495E` |
| Linhas | `#8DA3B5` |
| Contorno de episódio não visto | `#6F879B` |
| Ano anterior nos gráficos | `#557B9E` |
| Destaque de seleção no gráfico | `#BFD0DD` |
| Aba inativa | `#B4C6D6` |
| Chamada da retrospectiva | `#B3301A` |

**Cores de série** (texto branco por cima): `#B3301A` `#0B5FB0` `#6B2FA0` `#00665A` `#7A4E00` `#8E1F5B` `#9A3B12` `#2F4A6B` `#4A3A8C`.
Gravada ao adicionar, a menos usada até então. A cor é da série e não muda com filtro ou ordem.

**Escala de notas:** até 6,9 `#F2F6F9` · 7,0 `#B5CADB` · 7,5 `#80A4C1` · 8,0 `#3F6E96` · 8,5 ou mais `#10233A`. Texto escuro nas três primeiras, branco nas outras.

**Retrospectiva**, na ordem: `#0B5FB0`, cor da série vencedora, `#6B2FA0`, `#00665A`, `#8E1F5B`, `#7A4E00`, `#B3301A`, `#10233A`.

Só tema claro na primeira versão.

## Letra

Archivo, do Google Fonts, com eixos de peso e largura. Reserva: `system-ui, sans-serif`.

| Uso | Tamanho, peso, largura |
|---|---|
| Título da tela | 46 px, 850, 80% |
| Número principal | 104 px, 850, 75% |
| Título de seção | 20 px, 800 |
| Nome da série | 17 a 18 px, 750 |
| Texto | 15 a 17 px, 400 a 650 |
| Mínimo | 12 px, só em rótulo de gráfico |

## Forma

- Margem lateral de 20 px. Seções separadas por linha de 2 px, sem cartões nem sombras.
- Cantos de 4 px. Quadradinhos de episódio com canto reto.
- Barras de baixo: 58 px mais a área segura do aparelho (`env(safe-area-inset-bottom)`).
- Pôster real no lugar dos blocos coloridos do protótipo. Sem imagem: bloco na cor da série com o nome.
- Ícones em SVG. Sem emoji.
- No computador: conteúdo aproveita a largura. Mapa em 2 ou 3 colunas e Resumo em grade, com as abas no topo.

## Nome

"Séries em Dia", com acento, em tudo que aparece na tela. No ícone do celular, o mesmo nome. Em endereço, pasta e chave: `series-em-dia`.

## Ícone

TV antiga com antena em V e um visto dentro, em par com o ícone do app Casa em Dia e o do Família em Dia (mesmo traço, cor diferente). Aprovado: não redesenhar.

- Fundo verde `#A3BA97`, traço `#292B27`, espessura 34 numa base de 512, pontas arredondadas.
- Arquivos prontos em `app/icones/`; o original é `icone.svg`. `app/manifest.webmanifest` já aponta para eles.
- `icone.svg`, `favicon-32.png`, `icone-192.png` e `icone-512.png` têm cantos arredondados (raio 112 na base de 512). `apple-touch-icon.png` e `icone-android-512.png` são quadrados e sem transparência: o celular arredonda sozinho.
- `icone-android-512.png` tem margem maior, porque o Android pode cortar em círculo.

No `<head>` do `index.html`:

```html
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icones/icone.svg" type="image/svg+xml">
<link rel="icon" href="icones/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="icones/apple-touch-icon.png">
<meta name="apple-mobile-web-app-title" content="Séries em Dia">
<meta name="theme-color" content="#D5E1EA">
```

## Textos

Diretos, em segunda pessoa: "Onde eu parei", "Para zerar a lista", "Nenhuma série parada."
Erro diz o que houve e o que fazer: "Sem conexão. Suas marcações serão enviadas quando a internet voltar."
