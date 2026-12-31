// Instala o sw.js e cuida da troca de versão.

// A publicação troca este texto pelo código do commit, como no sw.js.
const VERSAO = 'VERSAO_LOCAL';
export const versaoCurta = VERSAO.endsWith('_LOCAL') ? 'neste computador' : VERSAO.slice(0, 10);

/** `aoHaverNova(trocar)` é chamado quando uma versão nova está pronta. `trocar()` reabre o app já nela. */
export async function cuidarDaVersao(aoHaverNova) {
  if (!('serviceWorker' in navigator)) return;
  const trabalhador = navigator.serviceWorker;
  let trocando = false;
  trabalhador.addEventListener('controllerchange', () => { if (trocando) location.reload(); });

  let registro;
  try {
    registro = await trabalhador.register('sw.js', { updateViaCache: 'none' });
  } catch (erro) {
    // Sem isso o app continua funcionando, só não abre sem internet.
    console.warn('Não foi possível preparar a abertura sem internet.', erro);
    return;
  }

  // Pedir a troca com a tela ainda carregando deixa a versão nova presa: espera 1 s depois de carregar.
  const carregada = new Promise((pronto) => {
    if (document.readyState === 'complete') pronto();
    else addEventListener('load', pronto, { once: true });
  }).then(() => new Promise((pronto) => setTimeout(pronto, 1000)));
  const trocar = async () => {
    await carregada;
    // Tirar o foco grava o que estava sendo digitado.
    document.activeElement?.blur();
    trocando = true;
    // Outra janela pode já ter feito a troca.
    if (registro.waiting) registro.waiting.postMessage('trocar');
    else location.reload();
  };

  // Ficou pronta na última vez que o app foi usado.
  if (registro.waiting && trabalhador.controller) aoHaverNova(trocar);
  const acompanhar = (novo) => novo?.addEventListener('statechange', () => {
    // Sem controlador é a primeira instalação, não uma versão nova.
    if (novo.state === 'installed' && trabalhador.controller) aoHaverNova(trocar);
  });
  acompanhar(registro.installing);
  registro.addEventListener('updatefound', () => acompanhar(registro.installing));

  // Instalado no celular, o app fica dias aberto sem recarregar: confere ao voltar para ele.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (registro.waiting) aoHaverNova(trocar);
    else registro.update().catch(() => {});
  });
}
