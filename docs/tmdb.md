# TMDB

Base: `https://api.themoviedb.org/3`. Autenticação: cabeçalho `Authorization: Bearer <TMDB_TOKEN>`, só no Apps Script.
Sempre `language=pt-BR`.

> Nomes dos campos confirmados com uma chamada real de cada tipo em 30/12/2026.

## Chamadas

| Uso | Caminho |
|---|---|
| Buscar | `/search/tv?query=…` |
| Série | `/tv/{id}?append_to_response=aggregate_credits,content_ratings,watch/providers` |
| Temporada | `/tv/{id}/season/{n}` |
| Parecidas | `/tv/{id}/recommendations` |

`append_to_response` aceita até 20 itens. As temporadas vão nele (`season/0,season/1`) e voltam em campos com esse mesmo nome. `rent` e `buy` não vêm na resposta quando não há oferta.

## Campos usados

- **Série:** `id`, `name`, `original_name`, `first_air_date`, `genres[].name`, `origin_country[]`, `created_by[].name`, `networks[].name`, `poster_path`, `backdrop_path`, `status`, `vote_average`, `vote_count`, `seasons[]`, `next_episode_to_air`
- **Elenco:** `aggregate_credits.cast[]`: `id`, `name`, `profile_path`, `total_episode_count`, `order`
- **Classificação:** `content_ratings.results[]` com `iso_3166_1 = BR`
- **Onde assistir:** `watch/providers.results.BR`: `flatrate`, `rent`, `buy`, `link`
- **Episódio:** `season_number`, `episode_number`, `name`, `air_date`, `runtime`, `still_path`, `vote_average`, `vote_count`, `guest_stars[]`

**Não usar:** `overview` e `videos`. Descarte antes de gravar ou devolver.

## Cuidados

- Qualquer campo pode vir vazio: título em português, duração, imagem, data, elenco, classificação, streaming.
- `next_episode_to_air` traz só um episódio e pode ser nulo. "Vão estrear" usa as datas de todas as temporadas em `Episodios`.
- Temporada 0 são os especiais.
- Nota com poucos votos distorce. Ver `MIN_VOTOS` na especificação.
- Onde assistir não traz link direto para o streaming, só para a página do TMDB.
- Limite: a documentação fala em cerca de 40 chamadas por segundo e pede respeito ao erro 429. Nesse caso, espere e tente até 3 vezes.
- Imagens: `https://image.tmdb.org/t/p/{tamanho}{caminho}`. Pôster `w185` na lista e `w500` na página, imagem de episódio `w300`. Com `loading="lazy"` e largura e altura definidas.

## Obrigações de uso

- Uso gratuito só para fim não comercial.
- Em Ajustes > Créditos: logotipo aprovado do TMDB, menos destacado que o nome do app, e o aviso exato: "This product uses the TMDB API but is not endorsed or certified by TMDB."
- Ao mostrar onde assistir: "Dados de JustWatch". Sem isso o acesso pode ser cortado.
- Guardar dados por tempo limitado. Fontes de terceiros citam 6 meses; os termos não puderam ser lidos na preparação deste pacote. A atualização automática renova tudo em até 90 dias. **Leia os termos antes de publicar:** https://www.themoviedb.org/api-terms-of-use
