import test from 'node:test';
import assert from 'node:assert/strict';
import { montarMapa } from '../app/js/calculos.js';

const serie = (serie_id, mais) => ({ serie_id, nome: `S${serie_id}`, situacao_tmdb: 'Ended', rodada_atual: 1, abandonada: false, ...mais });
const ep = (serie_id, temporada, episodio, data_exibicao = '2020-01-01') => ({ serie_id, temporada, episodio, data_exibicao, duracao_tmdb: 40 });
const vista = (serie_id, temporada, episodio, data_assistido, mais) => ({ serie_id, temporada, episodio, rodada: 1, data_assistido, criado_em: '', ...mais });
const montar = (dados) => montarMapa({ hoje: '2026-12-30', series: [], episodios: [], visualizacoes: [], ...dados });

test('mapa: estado de cada episódio, sem especiais e com futuro à parte', () => {
  const [s] = montar({
    series: [serie(1)],
    episodios: [ep(1, 0, 1), ep(1, 1, 1), ep(1, 1, 2), ep(1, 1, 3), ep(1, 2, 1, '2027-01-01'), ep(1, 2, 2, '')],
    visualizacoes: [vista(1, 1, 1, '2026-01-01')],
  });
  assert.deepEqual(s.temporadas.map((t) => t.episodios.map((e) => e.estado)), [['visto', 'proximo', 'nao_visto'], ['futuro', 'futuro']]);
  assert.equal(s.faltam, 2);
  assert.deepEqual(s.proximo, { temporada: 1, episodio: 2 });
});

test('mapa: só a rodada atual conta como vista', () => {
  const [s] = montar({
    series: [serie(1, { rodada_atual: 2 })],
    episodios: [ep(1, 1, 1), ep(1, 1, 2)],
    visualizacoes: [vista(1, 1, 1, '2025-01-01'), vista(1, 1, 2, '2025-01-01'), vista(1, 1, 1, '2026-01-01', { rodada: 2 })],
  });
  assert.deepEqual(s.temporadas[0].episodios.map((e) => e.estado), ['visto', 'proximo']);
});

test('mapa: última vista primeiro; no mesmo dia, a marcada por último; sem vista, a adicionada por último', () => {
  const ordem = montar({
    series: [serie(1), serie(2), serie(3), serie(4, { adicionada_em: '2026-01-01T' }), serie(5, { adicionada_em: '2026-02-01T' })],
    episodios: [1, 2, 3, 4, 5].map((id) => ep(id, 1, 1)),
    visualizacoes: [
      vista(1, 1, 1, '2026-05-01'),
      vista(2, 1, 1, '2026-06-01', { criado_em: '2026-06-01T10' }),
      vista(3, 1, 1, '2026-06-01', { criado_em: '2026-06-01T11' }),
    ],
  }).map((s) => s.serie_id);
  assert.deepEqual(ordem, [3, 2, 1, 5, 4]);
});
