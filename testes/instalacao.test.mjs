// Abertura sem internet, troca de versão, manifesto e exportação.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { descreverRecusada, montarExportacao } from '../app/js/telas/ajustes.js';

const APP = new URL('../app/', import.meta.url);
const ESCOPO = 'https://exemplo.github.io/series-em-dia/';
const FONTE = readFileSync(new URL('sw.js', APP), 'utf8');

/** Executa o sw.js com cache e rede simulados. `rede(endereco)` devolve a resposta ou lança erro. */
function instalar(versao, guardados, rede) {
  const eventos = {};
  const caches = {
    keys: async () => [...guardados.keys()],
    delete: async (nome) => guardados.delete(nome),
    open: async (nome) => {
      if (!guardados.has(nome)) guardados.set(nome, new Map());
      const itens = guardados.get(nome);
      return { match: async (chave) => itens.get(chave), put: async (chave, valor) => { itens.set(chave, valor); } };
    },
  };
  const self = {
    registration: { scope: ESCOPO }, clients: { claim: async () => {} }, skipWaiting() {},
    addEventListener: (nome, funcao) => { eventos[nome] = funcao; },
  };
  const fetch = async (pedido) => rede(pedido.url ?? pedido);
  vm.runInNewContext(FONTE.replaceAll('VERSAO_LOCAL', versao), { self, caches, fetch, URL, Response });
  const disparar = async (nome, dados = {}) => {
    let espera;
    eventos[nome]({ ...dados, waitUntil: (p) => { espera = p; }, respondWith: (p) => { espera = p; } });
    return espera;
  };
  return { disparar, pedir: (url, method = 'GET') => disparar('fetch', { request: { url, method } }) };
}
const resposta = (texto) => new Response(texto, { headers: { 'Content-Type': 'text/plain' } });
const textoDe = async (pedido) => (await pedido).text();
const semRede = () => { throw new TypeError('sem rede'); };

test('o sw.js guarda todos os arquivos de app/', () => {
  const inicio = FONTE.indexOf('ARQUIVOS = [');
  const listados = [...FONTE.slice(inicio, FONTE.indexOf('];', inicio)).matchAll(/'(.+)'/g)].map((m) => m[1]).sort();
  const existentes = readdirSync(APP, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').split('/app/').at(-1).replace(/^\//, ''))
    .filter((nome) => nome !== 'sw.js').sort();
  assert.deepEqual(listados, existentes);
});

test('a publicação encontra um único lugar para marcar a versão', () => {
  assert.equal(FONTE.split('VERSAO_LOCAL').length, 2);
  assert.match(FONTE, /const VERSAO = 'VERSAO_LOCAL';/);
  const pagina = readFileSync(new URL('js/versao.js', APP), 'utf8');
  assert.equal(pagina.split('VERSAO_LOCAL').length, 2);
  assert.match(pagina, /const VERSAO = 'VERSAO_LOCAL';/);
});

test('sem internet, abre a versão guardada; API e imagens não passam pelo cache', async () => {
  const guardados = new Map();
  await instalar('v1', guardados, (url) => resposta(url)).disparar('install');
  const app = instalar('v1', guardados, semRede);
  assert.equal(await textoDe(app.pedir(ESCOPO)), `${ESCOPO}index.html?v=v1`);
  assert.equal(await textoDe(app.pedir(`${ESCOPO}js/app.js`)), `${ESCOPO}js/app.js?v=v1`);
  assert.equal(await app.pedir('https://script.google.com/macros/s/x/exec', 'POST'), undefined);
  assert.equal(await app.pedir('https://image.tmdb.org/t/p/w185/a.jpg'), undefined);
  assert.equal(await app.pedir('https://exemplo.github.io/outro-app/index.html'), undefined);
});

test('a instalação termina mesmo com poucas conexões ao mesmo tempo', async () => {
  // Como no navegador: a conexão só fica livre depois que o conteúdo é lido.
  let livres = 6;
  const fila = [];
  const soltar = () => { livres += 1; fila.shift()?.(); };
  const rede = async (url) => {
    if (!livres) await new Promise((seguir) => { fila.push(seguir); });
    livres -= 1;
    const r = resposta(url);
    const ler = r.blob.bind(r);
    r.blob = async () => { const corpo = await ler(); soltar(); return corpo; };
    return r;
  };
  const guardados = new Map();
  let prazo;
  const limite = new Promise((_, recusar) => { prazo = setTimeout(() => recusar(new Error('A instalação travou.')), 1000); });
  await Promise.race([instalar('v1', guardados, rede).disparar('install'), limite]);
  clearTimeout(prazo);
  assert.ok(guardados.get('series-em-dia:app:v1').size > 6);
});

test('versão nova substitui a antiga inteira e não toca no cache de outros apps', async () => {
  const guardados = new Map([['casa-em-dia:app:v9', new Map()]]);
  for (const versao of ['v1', 'v2']) {
    const app = instalar(versao, guardados, (url) => resposta(url));
    await app.disparar('install');
    await app.disparar('activate');
  }
  assert.deepEqual([...guardados.keys()], ['casa-em-dia:app:v9', 'series-em-dia:app:v2']);
});

test('se um arquivo falhar, a versão nova não entra e a anterior continua', async () => {
  const guardados = new Map();
  await instalar('v1', guardados, (url) => resposta(url)).disparar('install');
  const falha = (url) => (url.includes('app.js') ? new Response('', { status: 503 }) : resposta(url));
  await assert.rejects(instalar('v2', guardados, falha).disparar('install'), /js\/app\.js: 503/);
  assert.deepEqual([...guardados.keys()], ['series-em-dia:app:v1']);
});

test('manifesto: ícones existem no tamanho informado', () => {
  const manifesto = JSON.parse(readFileSync(new URL('manifest.webmanifest', APP), 'utf8'));
  for (const { src, sizes } of manifesto.icons) {
    assert.ok(existsSync(new URL(src, APP)), src);
    const png = readFileSync(new URL(src, APP));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
  }
  assert.ok(manifesto.icons.some((i) => i.purpose === 'maskable'));
});

test('exportação leva os dados do usuário e nada além do previsto', () => {
  const dados = { series: [1], episodios: [2], elenco: [3], visualizacoes: [4], horario: 'h', acesso: 'segredo' };
  const arquivo = montarExportacao(dados, { exportadoEm: 'agora', pendentes: 2 });
  assert.deepEqual(arquivo, {
    app: 'series-em-dia', formato: 1, exportado_em: 'agora', dados_de: 'h', alteracoes_nao_enviadas: 2,
    series: [1], episodios: [2], elenco: [3], visualizacoes: [4],
  });
});

test('a alteração não aceita é descrita com série, episódio e data', () => {
  const series = [{ serie_id: 1, nome: 'Série' }];
  const vista = { serie_id: 1, temporada: 2, episodio: 3, data_assistido: '2026-01-31' };
  assert.equal(descreverRecusada({ acao: 'marcar', dados: { itens: [vista] } }, series), 'Marcar: Série, T2 E3, 31/01/2026');
  assert.equal(descreverRecusada({ acao: 'marcar', dados: { itens: [vista, vista] } }, series), 'Marcar: Série, 2 episódios, 31/01/2026');
  assert.equal(descreverRecusada({ acao: 'desmarcar', dados: { ids: ['x'] } }, series), 'Desmarcar');
});
