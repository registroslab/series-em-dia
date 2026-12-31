/**
 * Séries em Dia: ações da API
 *
 * Repetir qualquer ação tem o mesmo efeito de fazê-la uma vez só.
 */

function acoes_() {
  return {
    carregar: acaoCarregar_,
    buscar: acaoBuscar_,
    adicionar: acaoAdicionar_,
    marcar: acaoMarcar_,
    desmarcar: acaoDesmarcar_,
    mudarData: acaoMudarData_,
    novaRodada: acaoNovaRodada_,
    desfazerRodada: acaoDesfazerRodada_,
    salvarSerie: acaoSalvarSerie_,
    salvarEpisodio: acaoSalvarEpisodio_,
    removerSerie: acaoRemoverSerie_,
    parecidas: acaoParecidas_,
    atualizarCatalogo: acaoAtualizarCatalogo_,
  };
}

function acaoCarregar_() {
  const planilha = abrirPlanilha_();
  const series = lerTabela_(planilha, 'Series').linhas.filter(function (serie) { return !serie.removida_em; });
  const naLista = new Set(series.map(function (serie) { return serie.serie_id; }));
  const daLista = function (linha) { return naLista.has(linha.serie_id); };
  return {
    series: series.map(limpar_),
    episodios: lerTabela_(planilha, 'Episodios').linhas.filter(daLista).map(limpar_),
    elenco: lerTabela_(planilha, 'Elenco').linhas.filter(daLista).map(limpar_),
    visualizacoes: lerTabela_(planilha, 'Visualizacoes').linhas
      .filter(function (v) { return daLista(v) && !v.removido_em; }).map(limpar_),
    horario: agora_(),
  };
}

function acaoBuscar_(dados) {
  const texto = exigirTexto_(dados.texto, 'texto').trim();
  if (texto.length < 2) throw invalido_('Digite pelo menos 2 letras.');
  const resposta = chamarTmdb_('/search/tv', { query: texto });
  return { resultados: lista_(resposta.results).slice(0, CONFIG.MAX_RESULTADOS).map(converterResultado_) };
}

function acaoParecidas_(dados) {
  const resposta = chamarTmdb_('/tv/' + exigirSerieId_(dados.serie_id) + '/recommendations');
  return { resultados: lista_(resposta.results).slice(0, CONFIG.MAX_RESULTADOS).map(converterResultado_) };
}

function acaoAdicionar_(dados) {
  const serieId = exigirSerieId_(dados.serie_id);
  const planilha = abrirPlanilha_();
  const existente = lerTabela_(planilha, 'Series').linhas
    .filter(function (serie) { return serie.serie_id === serieId && !serie.removida_em; })[0];
  if (existente) return serieCompleta_(planilha, serieId);
  // A consulta ao TMDB fica fora da trava, para não segurar outras gravações.
  const catalogo = baixarSerie_(serieId);
  return comTrava_(function () {
    aplicarCatalogo_(planilha, catalogo, true);
    SpreadsheetApp.flush();
    return serieCompleta_(planilha, serieId);
  });
}

function acaoMarcar_(dados) {
  const itens = exigirItens_(dados.itens, 1).map(exigirVisualizacao_);
  return comTrava_(function () {
    const planilha = abrirPlanilha_();
    const series = lerTabela_(planilha, 'Series');
    itens.forEach(function (item) {
      if (item.rodada > acharSerie_(series, item.serie_id).rodada_atual) {
        throw invalido_('Essa rodada ainda não foi aberta.');
      }
    });
    return { ids: gravarVisualizacoes_(planilha, itens) };
  });
}

/**
 * Grava as visualizações novas e devolve, na ordem dos itens, o id que vale para cada um.
 * Se o episódio já estava marcado na rodada com outro id, devolve o que já existia.
 * Um id já desmarcado não volta a valer: reenvio atrasado não desfaz o "desmarcar".
 */
function gravarVisualizacoes_(planilha, itens) {
  if (!itens.length) return [];
  const hoje = hoje_();
  const episodios = new Map();
  lerTabela_(planilha, 'Episodios').linhas.forEach(function (e) { episodios.set(chaveEpisodio_(e), e); });
  const tabela = lerTabela_(planilha, 'Visualizacoes');
  const porId = new Map();
  const ativas = new Map();
  tabela.linhas.forEach(function (v) {
    porId.set(v.id, v);
    if (!v.removido_em) ativas.set(chaveVisualizacao_(v), v);
  });

  const novas = [];
  const ids = itens.map(function (item) {
    const chave = chaveVisualizacao_(item);
    const mesmoId = porId.get(item.id);
    if (mesmoId) {
      if (chaveVisualizacao_(mesmoId) !== chave) throw invalido_('Esse identificador já pertence a outra visualização.');
      return mesmoId.id;
    }
    if (ativas.has(chave)) return ativas.get(chave).id;
    const episodio = episodios.get(chaveEpisodio_(item));
    if (!episodio) throw new ErroApi('NAO_ENCONTRADO', 'Episódio não encontrado.');
    if (!episodio.data_exibicao || episodio.data_exibicao > hoje) throw invalido_('Esse episódio ainda não foi exibido.');
    const nova = Object.assign({}, item, { criado_em: agora_(), removido_em: '' });
    novas.push(nova);
    porId.set(nova.id, nova);
    ativas.set(chave, nova);
    return nova.id;
  });
  acrescentarLinhas_(tabela, novas);
  return ids;
}

function acaoDesmarcar_(dados) {
  const pedidos = new Set(exigirItens_(dados.ids, 1).map(exigirUuid_));
  return comTrava_(function () {
    const tabela = lerTabela_(abrirPlanilha_(), 'Visualizacoes');
    const achadas = tabela.linhas.filter(function (v) { return pedidos.has(v.id); });
    removerVisualizacoes_(tabela, achadas);
    return { ids: achadas.map(function (v) { return v.id; }) };
  });
}

/** Nunca apaga: só preenche removido_em. */
function removerVisualizacoes_(tabela, visualizacoes) {
  const ativas = visualizacoes.filter(function (v) { return !v.removido_em; });
  const horario = agora_();
  ativas.forEach(function (v) { v.removido_em = horario; });
  gravarLinhas_(tabela, ativas);
}

function acaoMudarData_(dados) {
  const id = exigirUuid_(dados.id);
  const data = exigirDataAssistido_(dados.data_assistido);
  return comTrava_(function () {
    const tabela = lerTabela_(abrirPlanilha_(), 'Visualizacoes');
    const visualizacao = tabela.linhas.filter(function (v) { return v.id === id && !v.removido_em; })[0];
    if (!visualizacao) throw new ErroApi('NAO_ENCONTRADO', 'Visualização não encontrada.');
    visualizacao.data_assistido = data;
    gravarLinhas_(tabela, [visualizacao]);
    return { visualizacao: limpar_(visualizacao) };
  });
}

function acaoNovaRodada_(dados) {
  const serieId = exigirSerieId_(dados.serie_id);
  const rodada = exigirInteiro_(dados.rodada, 2, 999, 'rodada');
  const itens = exigirItens_(dados.itens === undefined ? [] : dados.itens, 0).map(exigirVisualizacao_);
  itens.forEach(function (item) {
    if (item.serie_id !== serieId || item.rodada !== rodada) throw invalido_('Os itens não são dessa série e rodada.');
  });
  return comTrava_(function () {
    const planilha = abrirPlanilha_();
    const series = lerTabela_(planilha, 'Series');
    const serie = acharSerie_(series, serieId);
    if (rodada !== serie.rodada_atual && rodada !== serie.rodada_atual + 1) throw invalido_('Rodada fora de sequência.');
    // A rodada avança por último: se algo falhar antes, repetir o pedido completa o que faltou.
    const ids = gravarVisualizacoes_(planilha, itens);
    if (serie.rodada_atual !== rodada) {
      serie.rodada_atual = rodada;
      gravarLinhas_(series, [serie]);
    }
    return { serie: limpar_(serie), ids: ids };
  });
}

function acaoDesfazerRodada_(dados) {
  const serieId = exigirSerieId_(dados.serie_id);
  const rodada = exigirInteiro_(dados.rodada, 2, 999, 'rodada');
  return comTrava_(function () {
    const planilha = abrirPlanilha_();
    const series = lerTabela_(planilha, 'Series');
    const serie = acharSerie_(series, serieId);
    const tabela = lerTabela_(planilha, 'Visualizacoes');
    const daSerie = tabela.linhas.filter(function (v) { return v.serie_id === serieId; });
    if (rodada === serie.rodada_atual) {
      removerVisualizacoes_(tabela, daSerie.filter(function (v) { return v.rodada === rodada; }));
      serie.rodada_atual = rodada - 1;
      gravarLinhas_(series, [serie]);
    } else if (rodada !== serie.rodada_atual + 1) {
      // Atual + 1 é a repetição de um pedido que já deu certo.
      throw invalido_('Só dá para desfazer a rodada atual.');
    }
    return {
      serie: limpar_(serie),
      visualizacoes: daSerie.filter(function (v) { return !v.removido_em; }).map(limpar_),
    };
  });
}

function acaoSalvarSerie_(dados) {
  const serieId = exigirSerieId_(dados.serie_id);
  const campos = exigirCampos_(dados, ['serie_id'], {
    abandonada: function (valor) {
      if (typeof valor !== 'boolean') throw invalido_('Valor inválido em abandonada.');
      return valor;
    },
    minha_nota: exigirNota_,
    streaming_assistido: function (valor) { return exigirTexto_(valor, 'streaming_assistido').trim(); },
    anotacao: function (valor) { return exigirTexto_(valor, 'anotacao'); },
  });
  return comTrava_(function () {
    const series = lerTabela_(abrirPlanilha_(), 'Series');
    const serie = Object.assign(acharSerie_(series, serieId), campos);
    gravarLinhas_(series, [serie]);
    return { serie: limpar_(serie) };
  });
}

function acaoSalvarEpisodio_(dados) {
  const chave = chaveEpisodio_({
    serie_id: exigirSerieId_(dados.serie_id),
    temporada: exigirInteiro_(dados.temporada, 0, 9999, 'temporada'),
    episodio: exigirInteiro_(dados.episodio, 0, 99999, 'episodio'),
  });
  const campos = exigirCampos_(dados, ['serie_id', 'temporada', 'episodio'], {
    duracao_manual: function (valor) { return valor === '' ? '' : exigirInteiro_(valor, 1, 1440, 'duracao_manual'); },
    minha_nota: exigirNota_,
    comentario: function (valor) { return exigirTexto_(valor, 'comentario'); },
  });
  return comTrava_(function () {
    const planilha = abrirPlanilha_();
    acharSerie_(lerTabela_(planilha, 'Series'), dados.serie_id);
    const tabela = lerTabela_(planilha, 'Episodios');
    const episodio = tabela.linhas.filter(function (e) { return chaveEpisodio_(e) === chave; })[0];
    if (!episodio) throw new ErroApi('NAO_ENCONTRADO', 'Episódio não encontrado.');
    Object.assign(episodio, campos);
    gravarLinhas_(tabela, [episodio]);
    return { episodio: limpar_(episodio) };
  });
}

function acaoRemoverSerie_(dados) {
  const serieId = exigirSerieId_(dados.serie_id);
  return comTrava_(function () {
    const series = lerTabela_(abrirPlanilha_(), 'Series');
    const serie = series.linhas.filter(function (s) { return s.serie_id === serieId; })[0];
    if (!serie) throw new ErroApi('NAO_ENCONTRADO', 'Essa série não está na sua lista.');
    if (!serie.removida_em) {
      serie.removida_em = agora_();
      gravarLinhas_(series, [serie]);
    }
    return { serie_id: serieId };
  });
}

function acaoAtualizarCatalogo_(dados) {
  const series = lerTabela_(abrirPlanilha_(), 'Series');
  if (dados.serie_id !== undefined && dados.serie_id !== '') {
    const serie = acharSerie_(series, exigirSerieId_(dados.serie_id));
    // Pedido de uma série só: o erro chega ao usuário em vez de virar contagem.
    atualizarSerie_(serie.serie_id);
    return { atualizadas: 1, falhas: 0, pendentes: 0 };
  }
  return atualizarSeries_(series.linhas.filter(function (serie) { return !serie.removida_em; }));
}

function serieCompleta_(planilha, serieId) {
  const daSerie = function (linha) { return linha.serie_id === serieId; };
  return {
    serie: limpar_(lerTabela_(planilha, 'Series').linhas.filter(daSerie)[0]),
    episodios: lerTabela_(planilha, 'Episodios').linhas.filter(daSerie).map(limpar_),
    elenco: lerTabela_(planilha, 'Elenco').linhas.filter(daSerie).map(limpar_),
    visualizacoes: lerTabela_(planilha, 'Visualizacoes').linhas
      .filter(function (v) { return daSerie(v) && !v.removido_em; }).map(limpar_),
  };
}

function acharSerie_(tabela, serieId) {
  const serie = tabela.linhas.filter(function (s) { return s.serie_id === serieId && !s.removida_em; })[0];
  if (!serie) throw new ErroApi('NAO_ENCONTRADO', 'Essa série não está na sua lista.');
  return serie;
}

/** Tira os campos de controle que não interessam ao aparelho. */
function limpar_(linha) {
  const copia = Object.assign({}, linha);
  delete copia._linha;
  delete copia.removida_em;
  delete copia.removido_em;
  return copia;
}

function chaveEpisodio_(item) {
  return item.serie_id + '-' + item.temporada + '-' + item.episodio;
}

function chaveVisualizacao_(item) {
  return chaveEpisodio_(item) + '-' + item.rodada;
}
