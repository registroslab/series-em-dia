// Textos das telas da retrospectiva e quebra de linha do cartão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcularRetrospectiva } from '../app/js/calculos.js';
import { quebrarLinhas } from '../app/js/cartao.js';
import { montarPaginas } from '../app/js/telas/retrospectiva.js';

const entrada = JSON.parse(readFileSync(new URL('./dados/entrada.json', import.meta.url), 'utf8'));
const medir = (texto) => [...texto].length;

test('oito telas com os números dos dados de teste', () => {
  const paginas = montarPaginas(calcularRetrospectiva(entrada, 2026), '#9A3B12');
  assert.deepEqual(paginas.map((p) => p.cor),
    ['#0B5FB0', '#9A3B12', '#6B2FA0', '#00665A', '#8E1F5B', '#7A4E00', '#B3301A', '#10233A']);
  assert.equal(paginas[0].grande, '54\u00a0h');
  assert.match(paginas[0].texto, /^72 episódios de 6 séries\. /);
  assert.equal(paginas[7].grande, '54\u00a0h');
  assert.deepEqual(paginas[7].lista, [
    ['Série', 'Farol Apagado'], ['Gênero', 'Drama'], ['Melhor episódio', 'Farol Apagado', ', T3 E8'],
    ['Ator ou atriz', 'Davi Sarmento'], ['País', 'Coreia do Sul'], ['Maratona', '4 episódios em 05/12'],
  ]);
});

test('sem elenco, país, gênero, nota e duração: as telas são puladas e o cartão continua', () => {
  const dados = {
    hoje: '2026-12-30',
    series: [{ serie_id: 1, nome: 'Série A', generos: [], paises: [], elenco: [], rodada_atual: 1 }],
    episodios: [{ serie_id: 1, temporada: 1, episodio: 1, data_exibicao: '2020-01-01' }],
    visualizacoes: [{ serie_id: 1, temporada: 1, episodio: 1, rodada: 1, data_assistido: '2026-01-05' }],
  };
  const paginas = montarPaginas(calcularRetrospectiva(dados, 2026));
  assert.deepEqual(paginas.map((p) => p.titulo), ['Sua maior maratona', 'Seu 2026 em séries']);
  assert.equal(paginas[0].texto, 'No dia 05/01.');
  assert.equal(paginas[1].grande, '1 episódio');
  assert.deepEqual(paginas[1].lista, [['Maratona', '1 episódio em 05/01']]);

  dados.episodios[0].duracao_tmdb = 20;
  assert.equal(montarPaginas(calcularRetrospectiva(dados, 2026))[0].grande, '20\u00a0min', 'não mostra 0 h');
});

test('cartão: quebra entre palavras, parte palavra enorme e corta com reticências', () => {
  assert.deepEqual(quebrarLinhas('Farol Apagado', medir, 20, 2), ['Farol Apagado']);
  assert.deepEqual(quebrarLinhas('Farol Apagado', medir, 8, 2), ['Farol', 'Apagado']);
  assert.deepEqual(quebrarLinhas('Extraordinários', medir, 8, 2), ['Extraord', 'inários']);
  assert.deepEqual(quebrarLinhas('Os Moradores da Rua das Acácias', medir, 12, 2), ['Os Moradores', 'da Rua das…']);
  assert.deepEqual(quebrarLinhas('Os Moradores da Rua das Acácias', medir, 12, 2, ', T3 E8'), ['Os Moradores', 'da R…, T3 E8']);
  assert.deepEqual(quebrarLinhas('Farol', medir, 12, 2, ', T3 E8'), ['Farol, T3 E8']);
  for (const linha of quebrarLinhas('x'.repeat(90), medir, 12, 2)) assert.ok(medir(linha) <= 12);
});
