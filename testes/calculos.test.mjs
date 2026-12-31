// Confere calcularResumo() com um caso completo de dados fictícios.
// Contrato: calcularResumo({ hoje, series, episodios, visualizacoes }) devolve o formato de esperado.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`./dados/${nome}`, import.meta.url), 'utf8'));
const entrada = ler('entrada.json');
const esperado = ler('esperado.json');

// Compara números com tolerância de 0,01 minuto, porque dividir por gênero gera dízimas.
function comparar(obtido, alvo, caminho) {
  if (typeof alvo === 'number') {
    assert.equal(typeof obtido, 'number', `${caminho}: deveria ser número`);
    assert.ok(Math.abs(obtido - alvo) <= 0.01, `${caminho}: esperado ${alvo}, veio ${obtido}`);
  } else if (alvo && typeof alvo === 'object') {
    assert.ok(obtido && typeof obtido === 'object', `${caminho}: ausente`);
    assert.deepEqual(Object.keys(obtido).sort(), Object.keys(alvo).sort(), `${caminho}: chaves diferentes`);
    for (const chave of Object.keys(alvo)) comparar(obtido[chave], alvo[chave], `${caminho}.${chave}`);
  } else {
    assert.equal(obtido, alvo, caminho);
  }
}

for (const bloco of Object.keys(esperado)) {
  test(`resumo: ${bloco}`, async () => {
    const { calcularResumo } = await import('../app/js/calculos.js');
    comparar(calcularResumo(structuredClone(entrada))[bloco], esperado[bloco], bloco);
  });
}
