// Cartão final da retrospectiva como imagem PNG, desenhado no próprio aparelho.
// Não usa pôster: imagem de outro site impede o navegador de gerar o arquivo.

import { criar } from './dom.js';

const LARGURA = 1080;
const ALTURA = 1920;
const MARGEM = 84;
const UTIL = LARGURA - 2 * MARGEM;
const ESPACO = 48;
const ESPERA_LETRA_MS = 3000;
const LINHAS_POR_VALOR = 2;

// "condensed" é a largura de 75%.
const FONTES = {
  titulo: (px) => `650 ${px}px Archivo, system-ui, sans-serif`,
  grande: (px) => `850 condensed ${px}px Archivo, system-ui, sans-serif`,
  rotulo: (px) => `400 ${px}px Archivo, system-ui, sans-serif`,
  valor: (px) => `750 ${px}px Archivo, system-ui, sans-serif`,
};

/**
 * Quebra o texto em linhas que cabem em `largura`. `medir(texto)` devolve a largura do texto.
 * Palavra maior que a linha é partida; o que passar de `maximo` linhas termina em reticências.
 * `fim` é um complemento que nunca é cortado, como o número do episódio.
 */
export function quebrarLinhas(texto, medir, largura, maximo, fim = '') {
  const linhas = [];
  let linha = '';
  for (const palavra of (texto + fim).split(' ')) {
    const junto = linha ? `${linha} ${palavra}` : palavra;
    if (medir(junto) <= largura) {
      linha = junto;
      continue;
    }
    if (linha) linhas.push(linha);
    linha = '';
    for (const letra of palavra) {
      if (linha && medir(linha + letra) > largura) {
        linhas.push(linha);
        linha = '';
      }
      linha += letra;
    }
  }
  linhas.push(linha);
  if (linhas.length <= maximo) return linhas;

  const letras = [...linhas[maximo - 1]];
  const cortada = () => `${letras.join('').trimEnd()}…${fim}`;
  while (letras.length && medir(cortada()) > largura) letras.pop();
  return [...linhas.slice(0, maximo - 1), cortada()];
}

/** Desenha { cor, titulo, grande, lista } em 1080 × 1920. `lista`: [rótulo, valor, complemento]. Devolve a imagem em PNG. */
export async function gerarCartao({ cor, titulo, grande, lista }) {
  await carregarLetra([titulo, grande, ...lista.flat()].join(' '));
  const tela = criar('canvas', { width: LARGURA, height: ALTURA });
  const c = tela.getContext('2d');
  c.fillStyle = cor;
  c.fillRect(0, 0, LARGURA, ALTURA);
  c.fillStyle = '#FFF';
  c.textBaseline = 'alphabetic';

  const medirCom = (fonte) => {
    c.font = fonte;
    return (texto) => c.measureText(texto).width;
  };
  let tamanho = 290;
  while (tamanho > 80 && medirCom(FONTES.grande(tamanho))(grande) > UTIL) tamanho -= 10;

  const linhas = lista.map(([rotulo, valor, fim = '']) => {
    const espaco = UTIL - medirCom(FONTES.rotulo(44))(rotulo) - ESPACO;
    // Tenta em uma linha só, com a letra um pouco menor, antes de quebrar.
    const px = [56, 50, 44].find((t) => medirCom(FONTES.valor(t))(valor + fim) <= espaco) ?? 48;
    const partes = quebrarLinhas(valor, medirCom(FONTES.valor(px)), espaco, LINHAS_POR_VALOR, fim);
    return { rotulo, partes, px, altura: 76 + partes.length * 58 };
  });

  const alturaTopo = 60 + 50 + tamanho * 0.72 + 60;
  const total = alturaTopo + linhas.reduce((soma, l) => soma + l.altura, 0);
  let y = (ALTURA - total) / 2;

  c.font = FONTES.titulo(62);
  c.fillText(titulo, MARGEM, y + 50);
  c.font = FONTES.grande(tamanho);
  c.fillText(grande, MARGEM - tamanho * 0.02, y + 110 + tamanho * 0.72);
  y += alturaTopo;

  for (const { rotulo, partes, px, altura } of linhas) {
    c.textAlign = 'left';
    c.font = FONTES.rotulo(44);
    c.fillText(rotulo, MARGEM, y + 82);
    c.textAlign = 'right';
    c.font = FONTES.valor(px);
    partes.forEach((parte, i) => c.fillText(parte, LARGURA - MARGEM, y + 82 + i * 58));
    y += altura;
    c.fillStyle = '#6F879B';
    c.fillRect(MARGEM, y - 3, UTIL, 3);
    c.fillStyle = '#FFF';
  }

  c.textAlign = 'left';
  c.font = FONTES.valor(40);
  c.fillText('Séries em Dia', MARGEM, ALTURA - 110);

  return new Promise((resolver, recusar) => {
    tela.toBlob((imagem) => (imagem ? resolver(imagem) : recusar(new Error('O navegador não gerou a imagem.'))), 'image/png');
  });
}

/** O desenho não espera a letra sozinho. Sem internet ou com demora, segue com a letra do aparelho. */
async function carregarLetra(texto) {
  const letras = Promise.all(Object.values(FONTES).map((fonte) => document.fonts.load(fonte(50), texto))).catch(() => {});
  await Promise.race([letras, new Promise((seguir) => { setTimeout(seguir, ESPERA_LETRA_MS); })]);
}

/** Abre as opções do aparelho ou, onde isso não existe, baixa o arquivo. Devolve compartilhado, cancelado ou baixado. */
export async function compartilharCartao(imagem, nome) {
  const arquivos = { files: [new File([imagem], nome, { type: 'image/png' })] };
  if (navigator.canShare?.(arquivos)) {
    try {
      await navigator.share(arquivos);
      return 'compartilhado';
    } catch (erro) {
      // Desistiu, ou tocou de novo com as opções já abertas.
      if (erro.name === 'AbortError' || erro.name === 'InvalidStateError') return 'cancelado';
      console.warn(erro);
    }
  }
  const endereco = URL.createObjectURL(imagem);
  const link = criar('a', { href: endereco, download: nome });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 60000);
  return 'baixado';
}
