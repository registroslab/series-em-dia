// Notas: os 10 melhores episódios vistos e o quadro de notas do TMDB por série.

import { calcularResumo, montarQuadroNotas } from '../calculos.js';
import { criar } from '../dom.js';
import { decimal } from '../formatos.js';
import { botaoVoltar, listaMelhores } from '../pecas.js';

const ESCALA = ['até 6,9', '7,0', '7,5', '8,0', '8,5 ou +'];

export function telaNotas(app) {
  const melhores = criar('div', { class: 'cartao' });
  const quadros = criar('div', { class: 'quadros' });
  const elemento = criar('div', { class: 'notas' },
    criar('div', { class: 'notas-topo' },
      criar('div', { class: 'barra-voltar' }, botaoVoltar(app.voltarAoResumo, 'Resumo')),
      criar('h1', { class: 'titulo' }, 'Notas dos episódios'),
      criar('h2', {}, 'Os 10 melhores'), melhores,
      criar('h2', { class: 'quadro-titulo' }, 'Quadro por série'),
      criar('p', { class: 'explicacao' }, 'Quanto mais escuro, maior a nota no TMDB. A nota só aparece depois que você assiste, para não estragar a surpresa.'),
      criar('ul', { class: 'escala', 'aria-label': 'Escala de cores' }, ESCALA.map((texto, i) => criar('li', { class: `nota-${i}` }, texto)))),
    quadros);

  function atualizar(dados) {
    const series = montarQuadroNotas(dados);
    melhores.replaceChildren(listaMelhores(calcularResumo(dados).top10));
    quadros.replaceChildren(...(series.length
      ? series.map(quadro)
      : [criar('p', { class: 'vazio' }, 'As séries que você começar aparecem aqui.')]));
  }

  return { elemento, atualizar, existe: () => true };
}

const quadro = (serie) => criar('section', { class: 'quadro' },
  criar('div', { class: 'quadro-topo' },
    criar('h3', {}, serie.nome), criar('span', {}, serie.media === null ? 'sem nota' : `média ${decimal(serie.media)}`)),
  serie.temporadas.map(({ temporada, episodios }) => criar('div', { class: 'quadro-temporada' },
    criar('span', {}, temporada ? `T${temporada}` : 'Esp'),
    criar('div', { class: 'quadro-notas' }, episodios.map(quadradinho)))));

function quadradinho({ episodio, visto, nota, faixa }) {
  const celula = (classe, situacao, texto = '') => criar('i', { class: classe, role: 'img', 'aria-label': `Episódio ${episodio}, ${situacao}` }, texto);
  if (!visto) return celula('nao-visto', 'não assistido');
  if (nota === null) return celula('sem-nota', 'ainda sem nota', '–');
  return celula(`nota-${faixa}`, `nota ${decimal(nota)}`, decimal(nota));
}
