# Séries em Dia

App pessoal para acompanhar séries: onde parei, o que vem a seguir e quanto tempo já passei assistindo.

- Interface: GitHub Pages (`app/`)
- API e dados: Google Apps Script e planilha Google (`apps-script/`)
- Catálogo: TMDB

O histórico não fica neste repositório.

## Preparar o ambiente

1. Instale o [Node.js](https://nodejs.org) (versão LTS), o Git e o Claude Code.
2. Instale a ferramenta do Apps Script: `npm install -g @google/clasp`
3. Ative a API do Apps Script em https://script.google.com/home/usersettings
4. Entre na conta Google **pessoal**: `clasp login`
5. Crie a conta no TMDB e peça a chave de API em https://www.themoviedb.org/settings/api
6. Nesta pasta: `git init`, depois `claude`

O passo a passo do desenvolvimento, com o texto para colar em cada fase, está em [docs/plano.md](docs/plano.md).

## Propriedades do script

Cadastre em Configurações do projeto > Propriedades do script. Nunca coloque os valores no código nem na conversa.

| Chave | Valor |
|---|---|
| `PLANILHA_ID` | ID da planilha de dados |
| `TMDB_TOKEN` | Token de leitura da API do TMDB (API Read Access Token) |
| `ACESSO_TOKEN` | Código de acesso do app, gerado por `gerarAcesso()` |

## Testes

`node --test`

Para ver o app com dados fictícios, sem planilha: `node testes/apoio/servidor-local.mjs`

Os testes falham até a fase 2, quando `app/js/calculos.js` é criado. Os dados em `testes/dados/` são fictícios.

## Créditos

This product uses the TMDB API but is not endorsed or certified by TMDB.
Dados de onde assistir: JustWatch.
