// Próximos: para assistir agora e o que vai estrear.

import { SITUACAO, listarEstreias, montarMapa } from '../calculos.js';
import { criar, criarOrdemFixa, iconeVisto, manterFoco, pintar } from '../dom.js';
import { diaDe, emDias, juntar, mesDe } from '../formatos.js';

export function telaProximos({ aoMarcar }) {
  const ordem = criarOrdemFixa();
  const agora = criar('div', { class: 'faixas' });
  const estreias = criar('div', { class: 'estreias' });
  const elemento = criar('div', {},
    criar('h1', { class: 'titulo' }, 'Próximos'),
    criar('h2', { class: 'secao' }, 'Para assistir agora'), agora,
    criar('h2', { class: 'secao secao-estreias' }, 'Vão estrear'), estreias);

  function atualizar(dados) {
    const mapa = ordem.aplicar(montarMapa(dados));
    const catalogo = new Map(dados.series.map((s) => [s.serie_id, s]));
    const nomes = new Map(mapa.map((s) => [s.serie_id, s.nome]));
    const assistindo = mapa.filter((s) => s.situacao === SITUACAO.ASSISTINDO);
    const futuras = listarEstreias(dados);

    manterFoco(agora, () => agora.replaceChildren(...(assistindo.length
      ? assistindo.map((s) => faixa(s, catalogo.get(s.serie_id)))
      : [criar('p', { class: 'mensagem' }, 'Nada pendente. As séries que você começar aparecem aqui.')])));
    estreias.replaceChildren(...(futuras.length
      ? futuras.map((e) => estreia(e, nomes.get(e.serie_id)))
      : [criar('p', { class: 'mensagem' }, 'Nenhuma estreia marcada para as suas séries.')]));
  }

  function faixa(serie, catalogo) {
    const { proximo } = serie;
    return pintar(criar('section', { class: 'faixa' },
      criar('span', { class: 'faixa-codigo' }, `T${proximo.temporada} E${proximo.episodio}`),
      criar('a', { href: `#/serie/${serie.serie_id}`, 'data-foco': `abrir-${serie.serie_id}` },
        criar('strong', {}, serie.nome),
        criar('span', {}, juntar(catalogo.streaming_assistido, serie.minutos_proximo && `${Math.round(serie.minutos_proximo)} min`))),
      criar('button', {
        type: 'button',
        'data-foco': `marcar-${serie.serie_id}`,
        'aria-label': `Marcar temporada ${proximo.temporada} episódio ${proximo.episodio} de ${serie.nome} como assistido`,
        onclick: () => aoMarcar({ serie_id: serie.serie_id, ...proximo, rodada: serie.rodada }, serie),
      }, iconeVisto(20))), catalogo.cor);
  }

  function estreia(episodio, nome) {
    const qual = episodio.temporada ? `Temporada ${episodio.temporada}` : 'Especial';
    return criar('a', { class: 'estreia', href: `#/serie/${episodio.serie_id}` },
      criar('span', { class: 'estreia-data' }, criar('strong', {}, diaDe(episodio.data_exibicao)), mesDe(episodio.data_exibicao)),
      criar('span', { class: 'estreia-nome' }, criar('strong', {}, nome), criar('span', {}, `${qual}, episódio ${episodio.episodio}`)),
      criar('span', { class: 'estreia-dias' }, emDias(episodio.dias)));
  }

  return { elemento, atualizar, abrir: ordem.soltar };
}
