// Peças usadas por mais de uma tela.

import { criar, criarSvg } from './dom.js';
import { decimal } from './formatos.js';

const ESTRELA = 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z';

/** Nota de 1 a 5. Tocar na nota atual tira a nota. `aoEscolher` recebe 1 a 5, ou '' para nenhuma. */
export function estrelas(nota, aoEscolher) {
  return criar('div', { class: 'estrelas', role: 'group', 'aria-label': 'Sua nota' }, [1, 2, 3, 4, 5].map((n) => criar('button', {
    type: 'button',
    'data-foco': `nota-${n}`,
    'aria-label': n === nota ? `Tirar a nota ${n}` : `Dar nota ${n}`,
    'aria-pressed': String(n === nota),
    onclick: () => aoEscolher(n === nota ? '' : n),
  }, criarSvg(ESTRELA, {
    width: 24, height: 24, viewBox: '0 0 24 24', fill: n <= nota ? 'currentColor' : 'none', 'stroke-width': 2, 'stroke-linejoin': 'round',
  }))));
}

/**
 * Campo que grava ao sair dele. Fica fixo na tela: `mostrar(valor)` não mexe no que está sendo digitado.
 * `converter` devolve o valor a gravar, ou null se for inválido.
 */
export function campo({ rotulo, linhas, atributos = {}, aoSalvar, converter = (texto) => texto }) {
  let gravado = '';
  const entrada = criar(linhas ? 'textarea' : 'input', { ...(linhas ? { rows: linhas, maxlength: 2000 } : {}), ...atributos });
  entrada.addEventListener('change', () => {
    const valor = converter(entrada.value.trim());
    if (valor === null) entrada.value = gravado;
    else if (String(valor) !== gravado) {
      gravado = String(valor);
      aoSalvar(valor);
    }
  });
  return {
    elemento: criar('label', { class: 'campo' }, rotulo, entrada),
    mostrar(valor) {
      if (document.activeElement === entrada) return;
      gravado = String(valor ?? '');
      entrada.value = gravado;
    },
  };
}

/** Pergunta antes de algo difícil de desfazer. Devolve uma promessa com true ou false. */
export function confirmar(texto, acao) {
  return new Promise((resolver) => {
    const janela = criar('dialog', { class: 'confirmacao', 'aria-label': 'Confirmação' },
      criar('p', {}, texto),
      criar('div', { class: 'botoes' },
        criar('button', { type: 'button', class: 'botao botao-vazado', onclick: () => janela.close('nao') }, 'Cancelar'),
        criar('button', { type: 'button', class: 'botao botao-perigo', onclick: () => janela.close('sim') }, acao)));
    janela.addEventListener('close', () => {
      janela.remove();
      resolver(janela.returnValue === 'sim');
    });
    document.body.append(janela);
    janela.showModal();
  });
}

/** Lista de "rótulo: valor". Linha sem valor não aparece. */
export function ficha(linhas) {
  return criar('dl', { class: 'ficha' }, linhas.filter(([, valor]) => valor).flatMap(([rotulo, valor]) => [
    criar('dt', {}, rotulo), criar('dd', {}, valor),
  ]));
}

export function botaoVoltar(aoVoltar, texto = 'Voltar') {
  return criar('button', { type: 'button', class: 'botao voltar', onclick: aoVoltar },
    criarSvg('M10 4l-6 7 6 7M4 11h15', { width: 16, height: 16, 'stroke-width': 2.6 }), texto);
}

/** Lista dos melhores episódios, no formato de `top10` de calculos.js. */
export function listaMelhores(episodios) {
  if (!episodios.length) return criar('p', { class: 'vazio' }, 'Nenhum episódio visto com nota suficiente no TMDB.');
  return criar('ol', { class: 'melhores' }, episodios.map((e) => criar('li', {},
    criar('strong', {}, decimal(e.nota)),
    criar('span', {}, e.serie),
    criar('small', {}, `T${e.temporada} E${e.episodio}`))));
}
