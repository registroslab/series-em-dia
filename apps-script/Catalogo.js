/**
 * Séries em Dia: gravação e atualização do catálogo
 *
 * Nunca altera os campos do usuário nem a aba Visualizacoes.
 */

/**
 * Rotina do gatilho diário, de madrugada. O registro leva só contagens.
 * Se nenhuma série puder ser atualizada, termina com erro para o Google avisar por e-mail.
 */
function atualizarCatalogoDiario() {
  const series = lerTabela_(abrirPlanilha_(), 'Series').linhas.filter(precisaAtualizar_);
  const contagem = atualizarSeries_(series);
  const resumo = 'Atualizadas: ' + contagem.atualizadas + '. Falhas: ' + contagem.falhas
    + '. Para o próximo dia: ' + contagem.pendentes + '.';
  console.log(resumo);
  if (contagem.falhas && !contagem.atualizadas) throw new Error('Nenhuma série foi atualizada. ' + resumo);
}

function precisaAtualizar_(serie) {
  if (serie.removida_em) return false;
  const ultima = Date.parse(serie.catalogo_em);
  if (isNaN(ultima)) return true;
  const encerrada = serie.situacao_tmdb === 'Ended' || serie.situacao_tmdb === 'Canceled';
  const dias = encerrada ? CONFIG.DIAS_ENCERRADA : CONFIG.DIAS_EM_ANDAMENTO;
  // Meio dia de folga: o gatilho não roda sempre no mesmo minuto.
  return Date.now() - ultima >= (dias - 0.5) * 24 * 60 * 60 * 1000;
}

/** Atualiza as séries recebidas, das mais antigas para as mais novas, até acabar o tempo. */
function atualizarSeries_(series) {
  const inicio = Date.now();
  const fila = series.slice().sort(function (a, b) { return a.catalogo_em < b.catalogo_em ? -1 : a.catalogo_em > b.catalogo_em ? 1 : 0; });
  const contagem = { atualizadas: 0, falhas: 0, pendentes: 0 };
  fila.forEach(function (serie) {
    if (Date.now() - inicio > CONFIG.TEMPO_MAXIMO_MS) {
      contagem.pendentes++;
      return;
    }
    try {
      atualizarSerie_(serie.serie_id);
      contagem.atualizadas++;
    } catch (erro) {
      // Uma série com problema não impede as outras.
      contagem.falhas++;
      console.warn('Falha ao atualizar a série ' + serie.serie_id + ': ' + erro.message);
    }
  });
  return contagem;
}

function atualizarSerie_(serieId) {
  const catalogo = baixarSerie_(serieId);
  comTrava_(function () { aplicarCatalogo_(abrirPlanilha_(), catalogo, false); });
}

/** Grava o que veio do TMDB. Chame sempre dentro de comTrava_. */
function aplicarCatalogo_(planilha, catalogo, adicionar) {
  const serieId = catalogo.serie.serie_id;
  const series = lerTabela_(planilha, 'Series');
  const atual = series.linhas.filter(function (serie) { return serie.serie_id === serieId; })[0];
  // A série pode ter sido removida enquanto o TMDB respondia.
  if (!adicionar && (!atual || atual.removida_em)) return;

  // A linha da série vai por último: se algo falhar antes, ela não aparece pela metade.
  aplicarEpisodios_(planilha, serieId, catalogo.episodios);
  aplicarElenco_(planilha, serieId, catalogo.elenco);

  const horario = agora_();
  if (atual) {
    // Adicionar de novo uma série removida recupera o histórico dela.
    Object.assign(atual, catalogo.serie, { catalogo_em: horario });
    if (adicionar) atual.removida_em = '';
    gravarLinhas_(series, [atual]);
  } else {
    acrescentarLinhas_(series, [Object.assign({}, catalogo.serie, {
      cor: escolherCor_(series.linhas),
      rodada_atual: 1,
      abandonada: false,
      minha_nota: '',
      streaming_assistido: catalogo.serie.onde_assistir.assinatura[0] || '',
      anotacao: '',
      adicionada_em: horario,
      catalogo_em: horario,
      removida_em: '',
    })]);
  }
}

function aplicarEpisodios_(planilha, serieId, recebidos) {
  // Resposta sem nenhum episódio não apaga o que já existe.
  if (!recebidos.length) return;
  const tabela = lerTabela_(planilha, 'Episodios');
  const existentes = new Map();
  tabela.linhas.forEach(function (e) { if (e.serie_id === serieId) existentes.set(chaveEpisodio_(e), e); });

  const novos = new Map();
  const alterados = new Map();
  const vistosAgora = new Set();
  recebidos.forEach(function (recebido) {
    const chave = chaveEpisodio_(recebido);
    vistosAgora.add(chave);
    const existente = existentes.get(chave);
    if (!existente) {
      novos.set(chave, Object.assign({}, recebido, { duracao_manual: '', minha_nota: '', comentario: '' }));
      return;
    }
    const mudou = Object.keys(recebido).some(function (campo) {
      return JSON.stringify(existente[campo]) !== JSON.stringify(recebido[campo]);
    });
    if (mudou) alterados.set(chave, Object.assign(existente, recebido));
  });

  const comHistorico = new Set(lerTabela_(planilha, 'Visualizacoes').linhas.map(chaveEpisodio_));
  const sumidos = [];
  existentes.forEach(function (episodio, chave) {
    const doUsuario = comHistorico.has(chave) || episodio.duracao_manual !== ''
      || episodio.minha_nota !== '' || episodio.comentario !== '';
    if (!vistosAgora.has(chave) && !doUsuario) sumidos.push(episodio);
  });

  gravarLinhas_(tabela, Array.from(alterados.values()));
  acrescentarLinhas_(tabela, Array.from(novos.values()));
  excluirLinhas_(tabela, sumidos);
}

function aplicarElenco_(planilha, serieId, recebidos) {
  if (!recebidos.length) return;
  const tabela = lerTabela_(planilha, 'Elenco');
  const existentes = tabela.linhas.filter(function (pessoa) { return pessoa.serie_id === serieId; });
  // Reaproveita as linhas da série; sobra é excluída e falta é acrescentada.
  const regravados = recebidos.slice(0, existentes.length).map(function (pessoa, i) {
    return Object.assign({}, pessoa, { _linha: existentes[i]._linha });
  });
  gravarLinhas_(tabela, regravados);
  acrescentarLinhas_(tabela, recebidos.slice(existentes.length));
  excluirLinhas_(tabela, existentes.slice(recebidos.length));
}

/** A cor menos usada entre as séries da lista; no empate, a primeira da paleta. */
function escolherCor_(series) {
  const usos = CONFIG.CORES.map(function (cor) {
    return series.filter(function (serie) { return !serie.removida_em && serie.cor === cor; }).length;
  });
  return CONFIG.CORES[usos.indexOf(Math.min.apply(null, usos))];
}
