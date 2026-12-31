// Contas que só as telas Resumo e Notas usam, além das de calcularResumo().
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { detalharPeriodo, emDiasEHoras, montarQuadroNotas } from '../app/js/calculos.js';

const entrada = JSON.parse(readFileSync(new URL('./dados/entrada.json', import.meta.url), 'utf8'));
const serie = (mais = {}) => ({ serie_id: 1, nome: 'Série A', generos: [], elenco: [], rodada_atual: 1, abandonada: false, ...mais });
const ep = (temporada, episodio, nota_tmdb, mais = {}) => ({
  serie_id: 1, temporada, episodio, nota_tmdb, votos_tmdb: 50, duracao_tmdb: 40, data_exibicao: '2020-01-01', ...mais,
});
const visto = (temporada, episodio, mais = {}) => ({ serie_id: 1, temporada, episodio, rodada: 1, data_assistido: '2026-01-05', ...mais });
const montar = (series, episodios, visualizacoes) => ({ hoje: '2026-12-30', series, episodios, visualizacoes });

test('período: gênero principal, dia mais forte e séries por ator, com os dados de teste', () => {
  const r = detalharPeriodo(entrada, 2026);
  assert.deepEqual(r.genero_principal, { nome: 'Drama', percentual: 47 });
  assert.equal(r.dia_mais_forte, 6);
  assert.deepEqual(r.series_por_ator, {
    'Davi Sarmento': 2, 'Carmen Ibarra': 1, 'Lia Fontenele': 2, 'Rute Azevedo': 2, 'Iago Teles': 1, 'Noemi Prates': 2,
  });
  assert.equal(detalharPeriodo(entrada, 'tudo').series_por_ator['Carmen Ibarra'], 2);
});

test('período: sem data e sem gênero não inventa destaque', () => {
  const r = detalharPeriodo(montar([serie()], [ep(1, 1, 8)], [visto(1, 1, { data_assistido: '' })]), 'tudo');
  assert.deepEqual(r, { genero_principal: null, dia_mais_forte: null, series_por_ator: {} });
});

test('dias e horas: arredonda antes de separar', () => {
  assert.deepEqual(emDiasEHoras(6127), { dias: 4, horas: 6 });
  assert.deepEqual(emDiasEHoras(1430), { dias: 1, horas: 0 });
  assert.deepEqual(emDiasEHoras(0), { dias: 0, horas: 0 });
});

test('quadro: ordem e médias dos dados de teste', () => {
  assert.deepEqual(montarQuadroNotas(entrada).map((s) => [s.nome, s.media.toFixed(1)]), [
    ['Farol Apagado', '8.6'], ['Chave Mestra', '8.3'], ['Maré Baixa', '8.2'], ['Plantão da Madrugada', '7.8'],
    ['Órbita Fria', '7.8'], ['Os Vizinhos do 302', '7.4'], ['Cozinha de Guerra', '6.9'],
  ]);
});

test('quadro: não revela nota de episódio não visto; poucos votos aparecem', () => {
  const [s] = montarQuadroNotas(montar([serie()],
    [ep(1, 1, 8.5, { votos_tmdb: 2 }), ep(1, 2, 9.9), ep(1, 3, 0)], [visto(1, 1), visto(1, 3)]));
  assert.deepEqual(s.temporadas[0].episodios, [
    { episodio: 1, visto: true, nota: 8.5, faixa: 4 },
    { episodio: 2, visto: false, nota: null, faixa: null },
    { episodio: 3, visto: true, nota: null, faixa: null },
  ]);
  assert.equal(s.media, 8.5);
});

test('quadro: nova rodada não esconde o que já foi visto; removida esconde', () => {
  const quadro = (vista) => montarQuadroNotas(montar([serie({ rodada_atual: 2 })], [ep(1, 1, 8)], [vista]));
  assert.equal(quadro(visto(1, 1))[0].temporadas[0].episodios[0].nota, 8);
  assert.deepEqual(quadro(visto(1, 1, { removido_em: '2026-02-01' })), []);
});

test('quadro: a cor segue a nota arredondada que aparece na tela', () => {
  const notas = [6.94, 6.95, 7.449, 7.5, 7.96, 8.449, 8.5];
  const [s] = montarQuadroNotas(montar([serie()], notas.map((n, i) => ep(1, i + 1, n)), notas.map((_, i) => visto(1, i + 1))));
  assert.deepEqual(s.temporadas[0].episodios.map((e) => e.faixa), [0, 1, 1, 2, 3, 3, 4]);
});

test('quadro: especiais só aparecem se vistos, no fim', () => {
  const episodios = [ep(0, 1, 7), ep(1, 1, 8)];
  const temporadas = (vistas) => montarQuadroNotas(montar([serie()], episodios, vistas))[0].temporadas.map((t) => t.temporada);
  assert.deepEqual(temporadas([visto(1, 1)]), [1]);
  assert.deepEqual(temporadas([visto(1, 1), visto(0, 1)]), [1, 0]);
});
