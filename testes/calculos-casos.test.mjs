// Casos de borda dos cálculos, que o caso completo de testes/dados não cobre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  analisarSeries, calcularResumo, calcularRetrospectiva, listarEstreias, listarSemDuracao, ordenarMapa, proximosEpisodios,
} from '../app/js/calculos.js';

const HOJE = '2026-12-30';
const serie = (extra = {}) => ({
  serie_id: 1, nome: 'Série A', generos: ['Drama'], paises: ['BR'], elenco: ['Ana'], streaming_assistido: 'Max',
  situacao_tmdb: 'Returning Series', abandonada: false, rodada_atual: 1, ...extra,
});
const ep = (episodio, extra = {}) => ({
  serie_id: 1, temporada: 1, episodio, duracao_tmdb: 50, duracao_manual: '', nota_tmdb: 8, votos_tmdb: 50,
  data_exibicao: '2020-01-01', ...extra,
});
const visto = (episodio, data_assistido = '2026-12-01', extra = {}) => ({
  serie_id: 1, temporada: 1, episodio, rodada: 1, data_assistido, ...extra,
});
const montar = (series, episodios, visualizacoes = [], hoje = HOJE) => ({ hoje, series, episodios, visualizacoes });
const situacaoDe = (...partes) => analisarSeries(montar(...partes))[0].situacao;

test('lista vazia: tudo zerado, sem NaN e sem ano como opção', () => {
  const vazio = montar([], []);
  const r = calcularResumo(vazio);
  assert.deepEqual(Object.values(r.total), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(r.comparacao, { minutos_2026: 0, minutos_2025_mesmo_periodo: 0, variacao_pct: null });
  assert.deepEqual(Object.keys(r.periodo), ['tudo']);
  assert.deepEqual(r.periodo.tudo.maratona, { episodios: 0, datas: [] });
  assert.deepEqual(r.top10, []);
  assert.deepEqual(r.paradas, []);
  assert.deepEqual(r.zerar_lista, { minutos: 0, ritmo_min_por_semana: 0, semanas: 0 });
  for (const f of [analisarSeries, proximosEpisodios, listarEstreias, listarSemDuracao]) assert.deepEqual(f(vazio), []);
  assert.equal(calcularRetrospectiva(vazio, 2026), null);
});

test('os cálculos não alteram os dados recebidos', () => {
  const dados = montar([serie()], [ep(2), ep(1)], [visto(1)]);
  const copia = structuredClone(dados);
  calcularResumo(dados);
  calcularRetrospectiva(dados, 2026);
  assert.deepEqual(dados, copia);
});

test('29 de fevereiro: compara com o ano anterior até 28 de fevereiro', () => {
  const r = calcularResumo(montar([serie()], [ep(1), ep(2), ep(3)],
    [visto(1, '2028-02-29'), visto(2, '2027-02-28'), visto(3, '2027-03-01')], '2028-02-29'));
  assert.deepEqual(r.comparacao, { minutos_2028: 50, minutos_2027_mesmo_periodo: 50, variacao_pct: 0 });
  assert.equal(r.por_mes[2028][1], 50);
  assert.equal(r.periodo[2028].por_dia_semana_seg_a_dom[1], 50, '29/02/2028 é terça');
});

test('28 de fevereiro: o dia 29 do ano bissexto anterior fica fora', () => {
  const r = calcularResumo(montar([serie()], [ep(1), ep(2)], [visto(1, '2028-02-29'), visto(2, '2028-02-28')], '2029-02-28'));
  assert.equal(r.comparacao.minutos_2028_mesmo_periodo, 50);
});

test('episódio futuro ou sem data de exibição não falta nem é o próximo', () => {
  const dados = montar([serie()], [ep(1), ep(2, { data_exibicao: '2026-12-31' }), ep(3, { data_exibicao: '' })], [visto(1)]);
  const [a] = analisarSeries(dados);
  assert.deepEqual([a.situacao, a.vistos, a.exibidos, a.faltam, a.proximo], ['em_dia', 1, 1, 0, null]);
  assert.equal(calcularResumo(dados).zerar_lista.minutos, 0);
  assert.deepEqual(listarEstreias(dados), [{ serie_id: 1, temporada: 1, episodio: 2, data_exibicao: '2026-12-31', dias: 1 }]);
});

test('série em dia volta para Assistindo no dia da estreia', () => {
  const partes = [[serie()], [ep(1), ep(2, { data_exibicao: '2026-12-31' })], [visto(1)]];
  assert.equal(situacaoDe(...partes, '2026-12-30'), 'em_dia');
  assert.equal(situacaoDe(...partes, '2026-12-31'), 'assistindo');
  assert.deepEqual(listarEstreias(montar(...partes, '2026-12-31')), []);
});

test('estreias: por data, sem abandonadas', () => {
  const dados = montar([serie(), serie({ serie_id: 2, nome: 'B' }), serie({ serie_id: 3, nome: 'C', abandonada: true })], [
    ep(1, { data_exibicao: '2027-02-01' }), ep(1, { serie_id: 2, data_exibicao: '2027-01-04' }),
    ep(1, { serie_id: 3, data_exibicao: '2027-01-01' }),
  ]);
  assert.deepEqual(listarEstreias(dados).map((e) => [e.serie_id, e.dias]), [[2, 5], [1, 33]]);
});

test('especiais: as horas contam, mas não progresso, situação nem faltam', () => {
  const especial = ep(1, { temporada: 0, duracao_tmdb: 90 });
  const dados = montar([serie()], [especial, ep(1)], [visto(1, HOJE, { temporada: 0 })]);
  const [a] = analisarSeries(dados);
  assert.deepEqual([a.situacao, a.vistos, a.exibidos, a.faltam], ['quero_ver', 0, 1, 1]);
  assert.deepEqual(a.proximo, { temporada: 1, episodio: 1 });
  assert.equal(calcularResumo(dados).total.minutos, 90);
  assert.equal(calcularResumo(montar([serie()], [especial, ep(1)], [visto(1)])).zerar_lista.minutos, 0);
});

test('duração: manual, depois TMDB, depois mediana da série', () => {
  const minutos = (episodios) => calcularResumo(montar([serie()], episodios, [visto(1)])).total.minutos;
  assert.equal(minutos([ep(1, { duracao_manual: 42 })]), 42);
  assert.equal(minutos([ep(1)]), 50);
  assert.equal(minutos([ep(1, { duracao_tmdb: '' }), ep(2, { duracao_tmdb: 20 }), ep(3, { duracao_tmdb: 30 }), ep(4, { duracao_tmdb: 90 })]), 30);
  assert.equal(minutos([ep(1, { duracao_tmdb: 0 }), ep(2, { duracao_tmdb: 20 }), ep(3, { duracao_tmdb: 30 })]), 25, 'quantidade par');
});

test('sem duração nenhuma: conta 0 e aparece no aviso uma vez só', () => {
  const dados = montar([serie({ rodada_atual: 2 })], [ep(1, { duracao_tmdb: '' })], [visto(1), visto(1, HOJE, { rodada: 2 })]);
  const r = calcularResumo(dados);
  assert.deepEqual([r.total.minutos, r.total.visualizacoes], [0, 2]);
  assert.deepEqual(listarSemDuracao(dados), [{ serie_id: 1, temporada: 1, episodio: 1 }]);
  const retro = calcularRetrospectiva(dados, 2026);
  assert.equal(retro.serie, null);
  assert.equal(retro.maratona.episodios, 1);
});

test('sem data: só no acumulado, fora de anos, semana, maratona, ritmo e paradas', () => {
  const dados = montar([serie()], [ep(1), ep(2), ep(3)], [visto(1, ''), visto(2, '')]);
  const r = calcularResumo(dados);
  assert.deepEqual([r.total.minutos, r.total.minutos_sem_data], [100, 100]);
  assert.deepEqual(Object.keys(r.periodo), ['tudo']);
  assert.deepEqual(r.periodo.tudo.por_dia_semana_seg_a_dom, [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(r.periodo.tudo.maratona, { episodios: 0, datas: [] });
  assert.deepEqual(r.paradas, []);
  assert.deepEqual(r.zerar_lista, { minutos: 50, ritmo_min_por_semana: 0, semanas: null });
  assert.equal(calcularRetrospectiva(dados, 2026), null);
});

test('abandonada: fora de zerar, paradas e próximos, mas as horas contam', () => {
  const dados = montar([serie({ abandonada: true })], [ep(1), ep(2)], [visto(1, '2026-01-10')]);
  const r = calcularResumo(dados);
  assert.equal(analisarSeries(dados)[0].situacao, 'abandonada');
  assert.equal(r.total.minutos, 50);
  assert.equal(r.zerar_lista.minutos, 0);
  assert.deepEqual(r.paradas, []);
  assert.deepEqual(proximosEpisodios(dados), []);
});

test('poucos votos: fora do ranking; 10 votos já entram', () => {
  const dados = montar([serie()], [ep(1, { nota_tmdb: 10, votos_tmdb: 9 }), ep(2, { nota_tmdb: 7, votos_tmdb: 10 }), ep(3, { nota_tmdb: '' })],
    [visto(1), visto(2), visto(3)]);
  assert.deepEqual(calcularResumo(dados).top10, [{ serie: 'Série A', temporada: 1, episodio: 2, nota: 7 }]);
  assert.equal(calcularRetrospectiva(dados, 2026).melhor_episodio.episodio, 2);
});

test('terceira rodada: soma as horas, não repete episódio e olha só a rodada atual', () => {
  const dados = montar([serie({ rodada_atual: 3, situacao_tmdb: 'Ended' })], [ep(1), ep(2)], [
    visto(1), visto(2), visto(1, '2026-12-02', { rodada: 2 }), visto(2, '2026-12-02', { rodada: 2 }), visto(1, '2026-12-03', { rodada: 3 }),
  ]);
  const r = calcularResumo(dados);
  assert.deepEqual(r.total, {
    minutos: 250, minutos_revendo: 150, minutos_sem_data: 0, visualizacoes: 5, episodios_diferentes: 2, series_completas: 1,
  });
  const [a] = analisarSeries(dados);
  assert.deepEqual([a.situacao, a.faltam, a.proximo.episodio], ['assistindo', 1, 2]);
  assert.equal(r.zerar_lista.minutos, 0, 'rever não aumenta a lista');
  assert.equal(r.top10.length, 2);
});

test('nova rodada sem nada marcado é Assistindo, não Quero ver', () => {
  assert.equal(situacaoDe([serie({ rodada_atual: 2 })], [ep(1)], [visto(1)]), 'assistindo');
});

test('completa quando a série terminou ou foi cancelada', () => {
  for (const situacao_tmdb of ['Ended', 'Canceled']) assert.equal(situacaoDe([serie({ situacao_tmdb })], [ep(1)], [visto(1)]), 'completa');
});

test('visualização removida não conta', () => {
  const dados = montar([serie()], [ep(1)], [visto(1, HOJE, { removido_em: '2026-12-30T10:00:00Z' })]);
  assert.equal(calcularResumo(dados).total.visualizacoes, 0);
  assert.equal(analisarSeries(dados)[0].situacao, 'quero_ver');
});

test('paradas: 30 dias ainda não, 31 sim', () => {
  const paradas = (data) => calcularResumo(montar([serie()], [ep(1), ep(2)], [visto(1, data)])).paradas;
  assert.deepEqual(paradas('2026-11-30'), []);
  assert.deepEqual(paradas('2026-11-29'), [{ serie: 'Série A', dias: 31 }]);
});

test('próximos: última vista primeiro, sem data no fim, e pula para o primeiro não visto', () => {
  const dados = montar([1, 2, 3].map((serie_id) => serie({ serie_id, nome: `S${serie_id}` })),
    [1, 2, 3].flatMap((serie_id) => [ep(3, { serie_id }), ep(1, { serie_id }), ep(2, { serie_id })]),
    [visto(1, ''), visto(1, '2026-05-01', { serie_id: 2 }), visto(1, '2026-06-01', { serie_id: 3 }), visto(3, '2026-06-01', { serie_id: 3 })]);
  assert.deepEqual(proximosEpisodios(dados), [
    { serie_id: 3, temporada: 1, episodio: 2, faltam: 1 },
    { serie_id: 2, temporada: 1, episodio: 2, faltam: 2 },
    { serie_id: 1, temporada: 1, episodio: 2, faltam: 2 },
  ]);
});

test('sem gênero e sem streaming: a soma ainda fecha com o total', () => {
  const dados = montar([serie({ generos: [], streaming_assistido: '', elenco: [], paises: [] })], [ep(1)], [visto(1)]);
  const { tudo } = calcularResumo(dados).periodo;
  assert.deepEqual([tudo.por_genero, tudo.por_streaming], [{ 'Não informado': 50 }, { 'Não informado': 50 }]);
  const retro = calcularRetrospectiva(dados, 2026);
  assert.deepEqual([retro.genero, retro.ator, retro.pais], [null, null, null], 'telas puladas');
});

test('séries com o mesmo nome não se misturam', () => {
  const dados = montar([serie({ ano_estreia: 2004 }), serie({ serie_id: 2, ano_estreia: 2011 })],
    [ep(1), ep(1, { serie_id: 2, duracao_tmdb: 30 })], [visto(1), visto(1, HOJE, { serie_id: 2 })]);
  assert.deepEqual(calcularResumo(dados).periodo.tudo.por_serie, { 'Série A (2004)': 50, 'Série A (2011)': 30 });
});

test('ordenarMapa: maior primeiro, mesmo com nome numérico', () => {
  assert.deepEqual(ordenarMapa({ 1923: 10, B: 30, A: 30 }), [['A', 30], ['B', 30], ['1923', 10]]);
});

test('retrospectiva: caso completo igual ao cartão aprovado', () => {
  const entrada = JSON.parse(readFileSync(new URL('./dados/entrada.json', import.meta.url), 'utf8'));
  assert.deepEqual(calcularRetrospectiva(entrada, 2026), {
    ano: 2026,
    horas: { minutos: 3261, episodios: 72, series: 6, minutos_revendo: 1200 },
    serie: { serie_id: 1007, nome: 'Farol Apagado', minutos: 1200, percentual: 37 },
    genero: { nome: 'Drama', minutos: 1525.5 },
    melhor_episodio: { serie: 'Farol Apagado', temporada: 3, episodio: 8, nota: 9.6 },
    ator: { nome: 'Davi Sarmento', minutos: 1824, series: 2 },
    pais: { codigo: 'KR', minutos: 1200, paises: 4 },
    maratona: { episodios: 4, data: '2026-12-05' },
  });
  assert.equal(calcularRetrospectiva(entrada, 2025).maratona.data, '2025-02-07', 'empate: o mais antigo');
});
