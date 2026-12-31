// Conversa com o Apps Script. Contrato em docs/dados-e-api.md.

const TEMPO_LIMITE_MS = 60000;

/** `codigo`: os da API, mais SEM_CONEXAO (o pedido não chegou ou a resposta não voltou) e RESPOSTA_INVALIDA. */
export class ErroApi extends Error {
  constructor(codigo, mensagem) {
    super(mensagem);
    this.codigo = codigo;
  }
}

/** Aceita só o endereço de uma implantação do Apps Script, ou a API simulada deste computador. */
export function enderecoValido(texto) {
  let url;
  try {
    url = new URL(texto);
  } catch {
    return false;
  }
  if (url.protocol === 'https:' && url.hostname === 'script.google.com') return /^\/macros\/.+\/exec$/.test(url.pathname);
  return url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
}

export async function chamarApi({ url, acesso }, acao, dados = {}) {
  let resposta;
  let texto;
  try {
    // text/plain evita a consulta prévia (CORS), que o Apps Script não responde.
    resposta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ acesso, acao, dados }),
      credentials: 'omit',
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
    texto = await resposta.text();
  } catch {
    throw new ErroApi('SEM_CONEXAO', 'Não foi possível falar com o servidor.');
  }

  let corpo;
  try {
    corpo = JSON.parse(texto);
  } catch {
    corpo = null;
  }
  if (corpo?.ok === true && corpo.dados) return corpo.dados;
  if (corpo?.erro?.codigo) throw new ErroApi(corpo.erro.codigo, corpo.erro.mensagem);
  throw new ErroApi('RESPOSTA_INVALIDA', 'O servidor respondeu algo inesperado.');
}
