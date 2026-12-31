// Página do episódio. Imagem e nota do TMDB ficam escondidas enquanto ele não foi visto.

import { detalharEpisodio } from '../calculos.js';
import { criar, criarFiltroDeToque, iconeVisto, imagemTmdb, manterFoco, pintar } from '../dom.js';
import { dataPorExtenso, notaTmdb } from '../formatos.js';
import { botaoVoltar, campo, estrelas, ficha } from '../pecas.js';

const MAX_MINUTOS = 1440;

export function telaEpisodio(codigo, app) {
  const nomeCurto = codigo.temporada ? `T${codigo.temporada} E${codigo.episodio}` : `Especial ${codigo.episodio}`;
  const mostrar = { imagem: false, nota: false };
  let dados;
  let detalhe;
  let info;
  let imagemAtual;
  const linhas = new Map();
  const repetido = criarFiltroDeToque();

  const imagem = criar('div', { class: 'cena' });
  const cabecalho = criar('div', { class: 'episodio-topo' });
  const marcacao = criar('div');
  const vezes = criar('div', { class: 'vezes' });
  const tituloVezes = criar('h2', { class: 'secao' }, 'Quando você assistiu');
  const nota = criar('div', { class: 'serie-resumo' });
  const salvar = (campos) => app.registrar('salvarEpisodio', { ...codigo, ...campos });
  const comentario = campo({ rotulo: 'Comentário (opcional)', linhas: 3, aoSalvar: (valor) => salvar({ comentario: valor }) });
  const duracao = campo({
    rotulo: 'Corrigir a duração, em minutos (opcional)',
    atributos: { type: 'number', inputmode: 'numeric', min: 1, max: MAX_MINUTOS, step: 1 },
    converter: (texto) => {
      if (texto === '') return '';
      const minutos = Number(texto);
      if (Number.isInteger(minutos) && minutos >= 1 && minutos <= MAX_MINUTOS) return minutos;
      app.avisar(`A duração vai de 1 a ${MAX_MINUTOS} minutos.`);
      return null;
    },
    aoSalvar: (valor) => salvar({ duracao_manual: valor }),
  });
  const sobre = criar('div');

  const elemento = criar('div', { class: 'pagina-episodio' },
    criar('div', { class: 'barra-voltar' }, botaoVoltar(app.voltar)), imagem, cabecalho, marcacao,
    criar('section', { class: 'bloco' }, tituloVezes, vezes),
    criar('section', { class: 'bloco' }, nota, comentario.elemento, duracao.elemento),
    criar('section', { class: 'bloco' }, criar('h2', { class: 'secao' }, 'Sobre o episódio'), sobre));

  function atualizar(novos) {
    dados = novos;
    detalhe = detalharEpisodio(dados, codigo);
    info = dados.episodios.find((e) => e.serie_id === codigo.serie_id && e.temporada === codigo.temporada && e.episodio === codigo.episodio);
    pintar(elemento, dados.series.find((s) => s.serie_id === codigo.serie_id).cor);
    manterFoco(elemento, () => {
      desenharImagem();
      cabecalho.replaceChildren(
        criar('p', {}, detalhe.serie),
        criar('h1', { class: 'titulo' }, nomeCurto),
        criar('p', { class: 'episodio-titulo' }, info.titulo));
      desenharMarcacao();
      nota.replaceChildren(criar('h2', { class: 'secao' }, 'Sua nota'), estrelas(info.minha_nota, (valor) => salvar({ minha_nota: valor })));
      desenharSobre();
    });
    desenharVezes();
    comentario.mostrar(info.comentario);
    duracao.mostrar(info.duracao_manual);
  }

  const foiVisto = () => detalhe.vistas.length > 0;
  const botaoMostrar = (qual, texto) => criar('button', {
    type: 'button', class: 'botao-texto', 'data-foco': `mostrar-${qual}`,
    onclick: () => {
      mostrar[qual] = true;
      atualizar(dados);
    },
  }, texto);

  function desenharImagem() {
    const estado = !info.imagem ? 'sem' : foiVisto() || mostrar.imagem ? 'visivel' : 'coberta';
    if (`${estado}${info.imagem}` === imagemAtual) return;
    imagemAtual = `${estado}${info.imagem}`;
    imagem.hidden = estado === 'sem';
    // Coberta, a imagem nem é pedida ao TMDB.
    if (estado !== 'visivel') {
      imagem.replaceChildren(botaoMostrar('imagem', 'Mostrar imagem'));
      return;
    }
    const cena = imagemTmdb(info.imagem, 'w300', 300, 169);
    cena.addEventListener('error', () => { imagem.hidden = true; });
    imagem.replaceChildren(cena);
  }

  function desenharMarcacao() {
    if (detalhe.visto_na_rodada) marcacao.replaceChildren();
    else if (!detalhe.exibido) marcacao.replaceChildren(criar('p', { class: 'mensagem' }, 'Este episódio ainda não estreou.'));
    else {
      marcacao.replaceChildren(criar('button', {
        type: 'button', class: 'botao botao-marcar', 'data-foco': 'marcar',
        onclick: () => app.marcar([{ id: crypto.randomUUID(), ...codigo, rodada: detalhe.rodada, data_assistido: app.hoje() }], `${nomeCurto} marcado.`),
      }, iconeVisto(), detalhe.vistas.length ? `Vi hoje pela ${detalhe.rodada}ª vez` : 'Vi hoje'));
    }
  }

  /** As linhas são mantidas entre atualizações, para não fechar o calendário no meio da escolha. */
  function desenharVezes() {
    const atuais = new Set(detalhe.vistas.map((v) => v.id));
    for (const [id, linha] of linhas) {
      if (atuais.has(id)) continue;
      linha.elemento.remove();
      linhas.delete(id);
    }
    for (const vista of detalhe.vistas) {
      if (!linhas.has(vista.id)) linhas.set(vista.id, linhaVez(vista.id));
      const linha = linhas.get(vista.id);
      linha.mostrar(vista);
      if (linha.elemento.parentNode !== vezes) vezes.append(linha.elemento);
    }
    tituloVezes.parentNode.hidden = !foiVisto();
  }

  function linhaVez(id) {
    let vista;
    const mudar = (data) => {
      if (data !== vista.data) app.registrar('mudarData', { id, data_assistido: data });
    };
    const valida = () => entrada.value >= '1900-01-01' && entrada.value <= dados.hoje;
    const entrada = criar('input', {
      type: 'date',
      // Ao digitar o ano, o campo passa por datas incompletas: elas são ignoradas até sair do campo.
      onchange: () => { if (valida()) mudar(entrada.value); },
      onblur: () => {
        if (entrada.value && !valida()) app.avisar('A data não pode ser futura.');
        if (!valida()) entrada.value = vista.data;
      },
    });
    const rotulo = criar('span');
    const naoLembro = criar('button', { type: 'button', class: 'botao-texto', onclick: () => mudar('') }, 'Não lembro');
    const semData = criar('span', { class: 'sem-data' }, 'sem data');
    const elementoLinha = criar('div', { class: 'vez' },
      criar('label', {}, rotulo, entrada), naoLembro, semData,
      criar('button', {
        type: 'button', class: 'botao-texto',
        onclick: () => {
          // A linha some e a de baixo sobe: o segundo toque cairia nela. Por isso a chave é a mesma para todas.
          if (!repetido('desmarcar')) app.desmarcar(codigo.serie_id, [vista], `${nomeCurto} desmarcado.`);
        },
      }, 'Desmarcar'));
    return {
      elemento: elementoLinha,
      mostrar(nova) {
        vista = nova;
        rotulo.textContent = `${nova.rodada}ª vez`;
        entrada.max = dados.hoje;
        naoLembro.hidden = !nova.data;
        semData.hidden = Boolean(nova.data);
        if (document.activeElement !== entrada) entrada.value = nova.data;
      },
    };
  }

  function desenharSobre() {
    const doTmdb = notaTmdb(info.nota_tmdb, info.votos_tmdb);
    sobre.replaceChildren(ficha([
      ['Exibição', info.data_exibicao ? dataPorExtenso(info.data_exibicao) : 'sem data'],
      ['Duração', detalhe.minutos ? `${detalhe.minutos} min` : 'não informada'],
      ['Nota no TMDB', doTmdb && (foiVisto() || mostrar.nota ? doTmdb : botaoMostrar('nota', 'Mostrar nota'))],
      ['Atores convidados', info.convidados.join(', ')],
    ]));
  }

  return { elemento, atualizar, existe: (novos) => Boolean(detalharEpisodio(novos, codigo)) };
}
