// Efeito de cada ação sobre os dados do aparelho. Funções puras.
// O que aparece na tela é sempre: última cópia do servidor + ações que ainda estão na fila.

const chaveVista = (v) => `${v.serie_id}-${v.temporada}-${v.episodio}-${v.rodada}`;

const EFEITOS = {
  marcar(dados, { itens }, criadoEm) {
    const ativas = new Set(dados.visualizacoes.map(chaveVista));
    const novas = itens.filter((item) => !ativas.has(chaveVista(item))).map((item) => ({ ...item, criado_em: criadoEm }));
    return { ...dados, visualizacoes: [...dados.visualizacoes, ...novas] };
  },
  desmarcar(dados, { ids }) {
    return { ...dados, visualizacoes: dados.visualizacoes.filter((v) => !ids.includes(v.id)) };
  },
  mudarData(dados, { id, data_assistido: data }) {
    return { ...dados, visualizacoes: dados.visualizacoes.map((v) => (v.id === id ? { ...v, data_assistido: data } : v)) };
  },
  novaRodada(dados, { serie_id: serieId, rodada, itens }, criadaEm) {
    const comRodada = mudarSerie(dados, serieId, (s) => ({ rodada_atual: Math.max(rodada, s.rodada_atual) }));
    return EFEITOS.marcar(comRodada, { itens }, criadaEm);
  },
  desfazerRodada(dados, { serie_id: serieId, rodada }) {
    const comRodada = mudarSerie(dados, serieId, (s) => ({ rodada_atual: Math.min(rodada - 1, s.rodada_atual) }));
    return { ...comRodada, visualizacoes: dados.visualizacoes.filter((v) => v.serie_id !== serieId || v.rodada !== rodada) };
  },
  salvarSerie(dados, { serie_id: serieId, ...campos }) {
    return mudarSerie(dados, serieId, () => campos);
  },
  salvarEpisodio(dados, { serie_id: serieId, temporada, episodio, ...campos }) {
    const ehEle = (e) => e.serie_id === serieId && e.temporada === temporada && e.episodio === episodio;
    return { ...dados, episodios: dados.episodios.map((e) => (ehEle(e) ? { ...e, ...campos } : e)) };
  },
  removerSerie(dados, { serie_id: serieId }) {
    return semSerie(dados, serieId);
  },
};

function mudarSerie(dados, serieId, funcao) {
  return { ...dados, series: dados.series.map((s) => (s.serie_id === serieId ? { ...s, ...funcao(s) } : s)) };
}

function semSerie(dados, serieId) {
  const outras = (linhas) => linhas.filter((linha) => linha.serie_id !== serieId);
  return {
    ...dados,
    series: outras(dados.series),
    episodios: outras(dados.episodios),
    elenco: outras(dados.elenco),
    visualizacoes: outras(dados.visualizacoes),
  };
}

/** Junta a resposta de `adicionar`, que traz também o histórico de uma série que já esteve na lista. */
export function incorporarSerie(dados, nova) {
  const base = semSerie(dados, nova.serie.serie_id);
  return {
    ...base,
    series: [...base.series, nova.serie],
    episodios: [...base.episodios, ...nova.episodios],
    elenco: [...base.elenco, ...nova.elenco],
    visualizacoes: [...base.visualizacoes, ...nova.visualizacoes],
  };
}

/** Aplicar duas vezes a mesma ação tem o mesmo efeito de aplicar uma. */
export function aplicarAcao(dados, { acao, dados: pedido, criada_em: criadaEm }) {
  return EFEITOS[acao](dados, pedido, criadaEm);
}

/**
 * Se o episódio já estava marcado (por outro aparelho), o servidor devolve o id que já existia.
 * Devolve o mapa id do aparelho → id do servidor, só com os que mudaram.
 */
export function idsTrocados({ acao, dados: pedido }, resposta) {
  if (acao !== 'marcar' && acao !== 'novaRodada') return new Map();
  return new Map(pedido.itens.map((item, i) => [item.id, resposta.ids[i]]).filter(([meu, dele]) => dele && dele !== meu));
}

export function trocarIds(acao, trocas) {
  if (!trocas.size) return acao;
  const trocar = (id) => trocas.get(id) ?? id;
  const { itens, ids, id } = acao.dados;
  const novos = { ...acao.dados };
  if (itens) novos.itens = itens.map((item) => ({ ...item, id: trocar(item.id) }));
  if (ids) novos.ids = ids.map(trocar);
  if (id) novos.id = trocar(id);
  return { ...acao, dados: novos };
}

/** Converte os dados da API para o formato de calculos.js: elenco como lista de nomes dentro da série. */
export function paraCalculos(dados, hoje) {
  const elenco = new Map();
  for (const pessoa of [...dados.elenco].sort((a, b) => a.ordem - b.ordem)) {
    if (!elenco.has(pessoa.serie_id)) elenco.set(pessoa.serie_id, []);
    elenco.get(pessoa.serie_id).push(pessoa.nome);
  }
  return {
    hoje,
    series: dados.series.map((serie) => ({ ...serie, elenco: elenco.get(serie.serie_id) ?? [] })),
    episodios: dados.episodios,
    visualizacoes: dados.visualizacoes,
  };
}

/** Data de hoje em AAAA-MM-DD, no fuso de Fortaleza, seja qual for o fuso do aparelho. */
export function dataDeHoje(agora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(agora);
  const parte = (tipo) => partes.find((p) => p.type === tipo).value;
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}
