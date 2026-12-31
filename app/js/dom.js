// Montagem da tela. Texto entra sempre como texto, nunca como HTML.

const SVG = 'http://www.w3.org/2000/svg';

/** criar('button', { class: 'x', onclick: f }, 'texto', outroElemento). Atributo falso ou nulo é ignorado. */
export function criar(nome, atributos = {}, ...filhos) {
  const elemento = document.createElement(nome);
  for (const [chave, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (chave.startsWith('on')) elemento.addEventListener(chave.slice(2), valor);
    else elemento.setAttribute(chave, valor === true ? '' : valor);
  }
  elemento.append(...filhos.flat().filter((filho) => filho !== null && filho !== undefined && filho !== false && filho !== ''));
  return elemento;
}

export function criarSvg(desenho, atributos) {
  const svg = document.createElementNS(SVG, 'svg');
  const todos = { 'aria-hidden': 'true', viewBox: '0 0 22 22', fill: 'none', stroke: 'currentColor', ...atributos };
  for (const [nome, valor] of Object.entries(todos)) svg.setAttribute(nome, valor);
  const traco = document.createElementNS(SVG, 'path');
  traco.setAttribute('d', desenho);
  svg.append(traco);
  return svg;
}

export const iconeVisto = (tamanho = 14) => criarSvg('M3 12l5 5L19 5', { width: tamanho, height: tamanho, 'stroke-width': 3.6 });

const COR_RESERVA = '#10233A';
export function pintar(elemento, cor) {
  elemento.style.setProperty('--cor', /^#[0-9a-f]{6}$/i.test(cor) ? cor : COR_RESERVA);
  return elemento;
}

/** Imagem do TMDB. Se não carregar, sai e deixa aparecer o que está por baixo. */
export function imagemTmdb(caminho, tamanho, largura, altura) {
  const imagem = criar('img', { alt: '', loading: 'lazy', decoding: 'async', width: largura, height: altura });
  imagem.addEventListener('error', () => imagem.remove());
  imagem.src = `https://image.tmdb.org/t/p/${tamanho}${caminho}`;
  return imagem;
}

// Um toque duplo sem querer chega como dois toques seguidos no mesmo botão.
export const TEMPO_ENTRE_TOQUES_MS = 500;

/** `repetido(chave)` diz se o mesmo botão acabou de ser tocado. Botões diferentes podem ser tocados em sequência rápida. */
export function criarFiltroDeToque(agora = Date.now) {
  let ultima = null;
  let quando = 0;
  return function repetido(chave) {
    const momento = agora();
    if (chave === ultima && momento - quando < TEMPO_ENTRE_TOQUES_MS) return true;
    ultima = chave;
    quando = momento;
    return false;
  };
}

/** Entrega um arquivo gerado no aparelho, pelos downloads do navegador. */
export function baixarArquivo(conteudo, nome) {
  const endereco = URL.createObjectURL(conteudo);
  const link = criar('a', { href: endereco, download: nome });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 60000);
}

/** Redesenha parte da tela sem perder o foco do teclado: os botões são reconhecidos por data-foco. */
export function manterFoco(raiz, redesenhar) {
  const foco = raiz.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
  redesenhar();
  if (foco) raiz.querySelector(`[data-foco="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}

/** Mantém a ordem anterior de uma lista já aberta: o item não pode fugir do dedo depois do toque. */
export function criarOrdemFixa() {
  let ordem = [];
  return {
    soltar() { ordem = []; },
    aplicar(series) {
      if (ordem.length) {
        const posicao = new Map(ordem.map((id, i) => [id, i]));
        series.sort((a, b) => (posicao.get(a.serie_id) ?? -1) - (posicao.get(b.serie_id) ?? -1));
      }
      ordem = series.map((s) => s.serie_id);
      return series;
    },
  };
}
