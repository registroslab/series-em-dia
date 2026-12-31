// Testa a API publicada: node testes/api-real.mjs
// Lê API_URL e API_ACESSO do arquivo .env, que não é versionado.
// Usa uma minissérie de teste e a retira da lista no fim. As linhas dela ficam na planilha, marcadas como removidas.
import assert from 'node:assert/strict';

process.loadEnvFile(new URL('../.env', import.meta.url));
const { API_URL, API_ACESSO } = process.env;
if (!API_URL || !API_ACESSO) throw new Error('Preencha API_URL e API_ACESSO no arquivo .env.');

const SERIE = 87108; // Chernobyl

async function chamar(acao, dados = {}, acesso = API_ACESSO) {
  const inicio = Date.now();
  const resposta = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ acesso, acao, dados }),
  });
  const texto = await resposta.text();
  let corpo;
  try {
    corpo = JSON.parse(texto);
  } catch {
    throw new Error(`${acao}: a resposta não é JSON (HTTP ${resposta.status}). Confira a URL e o acesso "Qualquer pessoa".`);
  }
  console.log(`${acao}: ${corpo.ok ? 'ok' : corpo.erro.codigo} (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
  return corpo;
}

async function ok(acao, dados) {
  const r = await chamar(acao, dados);
  assert.ok(r.ok, `${acao}: ${r.erro?.mensagem}`);
  return r.dados;
}

const [negado, busca, inicial] = await Promise.all([
  chamar('carregar', {}, 'errado'), ok('buscar', { texto: 'Chernobyl' }), ok('carregar'),
]);
assert.equal(negado.erro?.codigo, 'ACESSO_NEGADO');
assert.ok(busca.resultados.some((r) => r.serie_id === SERIE), 'A busca não trouxe a série de teste.');
assert.ok(!inicial.series.some((s) => s.serie_id === SERIE), 'A série de teste já está na sua lista. Nada foi alterado.');

const adicionada = await ok('adicionar', { serie_id: SERIE });
try {
  const episodio = adicionada.episodios.find((e) => e.temporada === 1 && e.episodio === 1);
  assert.match(episodio.data_exibicao, /^\d{4}-\d{2}-\d{2}$/);
  const base = { serie_id: SERIE, temporada: 1, episodio: 1, data_assistido: '2024-02-29' };
  const primeira = { ...base, id: crypto.randomUUID(), rodada: 1 };
  assert.deepEqual((await ok('marcar', { itens: [primeira] })).ids, [primeira.id]);
  assert.deepEqual((await ok('marcar', { itens: [primeira] })).ids, [primeira.id]);
  const segunda = { ...base, id: crypto.randomUUID(), rodada: 2 };
  await ok('novaRodada', { serie_id: SERIE, rodada: 2, itens: [segunda] });
  await ok('salvarSerie', { serie_id: SERIE, anotacao: '=1+1' });

  const depois = await ok('carregar');
  const minhas = depois.visualizacoes.filter((v) => v.serie_id === SERIE);
  assert.deepEqual(minhas.map((v) => v.rodada).sort(), [1, 2], 'Repetir marcar duplicou ou perdeu registro.');
  assert.ok(minhas.every((v) => v.data_assistido === '2024-02-29'), 'A data mudou ao passar pela planilha.');
  assert.equal(depois.series.find((s) => s.serie_id === SERIE).anotacao, '=1+1', 'O texto virou fórmula.');
  assert.ok(!JSON.stringify(depois).includes('"overview"'));

  await ok('desfazerRodada', { serie_id: SERIE, rodada: 2 });
  await ok('desmarcar', { ids: [primeira.id] });
  const fim = await ok('carregar');
  assert.equal(fim.visualizacoes.filter((v) => v.serie_id === SERIE).length, 0);
} finally {
  await ok('salvarSerie', { serie_id: SERIE, anotacao: '' });
  await ok('removerSerie', { serie_id: SERIE });
}
console.log('Tudo certo.');
