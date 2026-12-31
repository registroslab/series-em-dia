// Abre o app sem internet e troca de versão sem precisar limpar o cache.
//
// A publicação (.github/workflows/publicar.yml) troca o valor de VERSAO pelo código do commit. Com isso o
// navegador percebe que há versão nova, baixa todos os arquivos de uma vez e só então a oferece.
// Neste computador o texto não é trocado: vale sempre o arquivo do disco, e a cópia só entra sem servidor.
//
// Os dados do usuário não passam por aqui: ficam em armazem.js.

const VERSAO = 'VERSAO_LOCAL';
const EM_DESENVOLVIMENTO = VERSAO.endsWith('_LOCAL');
// Outros sites do mesmo usuário em github.io dividem o espaço: só mexer nos nomes com este prefixo.
const PREFIXO = 'series-em-dia:';
const CACHE_APP = `${PREFIXO}app:${VERSAO}`;
const CACHE_LETRA = `${PREFIXO}letra`;
const SITES_DA_LETRA = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// Um teste confere se a lista tem todos os arquivos de app/.
const ARQUIVOS = [
  'index.html',
  'estilo.css',
  'manifest.webmanifest',
  'icones/apple-touch-icon.png',
  'icones/favicon-32.png',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'icones/icone-android-512.png',
  'icones/icone.svg',
  'icones/tmdb.svg',
  'js/api.js',
  'js/app.js',
  'js/armazem.js',
  'js/calculos.js',
  'js/cartao.js',
  'js/dados.js',
  'js/dom.js',
  'js/formatos.js',
  'js/pecas.js',
  'js/sincronia.js',
  'js/versao.js',
  'js/telas/ajustes.js',
  'js/telas/buscar.js',
  'js/telas/entrada.js',
  'js/telas/episodio.js',
  'js/telas/mapa.js',
  'js/telas/notas.js',
  'js/telas/proximos.js',
  'js/telas/resumo.js',
  'js/telas/retrospectiva.js',
  'js/telas/serie.js',
];

const endereco = (arquivo) => new URL(arquivo, self.registration.scope).href;

self.addEventListener('install', (evento) => evento.waitUntil(guardarVersao()));
self.addEventListener('activate', (evento) => evento.waitUntil(assumir()));
// A versão nova espera o aviso da página, para não misturar arquivos com os da versão aberta.
self.addEventListener('message', (evento) => {
  if (evento.data === 'trocar') self.skipWaiting();
});
self.addEventListener('fetch', (evento) => {
  const resposta = responder(evento.request);
  if (resposta) evento.respondWith(resposta);
});

/** Ou guarda todos os arquivos, ou falha e a versão anterior continua valendo. */
async function guardarVersao() {
  const respostas = await Promise.all(ARQUIVOS.map(async (arquivo) => {
    // A versão no endereço evita receber uma cópia velha guardada no caminho.
    const resposta = await fetch(`${endereco(arquivo)}?v=${VERSAO}`, { cache: 'no-store' });
    if (!resposta.ok) throw new Error(`${arquivo}: ${resposta.status}`);
    // Ler já o conteúdo libera a conexão: o navegador só abre algumas por vez, e as outras ficariam esperando para sempre.
    return new Response(await resposta.blob(), { headers: { 'Content-Type': resposta.headers.get('Content-Type') } });
  }));
  const cache = await caches.open(CACHE_APP);
  await Promise.all(respostas.map((resposta, i) => cache.put(endereco(ARQUIVOS[i]), resposta)));
}

async function assumir() {
  const nomes = await caches.keys();
  await Promise.all(nomes
    .filter((nome) => nome.startsWith(PREFIXO) && nome !== CACHE_APP && nome !== CACHE_LETRA)
    .map((nome) => caches.delete(nome)));
  await self.clients.claim();
}

/** Devolve undefined para o que deve ir direto à rede: a API, as imagens do TMDB e tudo que não é do app. */
function responder(pedido) {
  if (pedido.method !== 'GET') return undefined;
  const url = new URL(pedido.url);
  if (SITES_DA_LETRA.includes(url.origin)) return buscarLetra(url.href);
  const limpo = url.origin + url.pathname;
  const chave = limpo === self.registration.scope ? endereco('index.html') : limpo;
  return ARQUIVOS.some((arquivo) => endereco(arquivo) === chave) ? buscarArquivo(pedido, chave) : undefined;
}

async function buscarArquivo(pedido, chave) {
  const cache = await caches.open(CACHE_APP);
  if (EM_DESENVOLVIMENTO) {
    try {
      return await fetch(pedido);
    } catch {
      return (await cache.match(chave)) ?? Response.error();
    }
  }
  return (await cache.match(chave)) ?? fetch(pedido);
}

async function buscarLetra(href) {
  const cache = await caches.open(CACHE_LETRA);
  const guardada = await cache.match(href);
  if (guardada) return guardada;
  const resposta = await fetch(href, { mode: 'cors', credentials: 'omit' });
  if (resposta.ok) await cache.put(href, resposta.clone());
  return resposta;
}
