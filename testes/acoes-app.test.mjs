// O que o aparelho mostra antes da resposta tem de ser igual ao que a API grava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarApi } from './apoio/simulador.mjs';
import { criarSincronia } from '../app/js/sincronia.js';
import { detalharEpisodio, detalharSerie } from '../app/js/calculos.js';

const item = (episodio, rodada = 1, data = '2026-01-01') => ({
  id: crypto.randomUUID(), serie_id: 10, temporada: 1, episodio, rodada, data_assistido: data,
});
const semHorario = (d) => ({
  series: d.series, episodios: d.episodios, elenco: d.elenco,
  visualizacoes: d.visualizacoes.map(({ criado_em, ...v }) => v).sort((a, b) => (a.id < b.id ? -1 : 1)),
});

async function preparar() {
  const api = criarApi((url) => {
    const corpo = {
      id: Number(url.pathname.split('/')[3]), name: 'Série', status: 'Ended', seasons: [{ season_number: 1 }],
      'season/1': { episodes: [1, 2, 3].map((n) => ({ episode_number: n, name: `E${n}`, air_date: '2020-01-01', runtime: 40 })) },
    };
    return [200, corpo];
  });
  api.executar('prepararPlanilha()');
  let copia = null;
  let fila = [];
  let recusadas = [];
  const recusas = [];
  const s = criarSincronia({
    chamar: async (acao, dados) => {
      const r = api.chamar(acao, dados);
      if (!r.ok) throw Object.assign(new Error(r.erro.mensagem), { codigo: r.erro.codigo });
      return r.dados;
    },
    armazem: {
      lerFila: () => structuredClone(fila), mudarFila: (f) => { fila = structuredClone(f(structuredClone(fila))); },
      lerRecusadas: () => structuredClone(recusadas), mudarRecusadas: (f) => { recusadas = structuredClone(f(structuredClone(recusadas))); },
      lerCopia: async () => structuredClone(copia), salvarCopia: async (d) => { copia = structuredClone(d); },
    },
    aoMudar() {}, aoRecusar: (e) => recusas.push(e.message), agendar() {},
  });
  await s.sincronizar({ recarregar: true });
  await s.adicionarSerie(10);
  async function conferir(acao, dados) {
    const registrada = s.registrar(acao, dados);
    const naHora = semHorario(s.dados());
    await s.sincronizar();
    assert.deepEqual(recusas, [], acao);
    assert.deepEqual(semHorario(s.dados()), naHora, `${acao}: depois de enviar`);
    assert.deepEqual(semHorario(api.chamar('carregar', {}).dados), naHora, `${acao}: na planilha`);
    return registrada;
  }
  return { s, conferir };
}

test('cada ação tem no aparelho o mesmo efeito da API', async () => {
  const { s, conferir } = await preparar();
  const itens = [item(1), item(2), item(3)];
  await conferir('marcar', { itens });
  await conferir('mudarData', { id: itens[0].id, data_assistido: '' });
  await conferir('desmarcar', { ids: [itens[2].id] });
  await conferir('marcar', { itens: [item(3)] });
  await conferir('novaRodada', { serie_id: 10, rodada: 2, itens: [] });
  await conferir('marcar', { itens: [item(1, 2)] });
  await conferir('desfazerRodada', { serie_id: 10, rodada: 2 });
  await conferir('novaRodada', { serie_id: 10, rodada: 2, itens: [item(1, 2), item(2, 2), item(3, 2)] });
  await conferir('salvarSerie', { serie_id: 10, minha_nota: 4, anotacao: '=boa', streaming_assistido: 'Max', abandonada: true });
  await conferir('salvarSerie', { serie_id: 10, minha_nota: '', abandonada: false });
  await conferir('salvarEpisodio', { serie_id: 10, temporada: 1, episodio: 2, minha_nota: 5, comentario: 'oi', duracao_manual: 55 });
  await conferir('removerSerie', { serie_id: 10 });
  assert.equal(s.dados().series.length, 0);
});

test('adicionar de novo recupera o histórico, mesmo com a remoção ainda na fila', async () => {
  const { s, conferir } = await preparar();
  await conferir('marcar', { itens: [item(1)] });
  s.registrar('removerSerie', { serie_id: 10 });
  await s.adicionarSerie(10);
  await s.sincronizar({ recarregar: true });
  assert.equal(s.dados().series.length, 1);
  assert.equal(s.dados().visualizacoes.length, 1);
});

test('marcar enquanto uma série é adicionada não se perde', async () => {
  const { s } = await preparar();
  const adicao = s.adicionarSerie(11);
  s.registrar('marcar', { itens: [item(1)] });
  await adicao;
  await s.sincronizar();
  assert.equal(s.dados().series.length, 2);
  assert.equal(s.dados().visualizacoes.length, 1);
  assert.equal(s.situacao().pendentes, 0);
});

test('página da série e do episódio: vezes, horas e datas', () => {
  const ep = (temporada, episodio, mais) => ({ serie_id: 1, temporada, episodio, data_exibicao: '2020-01-01', duracao_tmdb: 60, ...mais });
  const v = (temporada, episodio, rodada, data) => ({ id: `${temporada}-${episodio}-${rodada}`, serie_id: 1, temporada, episodio, rodada, data_assistido: data });
  const dados = {
    hoje: '2026-12-30',
    series: [{ serie_id: 1, nome: 'A', situacao_tmdb: 'Ended', rodada_atual: 2 }],
    episodios: [ep(0, 1), ep(1, 1), ep(1, 2, { duracao_tmdb: '' }), ep(1, 3, { data_exibicao: '2027-01-01' })],
    visualizacoes: [v(0, 1, 1, ''), v(1, 1, 1, '2025-02-01'), v(1, 2, 1, '2025-01-01'), v(1, 1, 2, '2026-01-01')],
  };
  const s = detalharSerie(dados, 1);
  assert.deepEqual(
    [s.vistos, s.exibidos, s.vezes, s.minutos_vistos, s.minutos_faltam, s.primeira_data, s.ultima_data, s.total_episodios, s.total_temporadas],
    [1, 2, 1, 240, 60, '2025-01-01', '2026-01-01', 3, 1],
  );
  assert.deepEqual(s.temporadas.map((t) => t.temporada), [0, 1]);
  assert.deepEqual(s.vistas_da_rodada.map((x) => x.id), ['1-1-2']);

  const e = detalharEpisodio(dados, { serie_id: 1, temporada: 1, episodio: 2 });
  assert.deepEqual([e.visto_na_rodada, e.exibido, e.minutos, e.vistas.length], [false, true, 0, 1]);
  assert.equal(detalharEpisodio(dados, { serie_id: 1, temporada: 9, episodio: 9 }), null);
  assert.equal(detalharSerie(dados, 2), null);
});
