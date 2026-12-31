// Retrospectiva do ano: uma tela por destaque e o cartão final para compartilhar. Ocupa a tela toda, sem abas.

import { calcularRetrospectiva } from '../calculos.js';
import { compartilharCartao, gerarCartao } from '../cartao.js';
import { criar, manterFoco, pintar } from '../dom.js';
import { contar, dataPorExtenso, decimal, horas, nomePais } from '../formatos.js';

// Do maior para o menor: vale o primeiro em que o texto cabe.
const TAMANHOS = [116, 104, 92, 80, 66, 56, 48, 40, 34];
// No cartão, a lista é que ocupa espaço: se não couber, a tela rola.
const TAMANHOS_CARTAO = [92, 80, 66];

/**
 * Textos de cada tela, a partir de calcularRetrospectiva(). Sem o dado, a tela não entra.
 * A última é sempre o cartão final, a única com `lista`.
 */
export function montarPaginas(retro, corDaSerie) {
  const { ano, horas: total, serie, genero, melhor_episodio: melhor, ator, pais, maratona } = retro;
  const tempo = tempoRedondo(total.minutos);
  const codigo = melhor && `T${melhor.temporada} E${melhor.episodio}`;
  const dia = dataPorExtenso(maratona.data).slice(0, 5);
  const episodios = contar(total.episodios, 'episódio', 'episódios');
  const pagina = (cor, titulo, grande, texto) => ({ cor, titulo, grande, texto });

  return [
    total.minutos > 0 && pagina('#0B5FB0', 'Você passou na frente da tela', tempo,
      `${episodios} de ${contar(total.series, 'série', 'séries')}.${total.minutos_revendo ? ` ${horas(total.minutos_revendo)} foram revendo o que já conhecia.` : ''}`),
    serie && pagina(corDaSerie, 'A série do seu ano foi', serie.nome,
      `${horas(serie.minutos)} com ela, ${serie.percentual}% de tudo o que você viu.`),
    genero && pagina('#6B2FA0', 'O gênero que mais apareceu', genero.nome, `${horas(genero.minutos)} no ano.`),
    melhor && pagina('#00665A', 'O melhor episódio que você viu', decimal(melhor.nota), `${melhor.serie}, ${codigo}, pela nota do TMDB.`),
    ator && pagina('#8E1F5B', 'Quem mais esteve na sua sala', ator.nome,
      `Em ${contar(ator.series, 'série', 'séries')}, ${horas(ator.minutos)} ao todo.`),
    pais && pagina('#7A4E00',
      pais.paises > 1 ? `Suas histórias vieram de ${pais.paises} países. O principal` : 'Suas histórias vieram de um só país',
      nomePais(pais.codigo), `${horas(pais.minutos)} de séries de lá.`),
    pagina('#B3301A', 'Sua maior maratona', `${maratona.episodios}\u00a0ep.`, `${maratona.episodios > 1 ? 'Todos no' : 'No'} dia ${dia}.`),
    {
      cor: '#10233A',
      titulo: `Seu ${ano} em séries`,
      grande: total.minutos > 0 ? tempo : episodios,
      lista: [
        serie && ['Série', serie.nome],
        genero && ['Gênero', genero.nome],
        melhor && ['Melhor episódio', melhor.serie, `, ${codigo}`],
        ator && ['Ator ou atriz', ator.nome],
        pais && ['País', nomePais(pais.codigo)],
        ['Maratona', `${contar(maratona.episodios, 'episódio', 'episódios')} em ${dia}`],
      ].filter(Boolean),
    },
  ].filter(Boolean);
}

/** Horas inteiras, como no topo do Resumo. Menos de meia hora apareceria como 0 h: mostra os minutos. */
function tempoRedondo(minutos) {
  const inteiras = Math.round(minutos / 60);
  return inteiras ? `${inteiras.toLocaleString('pt-BR')}\u00a0h` : `${Math.round(minutos)}\u00a0min`;
}

export function telaRetrospectiva(ano, app) {
  const marcas = criar('div', { class: 'retro-marcas', 'aria-hidden': 'true' });
  const conteudo = criar('div', { class: 'retro-conteudo', 'aria-live': 'polite' });
  const botoes = criar('div', { class: 'retro-botoes' });
  const elemento = criar('div', { class: 'retro' },
    criar('div', { class: 'retro-coluna' },
      marcas,
      criar('div', { class: 'retro-topo' },
        criar('h1', {}, `Retrospectiva ${ano}`),
        criar('button', { type: 'button', onclick: app.voltarAoResumo }, 'Fechar')),
      conteudo,
      botoes));

  let paginas = [];
  let atual = 0;
  let desenhada = '';
  // Fica pronto antes do toque: o navegador só abre o compartilhamento logo depois dele.
  let cartao = null;

  function atualizar(dados) {
    const retro = calcularRetrospectiva(dados, ano);
    const cor = dados.series.find((s) => s.serie_id === retro.serie?.serie_id)?.cor;
    paginas = montarPaginas(retro, cor);
    atual = Math.min(atual, paginas.length - 1);
    desenhar();
  }

  function irPara(numero) {
    atual = numero;
    desenhar();
    elemento.scrollTop = 0;
  }

  function desenhar() {
    // A atualização por trás, sem mudança, não pode refazer a tela nem o cartão.
    const assinatura = JSON.stringify([atual, paginas]);
    if (assinatura === desenhada) return;
    desenhada = assinatura;

    const pagina = paginas[atual];
    const ultima = atual === paginas.length - 1;
    pintar(elemento, pagina.cor);
    marcas.replaceChildren(...paginas.map((_, i) => criar('i', { class: i <= atual && 'vista' })));
    conteudo.replaceChildren(
      criar('p', { class: 'retro-titulo' }, pagina.titulo),
      criar('p', { class: 'retro-grande' }, pagina.grande),
      ultima
        ? criar('dl', { class: 'retro-lista' }, pagina.lista.map(([rotulo, valor, fim = '']) => criar('div', {}, criar('dt', {}, rotulo), criar('dd', {}, valor + fim))))
        : criar('p', { class: 'retro-texto' }, pagina.texto));
    manterFoco(botoes, () => botoes.replaceChildren(...[
      ultima && botao('compartilhar', 'Compartilhar', compartilhar, 'cheio largo'),
      atual > 0 && botao('anterior', 'Anterior', () => irPara(atual - 1)),
      ultima ? botao('proximo', 'Voltar ao resumo', app.voltarAoResumo, 'maior') : botao('proximo', 'Próximo', () => irPara(atual + 1), 'cheio maior'),
    ].filter(Boolean)));
    cartao = ultima ? prepararCartao(pagina) : null;
    ajustarTamanho();
    // A letra definitiva pode chegar depois do desenho e tem outra largura.
    document.fonts.ready.then(ajustarTamanho);
  }

  function prepararCartao(pagina) {
    const pronto = gerarCartao(pagina);
    // O erro é mostrado no toque; aqui só evita o aviso de promessa sem tratamento.
    pronto.catch(() => {});
    return pronto;
  }

  async function compartilhar() {
    try {
      const resultado = await compartilharCartao(await cartao, `series-em-dia-${ano}.png`);
      if (resultado === 'baixado') app.avisar('Imagem salva nos downloads deste aparelho.');
    } catch (erro) {
      console.error(erro);
      app.avisar('Não consegui gerar a imagem. Tente de novo.');
      if (atual === paginas.length - 1) cartao = prepararCartao(paginas[atual]);
    }
  }

  /** Diminui a letra até nenhuma palavra passar da largura e a tela não precisar de rolagem. */
  function ajustarTamanho() {
    const grande = conteudo.querySelector('.retro-grande');
    if (!grande || !elemento.isConnected) return;
    grande.classList.remove('partir');
    for (const tamanho of paginas[atual].lista ? TAMANHOS_CARTAO : TAMANHOS) {
      grande.style.fontSize = `${tamanho}px`;
      if (grande.scrollWidth <= grande.clientWidth && elemento.scrollHeight <= elemento.clientHeight) return;
    }
    // Nem a menor letra coube: uma palavra comprida demais pode ser partida.
    grande.classList.add('partir');
  }

  new ResizeObserver(ajustarTamanho).observe(elemento);

  return { elemento, atualizar, existe: (dados) => calcularRetrospectiva(dados, ano) !== null };
}

const botao = (foco, texto, aoTocar, classe) => criar('button', { type: 'button', class: classe, 'data-foco': foco, onclick: aoTocar }, texto);
