/**
 * Séries em Dia: consultas ao TMDB
 *
 * Campos confirmados com chamadas reais em 2026-12-30. Só passam adiante os campos
 * listados aqui: sinopse e trailer nunca são guardados nem devolvidos.
 */

function chamarTmdb_(caminho, parametros) {
  const token = propriedade_(CONFIG.PROPRIEDADES.TMDB);
  if (!token) throw new Error('Falta a propriedade ' + CONFIG.PROPRIEDADES.TMDB + '.');
  const todos = Object.assign({ language: CONFIG.TMDB.IDIOMA }, parametros || {});
  const url = CONFIG.TMDB.URL_BASE + caminho + '?' + Object.keys(todos)
    .map(function (chave) { return chave + '=' + encodeURIComponent(todos[chave]); }).join('&');

  for (let tentativa = 1; tentativa <= CONFIG.TMDB.TENTATIVAS; tentativa++) {
    let codigo = 0;
    let resposta = null;
    try {
      resposta = UrlFetchApp.fetch(url, {
        headers: { Authorization: 'Bearer ' + token },
        muteHttpExceptions: true,
      });
      codigo = resposta.getResponseCode();
    } catch (erro) {
      console.warn('Falha de rede ao consultar o TMDB em ' + caminho + '.');
    }
    if (codigo === 200) return JSON.parse(resposta.getContentText());
    if (codigo === 404) throw new ErroApi('NAO_ENCONTRADO', 'O TMDB não encontrou essa série.');
    if (codigo === 401) throw new ErroApi('TMDB_INDISPONIVEL', 'O TMDB recusou a chave. Confira a configuração do servidor.');
    console.warn('O TMDB respondeu ' + codigo + ' em ' + caminho + ', tentativa ' + tentativa + '.');
    if (tentativa < CONFIG.TMDB.TENTATIVAS) Utilities.sleep(1000 * tentativa);
  }
  throw new ErroApi('TMDB_INDISPONIVEL', 'O TMDB não respondeu. Tente de novo em alguns minutos.');
}

/** Baixa série, elenco e todos os episódios, já no formato da planilha. */
function baixarSerie_(serieId) {
  const bruto = chamarTmdb_('/tv/' + serieId, {
    append_to_response: 'aggregate_credits,content_ratings,watch/providers',
  });
  const numeros = lista_(bruto.seasons).map(function (temporada) { return temporada.season_number; });
  const episodios = [];
  for (let i = 0; i < numeros.length; i += CONFIG.TMDB.MAX_ANEXOS) {
    const parte = numeros.slice(i, i + CONFIG.TMDB.MAX_ANEXOS);
    const anexos = chamarTmdb_('/tv/' + serieId, {
      append_to_response: parte.map(function (numero) { return 'season/' + numero; }).join(','),
    });
    parte.forEach(function (numero) {
      const temporada = anexos['season/' + numero] || chamarTmdb_('/tv/' + serieId + '/season/' + numero);
      lista_(temporada.episodes).forEach(function (episodio) {
        episodios.push(converterEpisodio_(serieId, numero, episodio));
      });
    });
  }
  return { serie: converterSerie_(bruto), elenco: converterElenco_(serieId, bruto), episodios: episodios };
}

function converterSerie_(bruto) {
  const classificacao = lista_((bruto.content_ratings || {}).results)
    .filter(function (item) { return item.iso_3166_1 === CONFIG.TMDB.PAIS; })[0];
  const ofertas = (((bruto['watch/providers'] || {}).results || {})[CONFIG.TMDB.PAIS]) || {};
  return {
    serie_id: bruto.id,
    nome: bruto.name || bruto.original_name || '',
    nome_original: bruto.original_name || '',
    ano_estreia: ano_(bruto.first_air_date),
    generos: nomes_(bruto.genres, 'name'),
    paises: lista_(bruto.origin_country),
    criadores: nomes_(bruto.created_by, 'name'),
    emissoras: nomes_(bruto.networks, 'name'),
    poster: bruto.poster_path || '',
    fundo: bruto.backdrop_path || '',
    situacao_tmdb: bruto.status || '',
    nota_tmdb: numeroOuVazio_(bruto.vote_average),
    votos_tmdb: numeroOuVazio_(bruto.vote_count),
    classificacao: classificacao ? classificacao.rating || '' : '',
    onde_assistir: {
      assinatura: nomes_(ofertas.flatrate, 'provider_name'),
      aluguel: nomes_(ofertas.rent, 'provider_name'),
      compra: nomes_(ofertas.buy, 'provider_name'),
      link: ofertas.link || '',
    },
  };
}

function converterElenco_(serieId, bruto) {
  return lista_((bruto.aggregate_credits || {}).cast).slice()
    .sort(function (a, b) { return a.order - b.order; })
    .slice(0, CONFIG.MAX_ELENCO)
    .map(function (pessoa) {
      return {
        serie_id: serieId,
        pessoa_id: pessoa.id,
        nome: pessoa.name || '',
        foto: pessoa.profile_path || '',
        episodios: numeroOuVazio_(pessoa.total_episode_count),
        ordem: numeroOuVazio_(pessoa.order),
      };
    });
}

function converterEpisodio_(serieId, temporada, bruto) {
  return {
    serie_id: serieId,
    temporada: temporada,
    episodio: bruto.episode_number,
    titulo: bruto.name || '',
    data_exibicao: bruto.air_date || '',
    // Duração zero é o mesmo que desconhecida.
    duracao_tmdb: bruto.runtime || '',
    imagem: bruto.still_path || '',
    nota_tmdb: numeroOuVazio_(bruto.vote_average),
    votos_tmdb: numeroOuVazio_(bruto.vote_count),
    convidados: nomes_(bruto.guest_stars, 'name').slice(0, CONFIG.MAX_CONVIDADOS),
  };
}

function converterResultado_(bruto) {
  return {
    serie_id: bruto.id,
    nome: bruto.name || bruto.original_name || '',
    nome_original: bruto.original_name || '',
    ano_estreia: ano_(bruto.first_air_date),
    paises: lista_(bruto.origin_country),
    poster: bruto.poster_path || '',
  };
}

function lista_(valor) {
  return Array.isArray(valor) ? valor : [];
}

function nomes_(itens, campo) {
  return lista_(itens).map(function (item) { return item[campo]; }).filter(Boolean);
}

function numeroOuVazio_(valor) {
  return typeof valor === 'number' ? valor : '';
}

function ano_(data) {
  return data ? Number(String(data).slice(0, 4)) : '';
}
