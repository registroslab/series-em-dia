// Página da série: marcar episódios, assistir de novo, dados do usuário e do TMDB.

import { SITUACAO, detalharSerie } from '../calculos.js';
import { criar, criarFiltroDeToque, imagemTmdb, manterFoco, pintar } from '../dom.js';
import { contar, dataPorExtenso, horas, juntar, nomePais, notaTmdb, situacaoTmdb } from '../formatos.js';
import { botaoVoltar, campo, confirmar, estrelas, ficha } from '../pecas.js';

const TOQUE_LONGO_MS = 500;
const TOLERANCIA_PX = 10;
const QUANDO = [['hoje', 'Hoje'], ['data', 'Outra data'], ['nao_lembro', 'Não lembro']];

// Continua valendo ao ir a um episódio e voltar. Volta para Hoje ao abrir outra série.
let escolha = { serieId: null, quando: 'hoje', data: '' };

export function telaSerie(serieId, app) {
  if (escolha.serieId !== serieId) escolha = { serieId, quando: 'hoje', data: '' };
  let dados;
  let serie;
  let catalogo;
  const comDetalhes = new Set();
  const repetido = criarFiltroDeToque();

  const capa = criar('header', { class: 'capa' });
  const resumo = criar('div', { class: 'serie-resumo' });
  const quando = criar('div', { class: 'opcoes' });
  const entradaData = criar('input', { type: 'date', value: escolha.data, onchange: () => { escolha.data = entradaData.value; } });
  const linhaData = criar('label', { class: 'linha-data' }, 'Data', entradaData);
  const deNovo = criar('section', { class: 'bloco' });
  const episodios = criar('div');
  const streamings = criar('datalist', { id: 'streamings' });
  const salvar = (campos) => app.registrar('salvarSerie', { serie_id: serieId, ...campos });
  const streaming = campo({
    rotulo: 'Onde você assistiu', atributos: { type: 'text', list: 'streamings', maxlength: 100, autocomplete: 'off' },
    aoSalvar: (valor) => salvar({ streaming_assistido: valor }),
  });
  const anotacao = campo({ rotulo: 'Anotação', linhas: 3, aoSalvar: (valor) => salvar({ anotacao: valor }) });
  const numeros = criar('div');
  const sobre = criar('section', { class: 'bloco' });
  const acoes = criar('section', { class: 'bloco acoes-serie' });
  let capaAtual;
  let sobreAtual;

  const elemento = criar('div', { class: 'pagina-serie' }, capa, resumo,
    criar('fieldset', { class: 'quando' }, criar('legend', {}, 'Assisti em'), quando, linhaData),
    deNovo, episodios,
    criar('section', { class: 'bloco' }, criar('h2', { class: 'secao' }, 'Suas informações'), numeros, streaming.elemento, streamings, anotacao.elemento),
    sobre, acoes);

  function atualizar(novos) {
    dados = novos;
    serie = detalharSerie(dados, serieId);
    catalogo = dados.series.find((s) => s.serie_id === serieId);
    pintar(elemento, catalogo.cor);
    entradaData.max = dados.hoje;
    desenharCapa();
    manterFoco(elemento, () => {
      desenharResumo();
      desenharQuando();
      desenharDeNovo();
      episodios.replaceChildren(...[...serie.temporadas].sort((a, b) => (a.temporada || Infinity) - (b.temporada || Infinity)).map(temporada));
      desenharAcoes();
    });
    streaming.mostrar(catalogo.streaming_assistido);
    anotacao.mostrar(catalogo.anotacao);
    const conhecidos = [...(catalogo.onde_assistir?.assinatura ?? []), ...dados.series.map((s) => s.streaming_assistido)].filter(Boolean);
    streamings.replaceChildren(...[...new Set(conhecidos)].map((nome) => criar('option', { value: nome })));
    numeros.replaceChildren(ficha([
      ['Vista', serie.vezes ? contar(serie.vezes, 'vez', 'vezes') : 'ainda não terminou'],
      ['Horas vistas', serie.minutos_vistos ? horas(serie.minutos_vistos) : ''],
      ['Horas que faltam', serie.minutos_faltam ? horas(serie.minutos_faltam) : ''],
      ['Primeiro dia', serie.primeira_data && dataPorExtenso(serie.primeira_data)],
      ['Último dia', serie.ultima_data && dataPorExtenso(serie.ultima_data)],
    ]));
    desenharSobre();
  }

  /** Só refaz se mudou, para a imagem não piscar. */
  function desenharCapa() {
    const chave = `${catalogo.fundo}|${catalogo.poster}|${serie.nome}`;
    if (chave === capaAtual) return;
    capaAtual = chave;
    const imagem = catalogo.fundo ? imagemTmdb(catalogo.fundo, 'w780', 780, 439) : catalogo.poster && imagemTmdb(catalogo.poster, 'w500', 500, 750);
    capa.replaceChildren(...[imagem, botaoVoltar(app.voltar), criar('h1', { class: 'titulo' }, serie.nome)].filter(Boolean));
  }

  function desenharResumo() {
    resumo.replaceChildren(
      criar('p', {}, juntar(catalogo.streaming_assistido, serie.exibidos ? `${serie.vistos} de ${serie.exibidos}` : 'ainda não estreou',
        serie.situacao === SITUACAO.EM_DIA && 'em dia', serie.situacao === SITUACAO.ABANDONADA && 'abandonada')),
      estrelas(catalogo.minha_nota, (nota) => salvar({ minha_nota: nota })));
  }

  function desenharQuando() {
    quando.replaceChildren(...QUANDO.map(([id, nome]) => criar('button', {
      type: 'button', 'aria-pressed': String(escolha.quando === id), 'data-foco': `quando-${id}`,
      onclick: () => {
        escolha.quando = id;
        manterFoco(quando, desenharQuando);
        if (id === 'data' && !escolha.data) entradaData.focus();
      },
    }, nome)));
    linhaData.hidden = escolha.quando !== 'data';
  }

  /** Data para gravar ('' é "não lembro"), ou null depois de avisar que falta escolher. */
  function dataEscolhida() {
    // A página pode ter ficado aberta desde ontem: vale o dia do toque, não o do último desenho.
    const hoje = app.hoje();
    if (escolha.quando === 'hoje') return hoje;
    if (escolha.quando === 'nao_lembro') return '';
    if (escolha.data >= '1900-01-01' && escolha.data <= hoje) return escolha.data;
    app.avisar(escolha.data > hoje ? 'A data não pode ser futura.' : 'Escolha a data em que você assistiu.');
    entradaData.focus();
    return null;
  }

  const criarItens = (lista, data, rodada) => lista.map(({ temporada: t, episodio }) => ({
    id: crypto.randomUUID(), serie_id: serieId, temporada: t, episodio, rodada, data_assistido: data,
  }));

  function marcar(lista, texto) {
    const data = dataEscolhida();
    if (data !== null) app.marcar(criarItens(lista, data, serie.rodada), texto);
  }

  const vistasDe = (t, episodio) => serie.vistas_da_rodada
    .filter((v) => v.temporada === t && (episodio === undefined || v.episodio === episodio));

  function temporada({ temporada: t, episodios: lista }) {
    const nome = t ? `Temporada ${t}` : 'Especiais';
    const livres = lista.filter((e) => e.estado === 'proximo' || e.estado === 'nao_visto').map((e) => ({ temporada: t, episodio: e.episodio }));
    const vistas = vistasDe(t);
    const aberta = comDetalhes.has(t);
    return criar('section', { class: 'temporada-serie' },
      criar('div', { class: 'temporada-topo' },
        criar('h2', { class: 'secao' }, nome),
        criar('button', {
          type: 'button', class: 'botao-texto', 'data-foco': `detalhes-${t}`, 'aria-expanded': String(aberta), 'aria-label': `Detalhes: ${nome}`,
          onclick: () => {
            if (aberta) comDetalhes.delete(t);
            else comDetalhes.add(t);
            atualizar(dados);
          },
        }, 'Detalhes'),
        (livres.length > 0 || vistas.length > 0) && criar('button', {
          type: 'button', class: 'botao-texto', 'data-foco': `todos-${t}`, 'aria-label': `${livres.length ? 'Marcar' : 'Desmarcar'} todos: ${nome}`,
          onclick: () => {
            if (repetido(`todos-${t}`)) return;
            if (livres.length) marcar(livres, `${nome}: ${contar(livres.length, 'episódio marcado', 'episódios marcados')}.`);
            else app.desmarcar(serieId, vistas, `${nome}: ${contar(vistas.length, 'episódio desmarcado', 'episódios desmarcados')}.`);
          },
        }, livres.length ? 'Marcar todos' : 'Desmarcar todos')),
      aberta
        ? criar('div', { class: 'lista-episodios' }, lista.map((e) => linhaEpisodio(t, e)))
        : criar('div', { class: 'grade' }, lista.map((e) => botaoEpisodio(t, e))));
  }

  function linhaEpisodio(t, { episodio, estado }) {
    const info = dados.episodios.find((e) => e.serie_id === serieId && e.temporada === t && e.episodio === episodio);
    return criar('a', { href: `#/episodio/${serieId}/${t}/${episodio}` },
      criar('b', { class: estado }, episodio),
      criar('span', {}, info.titulo || `Episódio ${episodio}`,
        criar('small', {}, juntar(estado === 'visto' && 'visto', info.data_exibicao ? dataPorExtenso(info.data_exibicao) : 'sem data'))));
  }

  function botaoEpisodio(t, { episodio, estado }) {
    const visto = estado === 'visto';
    const descricao = `${t ? `Temporada ${t}, episódio` : 'Especial'} ${episodio}`;
    const alternar = () => {
      if (repetido(`ep-${t}-${episodio}`)) return;
      if (visto) app.desmarcar(serieId, vistasDe(t, episodio), `T${t} E${episodio} desmarcado.`);
      else if (estado === 'futuro') app.avisar('Esse episódio ainda não estreou.');
      else marcar([{ temporada: t, episodio }], `T${t} E${episodio} marcado.`);
    };
    return criar('button', {
      type: 'button', class: estado, 'data-foco': `ep-${t}-${episodio}`, 'aria-pressed': String(visto),
      'aria-label': estado === 'futuro' ? `${descricao}, ainda não estreou` : descricao,
      ...comToqueLongo(alternar, () => { location.hash = `#/episodio/${serieId}/${t}/${episodio}`; }),
    }, episodio);
  }

  function desenharDeNovo() {
    const terminou = [SITUACAO.COMPLETA, SITUACAO.EM_DIA].includes(serie.situacao);
    const { rodada } = serie;
    deNovo.hidden = !terminou && rodada === 1;
    let titulo = 'Assistir de novo';
    if (rodada > 1) titulo = serie.vezes === rodada ? `Vista ${rodada} vezes` : `Assistindo pela ${rodada}ª vez`;
    deNovo.replaceChildren(...[
      criar('h2', { class: 'secao' }, titulo),
      criar('p', {}, terminou ? 'O histórico anterior fica guardado, e as horas somam no total.' : 'Marque os episódios abaixo. O histórico anterior está guardado.'),
      terminou && criar('div', { class: 'botoes' },
        criar('button', { type: 'button', class: 'botao', 'data-foco': 'comecar', onclick: () => novaRodada([]) }, 'Começar de novo'),
        criar('button', { type: 'button', class: 'botao botao-vazado', 'data-foco': 'revi', onclick: reviInteira }, 'Já revi inteira')),
      rodada > 1 && criar('button', { type: 'button', class: 'botao-texto', 'data-foco': 'desfazer-rodada', onclick: desfazerRodada }, `Desfazer a ${rodada}ª vez`),
    ].filter(Boolean));
  }

  function novaRodada(itens) {
    const rodada = serie.rodada + 1;
    app.registrar('novaRodada', { serie_id: serieId, rodada, itens });
    app.avisar(itens.length ? `${serie.nome}: vista ${rodada} vezes.` : `${rodada}ª vez aberta. Os episódios estão desmarcados.`,
      () => app.registrar('desfazerRodada', { serie_id: serieId, rodada }));
  }

  function reviInteira() {
    if (repetido('revi')) return;
    const data = dataEscolhida();
    if (data === null) return;
    const exibidos = serie.temporadas.filter((t) => t.temporada > 0)
      .flatMap((t) => t.episodios.filter((e) => e.estado !== 'futuro').map((e) => ({ temporada: t.temporada, episodio: e.episodio })));
    novaRodada(criarItens(exibidos, data, serie.rodada + 1));
  }

  async function desfazerRodada() {
    const { rodada } = serie;
    const quantos = serie.vistas_da_rodada.length;
    if (quantos && !await confirmar(`Desfazer a ${rodada}ª vez de ${serie.nome}? ${contar(quantos, 'episódio marcado nela sai', 'episódios marcados nela saem')} do histórico. As vezes anteriores ficam.`, 'Desfazer')) return;
    app.registrar('desfazerRodada', { serie_id: serieId, rodada });
    app.avisar(`${rodada}ª vez desfeita.`);
  }

  function desenharAcoes() {
    const abandonada = serie.situacao === SITUACAO.ABANDONADA;
    acoes.replaceChildren(
      criar('button', {
        type: 'button', class: 'botao-texto', 'data-foco': 'abandonar',
        onclick: () => {
          salvar({ abandonada: !abandonada });
          app.avisar(abandonada ? 'Série de volta à lista.' : 'Série abandonada.', () => salvar({ abandonada }));
        },
      }, abandonada ? 'Voltar a acompanhar' : 'Abandonar série'),
      criar('button', { type: 'button', class: 'botao-texto perigo', 'data-foco': 'remover', onclick: remover }, 'Remover da lista'));
  }

  async function remover() {
    if (!await confirmar(`Remover ${serie.nome} da lista? O histórico continua na planilha e volta se você adicionar a série de novo.`, 'Remover')) return;
    app.registrar('removerSerie', { serie_id: serieId });
    app.voltar();
    app.avisar(`${serie.nome} saiu da lista.`);
  }

  function desenharSobre() {
    const onde = catalogo.onde_assistir ?? {};
    const chave = JSON.stringify([catalogo, serie.total_episodios]);
    if (chave === sobreAtual) return;
    sobreAtual = chave;
    const temOferta = onde.assinatura?.length || onde.aluguel?.length || onde.compra?.length;
    sobre.replaceChildren(...[
      criar('h2', { class: 'secao' }, 'Sobre a série'),
      criar('div', { class: 'sobre' },
        catalogo.poster && criar('div', { class: 'sobre-poster' }, imagemTmdb(catalogo.poster, 'w500', 120, 180)),
        ficha([
          ['Título original', catalogo.nome_original !== catalogo.nome && catalogo.nome_original],
          ['Estreia', catalogo.ano_estreia && String(catalogo.ano_estreia)],
          ['Situação', situacaoTmdb(catalogo.situacao_tmdb)],
          ['Tamanho', juntar(contar(serie.total_temporadas, 'temporada', 'temporadas'), contar(serie.total_episodios, 'episódio', 'episódios'))],
          ['Gêneros', catalogo.generos.join(', ')],
          ['Países', catalogo.paises.map(nomePais).join(', ')],
          ['Criação', catalogo.criadores.join(', ')],
          ['Emissora', catalogo.emissoras.join(', ')],
          ['Classificação', catalogo.classificacao],
          ['Nota no TMDB', notaTmdb(catalogo.nota_tmdb, catalogo.votos_tmdb)],
          ['Elenco', catalogo.elenco.join(', ')],
        ])),
      criar('h2', { class: 'secao' }, 'Onde assistir'),
      temOferta
        ? ficha([['Assinatura', onde.assinatura?.join(', ')], ['Aluguel', onde.aluguel?.join(', ')], ['Compra', onde.compra?.join(', ')]])
        : criar('p', {}, 'Nenhuma opção informada para o Brasil.'),
      criar('p', { class: 'credito' }, 'Dados de JustWatch',
        /^https:\/\/www\.themoviedb\.org\//.test(onde.link) && [' · ', criar('a', { href: onde.link, target: '_blank', rel: 'noopener noreferrer' }, 'Ver no TMDB')]),
      parecidas.elemento,
    ].filter(Boolean));
  }

  const parecidas = criarParecidas(serieId, app);
  return { elemento, atualizar, existe: (novos) => novos.series.some((s) => s.serie_id === serieId) };
}

/** Busca só quando a pessoa pede: é uma consulta ao TMDB, sem gravar. */
function criarParecidas(serieId, app) {
  const elemento = criar('div', { class: 'parecidas' });
  const botao = criar('button', { type: 'button', class: 'botao-texto', onclick: carregar }, 'Ver séries parecidas');
  elemento.append(botao);
  async function carregar() {
    if (botao.disabled) return;
    botao.disabled = true;
    botao.textContent = 'Buscando…';
    try {
      const lista = await app.parecidas(serieId);
      elemento.replaceChildren(criar('h2', { class: 'secao' }, 'Séries parecidas'), lista.length
        ? criar('ul', {}, lista.map((s) => criar('li', {}, criar('button', {
          type: 'button', class: 'botao-texto', onclick: () => app.procurar(s.nome),
        }, s.nome), s.ano_estreia && ` ${s.ano_estreia}`)))
        : criar('p', {}, 'O TMDB não indicou nenhuma.'));
    } catch {
      botao.disabled = false;
      botao.textContent = 'Ver séries parecidas';
      app.avisar('Não consegui buscar as séries parecidas. Tente de novo.');
    }
  }
  return { elemento };
}

function comToqueLongo(aoTocar, aoSegurar) {
  let temporizador;
  let inicio;
  let segurou = false;
  const cancelar = () => clearTimeout(temporizador);
  return {
    onpointerdown: (evento) => {
      if (evento.button) return;
      segurou = false;
      inicio = evento;
      cancelar();
      temporizador = setTimeout(() => {
        segurou = true;
        aoSegurar();
      }, TOQUE_LONGO_MS);
    },
    onpointermove: (evento) => {
      if (inicio && Math.hypot(evento.clientX - inicio.clientX, evento.clientY - inicio.clientY) > TOLERANCIA_PX) cancelar();
    },
    onpointerup: cancelar,
    onpointercancel: cancelar,
    onpointerleave: cancelar,
    // No Android, segurar abriria o menu do navegador.
    oncontextmenu: (evento) => evento.preventDefault(),
    onclick: () => {
      cancelar();
      if (!segurou) aoTocar();
      segurou = false;
    },
  };
}
