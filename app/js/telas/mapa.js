// Mapa: onde eu parei em cada série.

import { CONFIG, SITUACAO, montarMapa } from '../calculos.js';
import { criar, criarOrdemFixa, iconeVisto, imagemTmdb, manterFoco, pintar } from '../dom.js';

const MAX_TEMPORADAS = 4;
const FILTROS = [
  { id: 'assistindo', nome: 'Assistindo', situacoes: [SITUACAO.ASSISTINDO] },
  { id: 'quero_ver', nome: 'Quero ver', situacoes: [SITUACAO.QUERO_VER] },
  { id: 'completas', nome: 'Completas', situacoes: [SITUACAO.COMPLETA, SITUACAO.EM_DIA] },
  { id: 'abandonadas', nome: 'Abandonadas', situacoes: [SITUACAO.ABANDONADA], discreto: true },
];

/** `aoMarcar(item, serie)` recebe o próximo episódio da série. */
export function telaMapa({ aoMarcar }) {
  let filtro = 'assistindo';
  const ordem = criarOrdemFixa();
  let paradas = null;
  let dadosAtuais;
  const posters = new Map();
  const filtros = criar('div', { class: 'filtros', role: 'group', 'aria-label': 'Filtrar séries' });
  const lista = criar('div', { class: 'lista-series' });
  const rodape = criar('div');
  const elemento = criar('div', {}, criar('h1', { class: 'titulo' }, 'Onde eu parei'), filtros, lista, rodape);

  function soltar() {
    ordem.soltar();
    paradas = null;
  }

  function escolher(id) {
    filtro = id;
    soltar();
    atualizar(dadosAtuais);
  }

  function atualizar(dados) {
    dadosAtuais = dados;
    // A ordem e o grupo das paradas só mudam ao abrir a tela ou trocar o filtro: marcar não tira a série do lugar.
    const mapa = ordem.aplicar(montarMapa(dados));
    if (!paradas && mapa.length) paradas = new Set(mapa.filter((s) => s.parada).map((s) => s.serie_id));
    manterFoco(elemento, () => desenhar(dados, mapa));
  }

  function desenhar(dados, mapa) {
    const doFiltro = (f) => mapa.filter((s) => f.situacoes.includes(s.situacao));

    filtros.replaceChildren(...FILTROS.filter((f) => !f.discreto).map((f) => criar('button', {
      type: 'button', 'aria-pressed': String(f.id === filtro), 'data-foco': `filtro-${f.id}`, onclick: () => escolher(f.id),
    }, `${f.nome} ${doFiltro(f).length}`)));

    const abandonadas = FILTROS.find((f) => f.discreto);
    const quantasAbandonadas = doFiltro(abandonadas).length;
    rodape.replaceChildren(...(quantasAbandonadas && filtro !== abandonadas.id ? [criar('button', {
      type: 'button', class: 'botao-texto link-abandonadas', onclick: () => escolher(abandonadas.id),
    }, `Abandonadas (${quantasAbandonadas})`)] : []));

    const catalogo = new Map(dados.series.map((s) => [s.serie_id, s]));
    const visiveis = doFiltro(FILTROS.find((f) => f.id === filtro));
    const desenharCartao = (s) => cartao(s, catalogo.get(s.serie_id));
    const emPausa = filtro === 'assistindo' ? visiveis.filter((s) => paradas.has(s.serie_id)) : [];
    lista.replaceChildren(...visiveis.filter((s) => !emPausa.includes(s)).map(desenharCartao));
    if (emPausa.length) {
      lista.append(criar('h2', { class: 'mensagem paradas' }, `Paradas há mais de ${CONFIG.DIAS_PARADA} dias (${emPausa.length})`), ...emPausa.map(desenharCartao));
    }
    if (filtro === abandonadas.id && visiveis.length) lista.prepend(criar('h2', { class: 'mensagem' }, 'Abandonadas'));
    if (!visiveis.length) {
      lista.append(criar('p', { class: 'mensagem' }, mapa.length
        ? 'Nenhuma série aqui ainda.'
        : 'Sua lista está vazia. Procure uma série na aba Buscar.'));
    }
  }

  function cartao(serie, catalogo) {
    const { proximo } = serie;
    const podeMarcar = proximo && serie.situacao !== SITUACAO.ABANDONADA;
    return pintar(criar('section', { class: 'serie' },
      poster(serie, catalogo),
      criar('div', { class: 'serie-corpo' },
        criar('div', { class: 'serie-topo' },
          criar('div', {},
            criar('h2', { class: 'serie-nome' }, serie.nome),
            criar('p', { class: 'serie-situacao' }, descrever(serie, catalogo))),
          podeMarcar && criar('button', {
            type: 'button',
            class: 'marcar',
            'data-foco': `marcar-${serie.serie_id}`,
            'aria-label': `Marcar temporada ${proximo.temporada} episódio ${proximo.episodio} de ${serie.nome} como assistido`,
            onclick: () => aoMarcar({ serie_id: serie.serie_id, ...proximo, rodada: serie.rodada }, serie),
          }, `T${proximo.temporada} E${proximo.episodio}`, iconeVisto())),
        temporadas(serie))), catalogo.cor);
  }

  /** O pôster é reaproveitado entre atualizações, para a imagem não piscar a cada toque. */
  function poster(serie, { poster: caminho }) {
    const guardado = posters.get(serie.serie_id);
    if (guardado?.caminho === caminho && guardado.nome === serie.nome) return guardado.no;
    const no = criar('a', { class: 'poster', href: `#/serie/${serie.serie_id}`, 'aria-label': `Abrir ${serie.nome}` },
      criar('span', {}, serie.nome),
      caminho && imagemTmdb(caminho, 'w185', 68, 102));
    posters.set(serie.serie_id, { caminho, nome: serie.nome, no });
    return no;
  }

  return { elemento, atualizar, abrir: soltar };
}

function descrever(serie, catalogo) {
  const vez = serie.rodada > 1 ? `${serie.rodada}ª vez, ` : '';
  let texto = serie.faltam === 1 ? 'falta 1' : `faltam ${serie.faltam}`;
  if (!serie.exibidos) texto = 'ainda não estreou';
  else if (serie.situacao === SITUACAO.EM_DIA) texto = 'em dia';
  else if (!serie.faltam) texto = 'completa';
  return [catalogo.streaming_assistido, vez + texto].filter(Boolean).join(' · ');
}

function temporadas({ temporadas: todas, proximo }) {
  if (todas.length <= MAX_TEMPORADAS) return criar('div', { class: 'temporadas' }, todas.map(fileira));
  const exibidas = todas.filter((t) => t.episodios.some((e) => e.estado !== 'futuro'));
  const atual = todas.find((t) => t.temporada === proximo?.temporada) ?? exibidas.at(-1) ?? todas[0];
  const anteriores = todas.slice(0, todas.indexOf(atual));
  return criar('div', { class: 'temporadas' }, resumoAnteriores(anteriores), fileira(atual));
}

function resumoAnteriores(anteriores) {
  if (!anteriores.length) return null;
  const vistos = anteriores.reduce((total, t) => total + contarVistos(t), 0);
  const primeira = anteriores[0].temporada;
  const ultima = anteriores.at(-1).temporada;
  const nome = primeira === ultima ? `T${primeira}` : `T${primeira} a T${ultima}`;
  return criar('p', { class: 'temporadas-anteriores' }, `${nome}: ${vistos} ${vistos === 1 ? 'visto' : 'vistos'}`);
}

const contarVistos = ({ episodios }) => episodios.filter((e) => e.estado === 'visto').length;

function fileira(temporada) {
  const proximo = temporada.episodios.find((e) => e.estado === 'proximo');
  const descricao = `Temporada ${temporada.temporada}: ${contarVistos(temporada)} de ${temporada.episodios.length} vistos`
    + (proximo ? `, próximo é o episódio ${proximo.episodio}` : '');
  return criar('div', { class: 'temporada', role: 'img', 'aria-label': descricao },
    criar('span', { class: 'temporada-nome' }, `T${temporada.temporada}`),
    criar('span', { class: 'quadradinhos' }, temporada.episodios.map((e) => criar('i', { class: e.estado }))));
}
