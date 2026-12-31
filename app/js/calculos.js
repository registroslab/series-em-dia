// Contas do painel (seção 5 de docs/especificacao.md). Funções puras: não tocam na tela, na rede nem no relógio.
//
// Todas recebem `dados`: { hoje, series, episodios, visualizacoes }, com `hoje` em AAAA-MM-DD (fuso America/Fortaleza)
// e o elenco como lista de nomes dentro da série. Tempos sempre em minutos; arredondar só ao mostrar.
// Nos mapas por nome (por_serie, por_genero...), a ordem das chaves não é garantida: um nome como "1923" vai
// para o começo do objeto. Para exibir, use `ordenarMapa`.

export const CONFIG = {
  MIN_VOTOS: 10,
  DIAS_RITMO: 90,
  DIAS_PARADA: 30,
  TAMANHO_TOP: 10,
  // Menor nota de cada faixa de cor do quadro, depois da primeira ("até 6,9").
  FAIXAS_NOTA: [7, 7.5, 8, 8.5],
};

export const SITUACAO = {
  ABANDONADA: 'abandonada',
  QUERO_VER: 'quero_ver',
  ASSISTINDO: 'assistindo',
  EM_DIA: 'em_dia',
  COMPLETA: 'completa',
};

const NAO_INFORMADO = 'Não informado';
const SITUACOES_FINAIS = ['Ended', 'Canceled'];

// ---------- Funções públicas ----------

/** Todos os números do Resumo, no formato de testes/dados/esperado.json. */
export function calcularResumo(dados) {
  const base = preparar(dados);
  const { hoje, vistas } = base;
  const anoAtual = Number(hoje.slice(0, 4));
  const anoAnterior = anoAtual - 1;
  const mesDia = hoje.slice(4);
  const ateHoje = (ano) => somar(vistas.filter((v) => doAno(v, ano) && v.data.slice(4) <= mesDia));
  const minutosAtual = ateHoje(anoAtual);
  const minutosAnterior = ateHoje(anoAnterior);

  const periodo = {};
  for (const ano of [anoAtual, anoAnterior]) {
    const doPeriodo = vistas.filter((v) => doAno(v, ano));
    if (doPeriodo.length) periodo[ano] = resumirPeriodo(doPeriodo);
  }
  periodo.tudo = resumirPeriodo(vistas);

  return {
    total: {
      minutos: somar(vistas),
      minutos_revendo: somar(vistas.filter((v) => v.rodada > 1)),
      minutos_sem_data: somar(vistas.filter((v) => !v.data)),
      visualizacoes: vistas.length,
      episodios_diferentes: new Set(vistas.map((v) => v.chave)).size,
      series_completas: base.series.filter((s) => s.situacao === SITUACAO.COMPLETA || s.rodada > 1).length,
    },
    comparacao: {
      [`minutos_${anoAtual}`]: minutosAtual,
      [`minutos_${anoAnterior}_mesmo_periodo`]: minutosAnterior,
      // Sem base de comparação não há porcentagem.
      variacao_pct: minutosAnterior ? Math.round((minutosAtual / minutosAnterior - 1) * 100) : null,
    },
    por_mes: {
      [anoAnterior]: somarPorMes(vistas, anoAnterior),
      [anoAtual]: somarPorMes(vistas, anoAtual),
    },
    periodo,
    top10: melhoresEpisodios(vistas).slice(0, CONFIG.TAMANHO_TOP).map(paraTop),
    paradas: listarParadas(base),
    zerar_lista: calcularZerarLista(base),
  };
}

/**
 * Situação e próximo episódio de cada série, na ordem recebida.
 * `vistos`, `exibidos` e `faltam` são da rodada atual e não contam especiais.
 */
export function analisarSeries(dados) {
  return preparar(dados).series.map((s) => ({
    serie_id: s.serie_id,
    situacao: s.situacao,
    vistos: s.vistos,
    exibidos: s.exibidos,
    faltam: s.pendentes.length,
    proximo: s.pendentes.length ? paraCodigo(s.pendentes[0]) : null,
    ultima_data: s.ultimaData,
  }));
}

/**
 * Mapa: cada série com o estado de cada episódio na rodada atual, última vista primeiro.
 * Estados: visto, proximo, nao_visto e futuro (sem data ou ainda não exibido). Não traz especiais.
 */
export function montarMapa(dados) {
  return preparar(dados).series
    .sort((a, b) => compararTexto(b.ultimaData, a.ultimaData)
      // No mesmo dia, vale a marcada por último; sem nada visto, a adicionada por último.
      || compararTexto(b.ultimoRegistro, a.ultimoRegistro)
      || compararTexto(b.adicionadaEm, a.adicionadaEm)
      || a.serie_id - b.serie_id)
    .map((s) => ({
      serie_id: s.serie_id,
      nome: s.nome,
      situacao: s.situacao,
      parada: estaParada(s, dados.hoje),
      rodada: s.rodada,
      exibidos: s.exibidos,
      faltam: s.pendentes.length,
      proximo: s.pendentes.length ? paraCodigo(s.pendentes[0]) : null,
      minutos_proximo: s.pendentes.length ? duracaoPropria(s.pendentes[0]) || s.mediana : 0,
      temporadas: agruparTemporadas(s, dados.hoje).filter((t) => t.temporada > 0),
    }));
}

/** Página da série. Diferente do Mapa, traz os especiais (temporada 0). Devolve null se a série não está na lista. */
export function detalharSerie(dados, serieId) {
  const s = preparar(dados).series.find((serie) => serie.serie_id === serieId);
  if (!s) return null;
  const datas = s.vistas.map((v) => v.data).filter(Boolean).sort();
  const regulares = s.episodios.filter((e) => e.temporada > 0);
  return {
    serie_id: s.serie_id,
    nome: s.nome,
    situacao: s.situacao,
    rodada: s.rodada,
    vistos: s.vistos,
    exibidos: s.exibidos,
    total_temporadas: new Set(regulares.map((e) => e.temporada)).size,
    total_episodios: regulares.length,
    // A rodada em andamento só conta como mais uma vez depois de terminada.
    vezes: s.exibidos && !s.pendentes.length ? s.rodada : s.rodada - 1,
    minutos_vistos: somar(s.vistas),
    minutos_faltam: s.pendentes.reduce((total, e) => total + (duracaoPropria(e) || s.mediana), 0),
    primeira_data: datas[0] ?? '',
    ultima_data: s.ultimaData,
    vistas_da_rodada: s.vistas.filter((v) => v.rodada === s.rodada).map(paraVista),
    temporadas: agruparTemporadas(s, dados.hoje),
  };
}

/** Página do episódio. Devolve null se ele não existe na lista. */
export function detalharEpisodio(dados, codigo) {
  const s = preparar(dados).series.find((serie) => serie.serie_id === codigo.serie_id);
  const chave = chaveDe(codigo);
  const episodio = s?.episodios.find((e) => chaveDe(e) === chave);
  if (!episodio) return null;
  return {
    serie: s.nome,
    rodada: s.rodada,
    exibido: foiExibido(episodio, dados.hoje),
    visto_na_rodada: s.daRodada.has(chave),
    minutos: duracaoPropria(episodio),
    vistas: s.vistas.filter((v) => v.chave === chave).sort((a, b) => a.rodada - b.rodada).map(paraVista),
  };
}

/** "Para assistir agora": o próximo episódio de cada série em Assistindo, última vista primeiro. */
export function proximosEpisodios(dados) {
  return analisarSeries(dados)
    .filter((s) => s.situacao === SITUACAO.ASSISTINDO)
    .sort((a, b) => compararTexto(b.ultima_data, a.ultima_data) || a.serie_id - b.serie_id)
    .map((s) => ({ serie_id: s.serie_id, ...s.proximo, faltam: s.faltam }));
}

/** "Vão estrear": episódios com data futura das séries da lista, sem as abandonadas. */
export function listarEstreias(dados) {
  const base = preparar(dados);
  return base.series
    .filter((s) => s.situacao !== SITUACAO.ABANDONADA)
    .flatMap((s) => s.episodios)
    .filter((e) => e.data_exibicao > base.hoje)
    .sort((a, b) => compararTexto(a.data_exibicao, b.data_exibicao) || compararEpisodio(a, b))
    .map((e) => ({
      serie_id: e.serie_id,
      ...paraCodigo(e),
      data_exibicao: e.data_exibicao,
      dias: diasEntre(base.hoje, e.data_exibicao),
    }));
}

/**
 * Dados das telas da retrospectiva. Bloco nulo significa tela pulada.
 * Devolve null quando não há nada com data no ano.
 */
export function calcularRetrospectiva(dados, ano) {
  const vistas = preparar(dados).vistas.filter((v) => doAno(v, ano));
  if (!vistas.length) return null;

  const resumo = resumirPeriodo(vistas);
  const serie = primeiro(resumo.por_serie);
  const genero = primeiro(resumo.por_genero);
  const ator = primeiro(resumo.por_ator);
  const pais = primeiro(resumo.por_pais);
  const melhor = melhoresEpisodios(vistas)[0];

  return {
    ano: Number(ano),
    horas: {
      minutos: resumo.minutos,
      episodios: resumo.episodios,
      series: resumo.series,
      minutos_revendo: resumo.minutos_revendo,
    },
    serie: serie ? {
      serie_id: vistas.find((v) => v.serie.nome === serie[0]).serie.serie_id,
      nome: serie[0],
      minutos: serie[1],
      percentual: Math.round((serie[1] / resumo.minutos) * 100),
    } : null,
    genero: genero ? { nome: genero[0], minutos: genero[1] } : null,
    melhor_episodio: melhor ? paraTop(melhor) : null,
    ator: ator ? {
      nome: ator[0],
      minutos: ator[1],
      series: new Set(vistas.filter((v) => v.serie.elenco.includes(ator[0])).map((v) => v.serie)).size,
    } : null,
    pais: pais ? { codigo: pais[0], minutos: pais[1], paises: Object.keys(resumo.por_pais).length } : null,
    maratona: { episodios: resumo.maratona.episodios, data: resumo.maratona.datas[0] },
  };
}

/**
 * O que o Resumo mostra de um período além de calcularResumo(). `periodo`: um ano ou 'tudo'.
 * `dia_mais_forte`: 0 = segunda, ou null se nada tem data.
 */
export function detalharPeriodo(dados, periodo) {
  const todas = preparar(dados).vistas;
  const vistas = periodo === 'tudo' ? todas : todas.filter((v) => doAno(v, periodo));
  const resumo = resumirPeriodo(vistas);
  const genero = primeiro(resumo.por_genero);
  const maiorDia = Math.max(...resumo.por_dia_semana_seg_a_dom);

  const seriesDoAtor = new Map();
  for (const { serie } of vistas) {
    for (const nome of serie.elenco) {
      if (!seriesDoAtor.has(nome)) seriesDoAtor.set(nome, new Set());
      seriesDoAtor.get(nome).add(serie);
    }
  }
  return {
    genero_principal: genero ? { nome: genero[0], percentual: Math.round((genero[1] / resumo.minutos) * 100) } : null,
    dia_mais_forte: maiorDia ? resumo.por_dia_semana_seg_a_dom.indexOf(maiorDia) : null,
    series_por_ator: Object.fromEntries([...seriesDoAtor].map(([nome, series]) => [nome, series.size])),
  };
}

/** Tempo em dias e horas inteiras. Arredonda antes de separar, para nunca dar "3 dias e 24 h". */
export function emDiasEHoras(minutos) {
  const horas = Math.round(minutos / 60);
  return { dias: Math.floor(horas / 24), horas: horas % 24 };
}

/**
 * Quadro de notas: séries com algo visto, da maior para a menor média. Vale o visto em qualquer rodada.
 * A nota de episódio não visto nunca sai daqui. `nota` nula num episódio visto: o TMDB ainda não tem nota.
 * Especiais só entram se algum foi visto, no fim.
 */
export function montarQuadroNotas(dados) {
  return preparar(dados).series.filter((s) => s.vistas.length).map((s) => {
    const vistos = new Set(s.vistas.map((v) => v.chave));
    const temporadas = new Map();
    for (const e of s.episodios) {
      const visto = vistos.has(chaveDe(e));
      const nota = visto && e.nota_tmdb > 0 ? e.nota_tmdb : null;
      if (!temporadas.has(e.temporada)) temporadas.set(e.temporada, []);
      temporadas.get(e.temporada).push({ episodio: e.episodio, visto, nota, faixa: nota === null ? null : faixaDaNota(nota) });
    }
    const notas = [...temporadas.values()].flat().map((e) => e.nota).filter((nota) => nota !== null);
    return {
      serie_id: s.serie_id,
      nome: s.nome,
      media: notas.length ? notas.reduce((total, nota) => total + nota, 0) / notas.length : null,
      temporadas: [...temporadas]
        .map(([temporada, episodios]) => ({ temporada, episodios }))
        .filter((t) => t.temporada > 0 || t.episodios.some((e) => e.visto))
        .sort((a, b) => (a.temporada || Infinity) - (b.temporada || Infinity)),
    };
  }).sort((a, b) => (b.media ?? 0) - (a.media ?? 0) || a.serie_id - b.serie_id);
}

/** Episódios vistos que contam 0 minuto por falta de duração, para o aviso "sem duração". */
export function listarSemDuracao(dados) {
  const unicas = new Map(preparar(dados).vistas.filter((v) => !v.minutos).map((v) => [v.chave, v]));
  return [...unicas.values()].sort(compararEpisodio).map((v) => ({ serie_id: v.serie_id, ...paraCodigo(v) }));
}

/** Converte um mapa nome → minutos em pares, do maior para o menor; empate, por nome. */
export function ordenarMapa(mapa) {
  return Object.entries(mapa).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
}

// ---------- Preparo ----------

/** Cruza séries, episódios e visualizações ativas, já com duração e situação resolvidas. */
function preparar({ hoje, series, episodios, visualizacoes }) {
  const nomes = nomesUnicos(series);
  const porId = new Map(series.map((s) => [s.serie_id, {
    serie_id: s.serie_id,
    nome: nomes.get(s.serie_id),
    generos: s.generos ?? [],
    paises: s.paises ?? [],
    elenco: s.elenco ?? [],
    streaming: s.streaming_assistido || NAO_INFORMADO,
    abandonada: s.abandonada === true,
    terminou: SITUACOES_FINAIS.includes(s.situacao_tmdb),
    rodada: Number(s.rodada_atual) || 1,
    adicionadaEm: s.adicionada_em ?? '',
    ultimoRegistro: '',
    episodios: [],
    vistas: [],
  }]));

  const catalogo = new Map();
  for (const episodio of episodios) {
    const serie = porId.get(episodio.serie_id);
    if (!serie) continue;
    serie.episodios.push(episodio);
    catalogo.set(chaveDe(episodio), episodio);
  }
  for (const serie of porId.values()) {
    serie.episodios.sort(compararEpisodio);
    serie.mediana = mediana(serie.episodios.map(duracaoPropria).filter((minutos) => minutos > 0));
  }

  const vistas = [];
  for (const v of visualizacoes) {
    const serie = porId.get(v.serie_id);
    if (v.removido_em || !serie) continue;
    const chave = chaveDe(v);
    const episodio = catalogo.get(chave);
    const vista = {
      id: v.id,
      chave,
      serie,
      episodioTmdb: episodio,
      serie_id: v.serie_id,
      temporada: v.temporada,
      episodio: v.episodio,
      rodada: Number(v.rodada) || 1,
      data: v.data_assistido || '',
      minutos: (episodio && duracaoPropria(episodio)) || serie.mediana,
    };
    serie.vistas.push(vista);
    if (v.criado_em > serie.ultimoRegistro) serie.ultimoRegistro = v.criado_em;
    vistas.push(vista);
  }

  for (const serie of porId.values()) situar(serie, hoje);
  return { hoje, series: [...porId.values()], vistas };
}

/** Preenche progresso e situação da série, na ordem da seção 3 da especificação. */
function situar(serie, hoje) {
  const regulares = serie.episodios.filter((e) => e.temporada > 0 && foiExibido(e, hoje));
  const daRodada = new Set(serie.vistas.filter((v) => v.rodada === serie.rodada).map((v) => v.chave));
  serie.daRodada = daRodada;
  serie.exibidos = regulares.length;
  serie.pendentes = regulares.filter((e) => !daRodada.has(chaveDe(e)));
  serie.vistos = serie.exibidos - serie.pendentes.length;
  serie.ultimaData = serie.vistas.reduce((ultima, v) => (v.data > ultima ? v.data : ultima), '');

  if (serie.abandonada) serie.situacao = SITUACAO.ABANDONADA;
  else if (serie.rodada === 1 && !serie.vistos) serie.situacao = SITUACAO.QUERO_VER;
  else if (serie.pendentes.length) serie.situacao = SITUACAO.ASSISTINDO;
  else serie.situacao = serie.terminou ? SITUACAO.COMPLETA : SITUACAO.EM_DIA;
}

function agruparTemporadas(serie, hoje) {
  const estadoDe = (e) => {
    if (serie.daRodada.has(chaveDe(e))) return 'visto';
    if (e === serie.pendentes[0]) return 'proximo';
    return foiExibido(e, hoje) ? 'nao_visto' : 'futuro';
  };
  const temporadas = new Map();
  for (const e of serie.episodios) {
    if (!temporadas.has(e.temporada)) temporadas.set(e.temporada, []);
    temporadas.get(e.temporada).push({ episodio: e.episodio, estado: estadoDe(e) });
  }
  return [...temporadas].map(([temporada, episodios]) => ({ temporada, episodios }));
}

/** Os totais são por nome: séries homônimas ganham o ano (ou o id) para não se misturarem. */
function nomesUnicos(series) {
  const repetidos = (lista) => new Set(lista.filter((nome, i) => lista.indexOf(nome) !== i));
  const iguais = repetidos(series.map((s) => s.nome));
  const comAno = series.map((s) => (iguais.has(s.nome) && s.ano_estreia ? `${s.nome} (${s.ano_estreia})` : s.nome));
  const aindaIguais = repetidos(comAno);
  return new Map(series.map((s, i) => [s.serie_id, aindaIguais.has(comAno[i]) ? `${s.nome} (${s.serie_id})` : comAno[i]]));
}

// ---------- Partes do resumo ----------

/** Maior item de um mapa nome → minutos, sem contar "Não informado". */
const primeiro = (mapa) => ordenarMapa(mapa).find(([nome, minutos]) => nome !== NAO_INFORMADO && minutos > 0);

/** 0 a 4. Usa a nota como aparece na tela, com uma casa, para cor e número não se contradizerem. */
function faixaDaNota(nota) {
  const mostrada = Math.round(nota * 10) / 10;
  return CONFIG.FAIXAS_NOTA.filter((minimo) => mostrada >= minimo).length;
}

function resumirPeriodo(vistas) {
  const porSemana = [0, 0, 0, 0, 0, 0, 0];
  const porDia = new Map();
  for (const v of vistas) {
    if (!v.data) continue;
    porSemana[diaDaSemana(v.data)] += v.minutos;
    porDia.set(v.data, (porDia.get(v.data) ?? 0) + 1);
  }
  const recorde = Math.max(0, ...porDia.values());

  return {
    minutos: somar(vistas),
    episodios: vistas.length,
    series: new Set(vistas.map((v) => v.serie)).size,
    minutos_revendo: somar(vistas.filter((v) => v.rodada > 1)),
    por_genero: agrupar(vistas, ({ serie }) => (serie.generos.length ? serie.generos : [NAO_INFORMADO]), true),
    por_streaming: agrupar(vistas, ({ serie }) => [serie.streaming]),
    por_ator: agrupar(vistas, ({ serie }) => serie.elenco),
    por_pais: agrupar(vistas, ({ serie }) => serie.paises),
    por_serie: agrupar(vistas, ({ serie }) => [serie.nome]),
    por_dia_semana_seg_a_dom: porSemana,
    maratona: {
      episodios: recorde,
      datas: [...porDia].filter(([, quantos]) => quantos === recorde).map(([data]) => data).sort(),
    },
  };
}

/** Soma os minutos por nome. Com `dividir`, reparte igualmente entre os nomes da mesma série. */
function agrupar(vistas, nomesDe, dividir = false) {
  const soma = new Map();
  for (const v of vistas) {
    const nomes = nomesDe(v);
    const parte = dividir ? v.minutos / nomes.length : v.minutos;
    for (const nome of nomes) soma.set(nome, (soma.get(nome) ?? 0) + parte);
  }
  return Object.fromEntries(ordenarMapa(Object.fromEntries(soma)));
}

function somarPorMes(vistas, ano) {
  const meses = Array(12).fill(0);
  for (const v of vistas) if (doAno(v, ano)) meses[Number(v.data.slice(5, 7)) - 1] += v.minutos;
  return meses;
}

/** Episódios diferentes, com votos suficientes, da maior para a menor nota do TMDB. */
function melhoresEpisodios(vistas) {
  const unicas = new Map(vistas.map((v) => [v.chave, v]));
  return [...unicas.values()]
    .filter(({ episodioTmdb: e }) => e && e.nota_tmdb > 0 && e.votos_tmdb >= CONFIG.MIN_VOTOS)
    .sort((a, b) => b.episodioTmdb.nota_tmdb - a.episodioTmdb.nota_tmdb || compararEpisodio(a, b));
}

/** Em Assistindo e sem episódio visto há mais de 30 dias. Sem data nenhuma, não conta como parada. */
function estaParada(serie, hoje) {
  return serie.situacao === SITUACAO.ASSISTINDO && Boolean(serie.ultimaData)
    && diasEntre(serie.ultimaData, hoje) > CONFIG.DIAS_PARADA;
}

function listarParadas({ hoje, series }) {
  return series
    .filter((s) => estaParada(s, hoje))
    .map((s) => ({ serie: s.nome, dias: diasEntre(s.ultimaData, hoje) }))
    .sort((a, b) => b.dias - a.dias);
}

/** Só o que nunca foi visto: rever uma série não aumenta a lista. */
function calcularZerarLista({ hoje, series, vistas }) {
  let minutos = 0;
  for (const serie of series) {
    if (serie.abandonada) continue;
    const jaVistos = new Set(serie.vistas.map((v) => v.chave));
    for (const e of serie.episodios) {
      if (e.temporada > 0 && foiExibido(e, hoje) && !jaVistos.has(chaveDe(e))) minutos += duracaoPropria(e) || serie.mediana;
    }
  }
  const recentes = somar(vistas.filter((v) => v.data && diasEntre(v.data, hoje) < CONFIG.DIAS_RITMO));
  // Sem ritmo não há previsão, a não ser que não falte nada. A conta evita dividir pelo ritmo já com dízima.
  const semanas = recentes ? Math.ceil((minutos * CONFIG.DIAS_RITMO) / (recentes * 7)) : null;
  return {
    minutos,
    ritmo_min_por_semana: (recentes * 7) / CONFIG.DIAS_RITMO,
    semanas: minutos ? semanas : 0,
  };
}

// ---------- Auxiliares ----------

const chaveDe = (item) => `${item.serie_id}-${item.temporada}-${item.episodio}`;
const paraCodigo = ({ temporada, episodio }) => ({ temporada, episodio });
const paraVista = ({ id, temporada, episodio, rodada, data }) => ({ id, temporada, episodio, rodada, data });
const paraTop = (v) => ({ serie: v.serie.nome, ...paraCodigo(v), nota: v.episodioTmdb.nota_tmdb });
const somar = (vistas) => vistas.reduce((total, v) => total + v.minutos, 0);
const doAno = (vista, ano) => vista.data.startsWith(`${ano}-`);
const foiExibido = (episodio, hoje) => Boolean(episodio.data_exibicao) && episodio.data_exibicao <= hoje;
const duracaoPropria = (episodio) => Number(episodio.duracao_manual) || Number(episodio.duracao_tmdb) || 0;
const compararTexto = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const compararEpisodio = (a, b) => a.serie_id - b.serie_id || a.temporada - b.temporada || a.episodio - b.episodio;

function mediana(valores) {
  if (!valores.length) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 ? ordenados[meio] : (ordenados[meio - 1] + ordenados[meio]) / 2;
}

/** Número do dia no calendário, em UTC, para o fuso do aparelho não mudar a data. */
function numeroDoDia(data) {
  const [ano, mes, dia] = data.split('-').map(Number);
  return Date.UTC(ano, mes - 1, dia) / 86400000;
}

const diasEntre = (inicio, fim) => numeroDoDia(fim) - numeroDoDia(inicio);

/** 0 = segunda, 6 = domingo. O dia zero (1970-01-01) foi uma quinta-feira. */
const diaDaSemana = (data) => (((numeroDoDia(data) + 3) % 7) + 7) % 7;
