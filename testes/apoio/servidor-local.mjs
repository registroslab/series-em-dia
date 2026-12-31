// Abre o app neste computador com a API simulada e dados fictícios. Nada é gravado: ao reiniciar, volta ao início.
// Uso: node testes/apoio/servidor-local.mjs
// Com VERSAO=abc o sw.js sai como na publicação, para testar a troca de versão.
// Com SEM_EXTRAS=1 entram só os dados de entrada.json, para conferir o Resumo com esperado.json.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACESSO, criarApi } from './simulador.mjs';

const PORTA = Number(process.env.PORTA) || 4173;
const DEMORA_MS = 700;
const APP = fileURLToPath(new URL('../../app/', import.meta.url));
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

const entrada = JSON.parse(readFileSync(new URL('../dados/entrada.json', import.meta.url), 'utf8'));
const dataEm = (dias) => new Date(Date.now() + dias * 864e5).toISOString().slice(0, 10);

/** Casos que faltam em entrada.json. `temporadas`: episódios em cada uma. `futuros`: quantos do fim ainda não estrearam. */
const EXTRAS = process.env.SEM_EXTRAS ? [] : [
  { id: 2000, nome: 'Novela das Marés', temporadas: [24], vistos: 13, streaming: 'Globoplay' },
  { id: 2001, nome: 'Os Extraordinários Moradores da Rua das Acácias', temporadas: [10, 10, 10, 10, 10, 8], vistos: 44, streaming: '' },
  { id: 2002, nome: 'Sinal de Fumaça', temporadas: [8, 8], vistos: 10, futuros: 6, streaming: 'Netflix', situacao: 'Returning Series' },
  { id: 2003, nome: 'Rua Sem Saída', temporadas: [6], vistos: 2, streaming: 'Max', abandonada: true },
  { id: 2004, nome: 'Depois da Chuva', temporadas: [6], vistos: 0, futuros: 6, streaming: 'Netflix', situacao: 'Returning Series' },
];

function serieTmdb({ id, nome, streaming, situacao = 'Ended', generos = ['Drama'], paises = ['BR'], elenco = [] }, episodios) {
  const numeros = [...new Set(episodios.map((e) => e.temporada))];
  const corpo = {
    id, name: nome, original_name: nome, first_air_date: '2020-01-01', status: situacao, vote_average: 8, vote_count: 50,
    genres: generos.map((name) => ({ name })), origin_country: paises, created_by: [], networks: [],
    poster_path: null, backdrop_path: null, seasons: numeros.map((n) => ({ season_number: n })),
    aggregate_credits: { cast: elenco.map((name, i) => ({ id: i + 1, name, order: i, total_episode_count: 1 })) },
    content_ratings: { results: [{ iso_3166_1: 'BR', rating: '14' }] },
    'watch/providers': { results: streaming ? { BR: { link: 'https://www.themoviedb.org', flatrate: [{ provider_name: streaming }] } } : {} },
  };
  for (const n of numeros) {
    corpo[`season/${n}`] = {
      episodes: episodios.filter((e) => e.temporada === n).map((e) => ({
        episode_number: e.episodio, name: `Episódio ${e.episodio}`, air_date: e.data_exibicao, runtime: e.duracao_tmdb || null,
        still_path: '/ficticia.jpg', vote_average: e.nota_tmdb ?? 8, vote_count: e.votos_tmdb ?? 50, guest_stars: [{ name: 'Convidada Fictícia' }],
      })),
    };
  }
  return corpo;
}

const catalogo = new Map();
for (const s of entrada.series) {
  const dados = { ...s, id: s.serie_id, streaming: s.streaming_assistido, situacao: s.situacao_tmdb };
  catalogo.set(s.serie_id, serieTmdb(dados, entrada.episodios.filter((e) => e.serie_id === s.serie_id)));
}
for (const extra of EXTRAS) {
  extra.episodios = extra.temporadas.flatMap((n, i) => Array.from({ length: n }, (_, j) => ({ temporada: i + 1, episodio: j + 1, duracao_tmdb: 45 })));
  const estreia = extra.episodios.length - (extra.futuros ?? 0);
  extra.episodios.forEach((e, i) => { e.data_exibicao = i < estreia ? '2021-01-01' : dataEm(5 + 7 * (i - estreia)); });
  catalogo.set(extra.id, serieTmdb(extra, extra.episodios));
}

const api = criarApi((url) => {
  if (url.pathname.endsWith('/search/tv')) {
    const texto = url.searchParams.get('query').toLowerCase();
    return [200, { results: [...catalogo.values()].filter((s) => s.name.toLowerCase().includes(texto)) }];
  }
  if (url.pathname.endsWith('/recommendations')) return [200, { results: [...catalogo.values()].slice(0, 5) }];
  const serie = catalogo.get(Number(url.pathname.split('/')[3]));
  return serie ? [200, serie] : [404, {}];
});
const chamar = (acao, dados) => {
  const resposta = api.chamar(acao, dados);
  if (!resposta.ok) throw new Error(`${acao}: ${resposta.erro.mensagem} ${api.estado.registros.at(-1) ?? ''}`);
};

api.executar('prepararPlanilha()');
for (const id of catalogo.keys()) chamar('adicionar', { serie_id: id });
for (const s of entrada.series) if (s.rodada_atual > 1) chamar('novaRodada', { serie_id: s.serie_id, rodada: s.rodada_atual });
const vistas = entrada.visualizacoes.filter((v) => !v.removido_em);
chamar('marcar', { itens: vistas.map((v) => ({ ...v, id: crypto.randomUUID(), data_assistido: v.data_assistido ?? '' })) });
for (const extra of EXTRAS) {
  const itens = extra.episodios.slice(0, extra.vistos).map(({ temporada, episodio }) => ({
    id: crypto.randomUUID(), serie_id: extra.id, temporada, episodio, rodada: 1, data_assistido: '2026-10-05',
  }));
  if (itens.length) chamar('marcar', { itens });
  if (extra.abandonada) chamar('salvarSerie', { serie_id: extra.id, abandonada: true });
}

createServer(async (pedido, resposta) => {
  const caminho = decodeURIComponent(new URL(pedido.url, 'http://localhost').pathname);
  if (caminho === '/api') {
    let corpo = '';
    for await (const parte of pedido) corpo += parte;
    await new Promise((seguir) => { setTimeout(seguir, DEMORA_MS); });
    resposta.setHeader('Content-Type', 'application/json');
    return resposta.end(api.contexto.doPost({ postData: { contents: corpo } }));
  }
  const arquivo = join(APP, normalize(caminho === '/' ? '/index.html' : caminho));
  try {
    if (!arquivo.startsWith(APP)) throw new Error('fora da pasta');
    let conteudo = await readFile(arquivo);
    if (process.env.VERSAO && caminho === '/sw.js') conteudo = String(conteudo).replaceAll('VERSAO_LOCAL', process.env.VERSAO);
    resposta.setHeader('Content-Type', TIPOS[extname(arquivo)] ?? 'application/octet-stream');
    resposta.setHeader('Cache-Control', 'no-store');
    return resposta.end(conteudo);
  } catch {
    resposta.statusCode = 404;
    return resposta.end('Não encontrado');
  }
}).listen(PORTA, '127.0.0.1', () => {
  console.log(`App:              http://localhost:${PORTA}`);
  console.log(`Endereço da API:  http://localhost:${PORTA}/api`);
  console.log(`Código de acesso: ${ACESSO} (fictício, 64 letras "a")`);
});
