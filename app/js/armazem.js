// O que fica guardado no aparelho.
// Endereço, código e fila de envio: localStorage. Cópia dos dados: IndexedDB, porque pode passar do limite do localStorage.

const PREFIXO = 'series-em-dia:';
const BANCO = 'series-em-dia';
const LOJA = 'copia';

const ler = (nome) => JSON.parse(localStorage.getItem(PREFIXO + nome) ?? 'null');
const gravar = (nome, valor) => localStorage.setItem(PREFIXO + nome, JSON.stringify(valor));

export const lerCredenciais = () => ler('credenciais');
export const salvarCredenciais = (credenciais) => gravar('credenciais', credenciais);

export const lerFila = () => ler('fila') ?? [];
/** Lê e grava de uma vez, para outra janela do app não perder ações. */
export const mudarFila = (funcao) => gravar('fila', funcao(lerFila()));

/** Ações que o servidor não aceitou, cada uma com o `motivo`. Ficam aqui até a pessoa tentar de novo ou descartar. */
export const lerRecusadas = () => ler('recusadas') ?? [];
export const mudarRecusadas = (funcao) => gravar('recusadas', funcao(lerRecusadas()));

export function aoMudarEmOutraJanela(funcao) {
  addEventListener('storage', (evento) => {
    if (evento.key?.startsWith(PREFIXO)) funcao();
  });
}

/** Sem a cópia o app continua funcionando, só abre mais devagar. Por isso a falha não interrompe. */
export async function lerCopia() {
  try {
    return (await operar('readonly', (loja) => loja.get('dados'))) ?? null;
  } catch (erro) {
    console.warn('Não foi possível ler a cópia local.', erro);
    return null;
  }
}

/** Tira deste aparelho o código, a fila e a cópia. Rejeita se a cópia não puder ser apagada. */
export async function apagarTudo() {
  await operar('readwrite', (loja) => loja.clear());
  for (const nome of ['credenciais', 'fila', 'recusadas']) localStorage.removeItem(PREFIXO + nome);
}

export async function salvarCopia(dados) {
  try {
    await operar('readwrite', (loja) => loja.put(dados, 'dados'));
  } catch (erro) {
    console.warn('Não foi possível guardar a cópia local.', erro);
  }
}

let banco;
function abrirBanco() {
  banco ??= new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rejeitar(pedido.error);
  });
  return banco;
}

async function operar(modo, funcao) {
  const transacao = (await abrirBanco()).transaction(LOJA, modo);
  const pedido = funcao(transacao.objectStore(LOJA));
  return new Promise((resolver, rejeitar) => {
    transacao.oncomplete = () => resolver(pedido.result);
    transacao.onabort = () => rejeitar(transacao.error);
  });
}
