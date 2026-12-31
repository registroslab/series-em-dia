// Confere a API com planilha e TMDB simulados. O teste contra a API publicada é testes/api-real.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACESSO, criarApi } from './apoio/simulador.mjs';

const uuid = () => crypto.randomUUID();
const amanha = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);

function preparar({ semSegundo = false } = {}) {
  const ajustes = { semSegundo, titulo: '=1+1', codigo: 200 };
  const temporada = (n) => ({
    episodes: [1, 2, 3].filter((e) => !(ajustes.semSegundo && e === 2)).map((e) => ({
      episode_number: e, name: e === 1 ? ajustes.titulo : `Ep ${e}`, overview: 'SINOPSE',
      air_date: n === 2 && e === 3 ? amanha : '2020-01-0' + e, runtime: e === 2 ? null : 50,
      still_path: null, vote_average: 8.1, vote_count: 20, guest_stars: [{ id: 1, name: 'Convidado' }],
    })),
  });
  const api = criarApi((url) => {
    if (ajustes.codigo !== 200) return [ajustes.codigo, {}];
    if (url.pathname.endsWith('/search/tv') || url.pathname.endsWith('/recommendations')) {
      return [200, { results: [{ id: 10, name: 'Série', first_air_date: '', overview: 'SINOPSE', poster_path: null }] }];
    }
    const id = Number(url.pathname.split('/')[3]);
    const corpo = {
      id, name: `Série ${id}`, original_name: 'Show', first_air_date: '2020-01-01', overview: 'SINOPSE',
      genres: [{ name: 'Drama' }], origin_country: ['BR'], created_by: [], networks: [], status: 'Ended',
      vote_average: 8, vote_count: 9, seasons: [{ season_number: 0 }, { season_number: 1 }, { season_number: 2 }],
      aggregate_credits: { cast: Array.from({ length: 20 }, (_, i) => ({ id: i, name: `Ator ${i}`, order: 19 - i, total_episode_count: 1 })) },
      content_ratings: { results: [{ iso_3166_1: 'BR', rating: '16' }] },
      'watch/providers': { results: { BR: { link: 'https://x', flatrate: [{ provider_name: 'Max' }] } } },
    };
    for (const anexo of (url.searchParams.get('append_to_response') ?? '').split(',')) {
      if (anexo.startsWith('season/')) corpo[anexo] = temporada(Number(anexo.slice(7)));
    }
    return [200, corpo];
  });
  api.executar('prepararPlanilha()');
  const ok = (acao, dados) => {
    const r = api.chamar(acao, dados);
    assert.equal(r.ok, true, `${acao}: ${JSON.stringify(r.erro)} ${api.estado.registros.at(-1)}`);
    return r.dados;
  };
  const falha = (codigo, acao, dados, acesso) => assert.equal(api.chamar(acao, dados, acesso).erro?.codigo, codigo);
  const item = (mais) => ({ id: uuid(), serie_id: 10, temporada: 1, episodio: 1, rodada: 1, data_assistido: '2024-02-29', ...mais });
  return { ...api, ajustes, ok, falha, item };
}

test('acesso: código errado, ausente ou não configurado é negado em toda ação', () => {
  const { falha, estado, contexto } = preparar();
  for (const acesso of ['x', '', null, 'a'.repeat(63), 'a'.repeat(65)]) falha('ACESSO_NEGADO', 'carregar', {}, acesso);
  estado.propriedades.ACESSO_TOKEN = '';
  falha('ACESSO_NEGADO', 'carregar', {}, '');
  assert.deepEqual(JSON.parse(contexto.doGet()), { ok: true, app: 'series-em-dia' });
  assert.equal(JSON.parse(contexto.doPost({ postData: { contents: '{' } })).erro.codigo, 'DADOS_INVALIDOS');
});

test('ação desconhecida, inclusive nomes herdados de objeto', () => {
  const { falha } = preparar();
  for (const acao of ['nada', 'constructor', '__proto__', undefined]) falha('DADOS_INVALIDOS', acao, {});
});

test('adicionar: grava uma vez, sem sinopse, e texto não vira fórmula', () => {
  const { ok, estado } = preparar();
  const r = ok('adicionar', { serie_id: 10 });
  assert.equal(r.serie.streaming_assistido, 'Max');
  assert.equal(r.serie.classificacao, '16');
  assert.equal(r.serie.cor, '#B3301A');
  assert.equal(r.episodios.length, 9);
  assert.equal(r.episodios[0].titulo, '=1+1');
  assert.equal(r.episodios[0].data_exibicao, '2020-01-01');
  assert.equal(r.episodios[1].duracao_tmdb, '');
  assert.equal(r.elenco.length, 15);
  assert.equal(r.elenco[0].ordem, 0);
  assert.deepEqual(ok('adicionar', { serie_id: 10 }), r);
  assert.equal(ok('adicionar', { serie_id: 11 }).serie.cor, '#0B5FB0');
  const tudo = ok('carregar');
  assert.equal(tudo.series.length, 2);
  assert.equal(tudo.episodios.length, 18);
  assert.ok(!JSON.stringify([tudo, estado.abas]).includes('SINOPSE'));
});

test('marcar: reenvio não duplica e devolve o id que vale', () => {
  const { ok, item } = preparar();
  ok('adicionar', { serie_id: 10 });
  const a = item();
  assert.deepEqual(ok('marcar', { itens: [a] }).ids, [a.id]);
  assert.deepEqual(ok('marcar', { itens: [a] }).ids, [a.id]);
  assert.deepEqual(ok('marcar', { itens: [item()] }).ids, [a.id]);
  const vs = ok('carregar').visualizacoes;
  assert.equal(vs.length, 1);
  assert.equal(vs[0].data_assistido, '2024-02-29');
});

test('desmarcar: não apaga, e reenvio atrasado não marca de novo', () => {
  const { ok, item, estado } = preparar();
  ok('adicionar', { serie_id: 10 });
  const a = item();
  ok('marcar', { itens: [a] });
  ok('desmarcar', { ids: [a.id] });
  assert.deepEqual(ok('desmarcar', { ids: [a.id, uuid()] }).ids, [a.id]);
  ok('marcar', { itens: [a] });
  assert.equal(ok('carregar').visualizacoes.length, 0);
  assert.equal(estado.abas.Visualizacoes.getLastRow(), 2);
  const b = item();
  assert.deepEqual(ok('marcar', { itens: [b] }).ids, [b.id]);
});

test('marcar: recusa dados inválidos sem gravar nada', () => {
  const { ok, falha, item } = preparar();
  ok('adicionar', { serie_id: 10 });
  const ruins = [{ data_assistido: '2023-02-29' }, { data_assistido: amanha }, { data_assistido: null }, { id: 'x' },
    { rodada: 2 }, { rodada: 0 }, { temporada: '1' }, { temporada: 2, episodio: 3 }];
  for (const ruim of ruins) falha('DADOS_INVALIDOS', 'marcar', { itens: [item({ episodio: 2 }), item(ruim)] });
  falha('NAO_ENCONTRADO', 'marcar', { itens: [item({ episodio: 99 })] });
  falha('NAO_ENCONTRADO', 'marcar', { itens: [item({ serie_id: 77 })] });
  falha('DADOS_INVALIDOS', 'marcar', { itens: [] });
  assert.equal(ok('carregar').visualizacoes.length, 0);
});

test('mudarData: aceita "não lembro" e recusa futuro', () => {
  const { ok, falha, item } = preparar();
  ok('adicionar', { serie_id: 10 });
  const a = item();
  ok('marcar', { itens: [a] });
  assert.equal(ok('mudarData', { id: a.id, data_assistido: '' }).visualizacao.data_assistido, '');
  falha('DADOS_INVALIDOS', 'mudarData', { id: a.id, data_assistido: amanha });
  falha('NAO_ENCONTRADO', 'mudarData', { id: uuid(), data_assistido: '' });
});

test('rodadas: abrir e desfazer, com repetição, sem perder o histórico', () => {
  const { ok, falha, item } = preparar();
  ok('adicionar', { serie_id: 10 });
  ok('marcar', { itens: [item()] });
  const nova = { serie_id: 10, rodada: 2, itens: [item({ rodada: 2 })] };
  assert.equal(ok('novaRodada', nova).serie.rodada_atual, 2);
  assert.equal(ok('novaRodada', nova).serie.rodada_atual, 2);
  assert.equal(ok('carregar').visualizacoes.length, 2);
  falha('DADOS_INVALIDOS', 'novaRodada', { serie_id: 10, rodada: 4 });
  for (let i = 0; i < 2; i++) {
    const r = ok('desfazerRodada', { serie_id: 10, rodada: 2 });
    assert.equal(r.serie.rodada_atual, 1);
    assert.deepEqual(r.visualizacoes.map((v) => v.rodada), [1]);
  }
  falha('DADOS_INVALIDOS', 'desfazerRodada', { serie_id: 10, rodada: 1 });
});

test('salvar: só campos do usuário, com limites', () => {
  const { ok, falha } = preparar();
  ok('adicionar', { serie_id: 10 });
  for (const texto of ['=SOMA(A1)', '+1', '-1', '@x', "'aspas", '2024-01-01']) {
    assert.equal(ok('salvarSerie', { serie_id: 10, anotacao: texto }).serie.anotacao, texto);
    assert.equal(ok('carregar').series[0].anotacao, texto);
  }
  falha('DADOS_INVALIDOS', 'salvarSerie', { serie_id: 10, nome: 'Outro' });
  falha('DADOS_INVALIDOS', 'salvarSerie', { serie_id: 10, minha_nota: 6 });
  falha('DADOS_INVALIDOS', 'salvarSerie', { serie_id: 10, anotacao: 'x'.repeat(2001) });
  const e = { serie_id: 10, temporada: 1, episodio: 1 };
  assert.equal(ok('salvarEpisodio', { ...e, minha_nota: 5, duracao_manual: 42 }).episodio.duracao_manual, 42);
  falha('NAO_ENCONTRADO', 'salvarEpisodio', { ...e, episodio: 50, minha_nota: 5 });
});

test('catálogo: preserva campos do usuário e episódio com visualização', () => {
  const { ok, item, ajustes } = preparar();
  ok('adicionar', { serie_id: 10 });
  ok('marcar', { itens: [item({ episodio: 2 })] });
  ok('salvarEpisodio', { serie_id: 10, temporada: 1, episodio: 1, comentario: 'meu' });
  ok('salvarSerie', { serie_id: 10, minha_nota: 4, streaming_assistido: 'Outro' });
  Object.assign(ajustes, { semSegundo: true, titulo: 'Novo título' });
  assert.deepEqual(ok('atualizarCatalogo', {}), { atualizadas: 1, falhas: 0, pendentes: 0 });
  const r = ok('carregar');
  assert.equal(r.series[0].minha_nota, 4);
  assert.equal(r.series[0].streaming_assistido, 'Outro');
  assert.equal(r.episodios.length, 7);
  assert.ok(r.episodios.some((e) => e.temporada === 1 && e.episodio === 2));
  const e1 = r.episodios.find((e) => e.temporada === 1 && e.episodio === 1);
  assert.deepEqual([e1.titulo, e1.comentario], ['Novo título', 'meu']);
  assert.equal(r.visualizacoes.length, 1);
});

test('TMDB fora do ar: avisa, conta a falha e não estraga a lista', () => {
  const { ok, falha, ajustes } = preparar();
  ok('adicionar', { serie_id: 10 });
  const antes = ok('carregar');
  ajustes.codigo = 429;
  falha('TMDB_INDISPONIVEL', 'adicionar', { serie_id: 11 });
  falha('TMDB_INDISPONIVEL', 'buscar', { texto: 'abc' });
  assert.equal(ok('atualizarCatalogo', {}).falhas, 1);
  assert.deepEqual(ok('carregar').series, antes.series);
});

test('rotina diária: respeita os intervalos, conta as falhas e para no tempo limite', () => {
  const { ok, executar, estado, ajustes } = preparar();
  const casos = { 10: ['Returning Series', 3], 11: ['Returning Series', 2], 12: ['Ended', 89], 13: ['Canceled', 90], 14: ['Returning Series', 9] };
  const linhas = () => estado.abas.Series.celulas;
  const coluna = (nome) => linhas()[0].indexOf(nome);
  for (const [id, [situacao, dias]] of Object.entries(casos)) {
    ok('adicionar', { serie_id: Number(id) });
    linhas().at(-1)[coluna('situacao_tmdb')] = situacao;
    linhas().at(-1)[coluna('catalogo_em')] = new Date(Date.now() - dias * 864e5 + 36e5).toISOString();
  }
  ok('removerSerie', { serie_id: 14 });
  const idade = (id) => Date.now() - Date.parse(linhas().find((l) => l[0] === id)[coluna('catalogo_em')]);

  ajustes.codigo = 500;
  assert.throws(() => executar('atualizarCatalogoDiario()'), /Falhas: 2/);
  ajustes.codigo = 200;
  executar('atualizarCatalogoDiario()');
  assert.equal(estado.registros.at(-1), 'Atualizadas: 2. Falhas: 0. Para o próximo dia: 0.');
  assert.deepEqual([10, 11, 12, 13, 14].filter((id) => idade(id) < 6e4), [10, 13]);
  executar('atualizarCatalogoDiario()');
  assert.equal(estado.registros.at(-1), 'Atualizadas: 0. Falhas: 0. Para o próximo dia: 0.');

  // Sem tempo sobrando, tudo fica para o dia seguinte.
  executar('CONFIG.TEMPO_MAXIMO_MS = -1');
  assert.deepEqual(ok('atualizarCatalogo', {}), { atualizadas: 0, falhas: 0, pendentes: 4 });
});

test('removerSerie esconde; adicionar de novo recupera o histórico', () => {
  const { ok, falha, item } = preparar();
  ok('adicionar', { serie_id: 10 });
  ok('marcar', { itens: [item()] });
  ok('removerSerie', { serie_id: 10 });
  ok('removerSerie', { serie_id: 10 });
  const vazio = ok('carregar');
  assert.equal(vazio.series.length + vazio.episodios.length + vazio.visualizacoes.length, 0);
  falha('NAO_ENCONTRADO', 'marcar', { itens: [item()] });
  assert.equal(ok('adicionar', { serie_id: 10 }).visualizacoes.length, 1);
});

test('buscar e parecidas: sem sinopse e com campos vazios', () => {
  const { ok, falha } = preparar();
  const r = [ok('buscar', { texto: 'sé' }), ok('parecidas', { serie_id: 10 })];
  assert.ok(!JSON.stringify(r).includes('SINOPSE'));
  assert.equal(r[0].resultados[0].ano_estreia, '');
  falha('DADOS_INVALIDOS', 'buscar', { texto: ' a ' });
});

test('gravação em andamento devolve OCUPADO', () => {
  const { falha, estado } = preparar();
  estado.travada = true;
  falha('OCUPADO', 'removerSerie', { serie_id: 10 });
});

test('coluna do usuário no meio da planilha fica intacta', () => {
  const { ok, item, estado } = preparar();
  const aba = estado.abas.Visualizacoes;
  aba.celulas.forEach((linha) => linha.splice(2, 0, 'minha coluna'));
  aba.formatos.forEach((linha) => linha.splice(2, 0, 'General'));
  aba.maxColunas++;
  ok('adicionar', { serie_id: 10 });
  const a = item();
  ok('marcar', { itens: [a] });
  aba.celulas[1][2] = 'anotado';
  ok('desmarcar', { ids: [a.id] });
  assert.equal(aba.celulas[1][2], 'anotado');
});

test('manutenção: roda de novo sem apagar e não mostra segredos', () => {
  const { ok, executar, estado } = preparar();
  ok('adicionar', { serie_id: 10 });
  const antes = ok('carregar').series;
  executar('prepararPlanilha()');
  assert.deepEqual(ok('carregar').series, antes);
  executar('diagnosticar()');
  const texto = estado.registros.join('\n');
  assert.ok(texto.includes('Diagnóstico sem erros.'));
  assert.ok(!texto.includes(ACESSO) && !texto.includes('token-tmdb'));
  executar('gerarAcesso()');
  assert.match(estado.propriedades.ACESSO_TOKEN, /^[0-9a-f]{64}$/);
});
