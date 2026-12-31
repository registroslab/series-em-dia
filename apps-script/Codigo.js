/**
 * Séries em Dia: API
 * Versão 1.2.0
 *
 * Web app que lê e grava na planilha do usuário e consulta o TMDB.
 * Contrato em docs/dados-e-api.md.
 *
 * Arquivos: Codigo (entrada e configuração), Acoes, Catalogo, Tmdb, Planilha,
 * Validacao, Manutencao e Copia (funções para executar no editor).
 *
 * Histórico
 * 1.2.0 (2026-12-31): cópia semanal da planilha.
 * 1.1.0 (2026-12-30): atualização diária do catálogo.
 * 1.0.0 (2026-12-30): planilha, código de acesso, diagnóstico e ações da API.
 */

const CONFIG = {
  APP: 'series-em-dia',
  FUSO: 'America/Fortaleza',
  // Só os NOMES das propriedades do script. Os valores nunca ficam no código.
  PROPRIEDADES: {
    PLANILHA: 'PLANILHA_ID',
    TMDB: 'TMDB_TOKEN',
    ACESSO: 'ACESSO_TOKEN',
  },
  TMDB: {
    URL_BASE: 'https://api.themoviedb.org/3',
    IDIOMA: 'pt-BR',
    PAIS: 'BR',
    TENTATIVAS: 3,
    MAX_ANEXOS: 20,
  },
  ESPERA_TRAVA_MS: 20000,
  TEMPO_MAXIMO_MS: 270000,
  // De quantos em quantos dias a rotina diária renova cada série.
  DIAS_EM_ANDAMENTO: 3,
  DIAS_ENCERRADA: 90,
  MAX_ELENCO: 15,
  MAX_CONVIDADOS: 20,
  MAX_RESULTADOS: 20,
  MAX_ITENS: 2000,
  MAX_TEXTO: 2000,
  MIN_CODIGO_ACESSO: 32,
  CORES: ['#B3301A', '#0B5FB0', '#6B2FA0', '#00665A', '#7A4E00', '#8E1F5B', '#9A3B12', '#2F4A6B', '#4A3A8C'],
};

/** Erro que pode ser mostrado ao usuário. Qualquer outro vira INTERNO, sem detalhes. */
class ErroApi extends Error {
  constructor(codigo, mensagem) {
    super(mensagem);
    this.codigo = codigo;
  }
}

function doGet() {
  return responder_({ ok: true, app: CONFIG.APP });
}

function doPost(e) {
  try {
    const pedido = lerPedido_(e);
    conferirAcesso_(pedido.acesso);
    const acoes = acoes_();
    if (typeof pedido.acao !== 'string' || !Object.prototype.hasOwnProperty.call(acoes, pedido.acao)) {
      throw new ErroApi('DADOS_INVALIDOS', 'Ação desconhecida.');
    }
    const dados = pedido.dados === undefined || pedido.dados === null ? {} : pedido.dados;
    if (!ehObjeto_(dados)) throw new ErroApi('DADOS_INVALIDOS', 'Os dados do pedido são inválidos.');
    return responder_({ ok: true, dados: acoes[pedido.acao](dados) });
  } catch (erro) {
    if (erro instanceof ErroApi) {
      return responder_({ ok: false, erro: { codigo: erro.codigo, mensagem: erro.message } });
    }
    console.error(erro && erro.stack ? erro.stack : String(erro));
    return responder_({
      ok: false,
      erro: { codigo: 'INTERNO', mensagem: 'Algo deu errado no servidor. Tente de novo em instantes.' },
    });
  }
}

function lerPedido_(e) {
  let pedido = null;
  try {
    pedido = JSON.parse(e.postData.contents);
  } catch (erro) {
    pedido = null;
  }
  if (!ehObjeto_(pedido)) throw new ErroApi('DADOS_INVALIDOS', 'O pedido não está no formato esperado.');
  return pedido;
}

function conferirAcesso_(informado) {
  const correto = propriedade_(CONFIG.PROPRIEDADES.ACESSO);
  const valido = correto.length >= CONFIG.MIN_CODIGO_ACESSO
    && typeof informado === 'string' && iguais_(informado, correto);
  if (!valido) throw new ErroApi('ACESSO_NEGADO', 'Código de acesso inválido.');
}

/** Compara sem parar na primeira diferença. */
function iguais_(a, b) {
  let diferenca = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diferenca |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return diferenca === 0;
}

function responder_(corpo) {
  return ContentService.createTextOutput(JSON.stringify(corpo)).setMimeType(ContentService.MimeType.JSON);
}

function propriedade_(nome) {
  return (PropertiesService.getScriptProperties().getProperty(nome) || '').trim();
}

/** Executa uma escrita sozinha: duas ao mesmo tempo poderiam se sobrescrever. */
function comTrava_(funcao) {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(CONFIG.ESPERA_TRAVA_MS)) {
    throw new ErroApi('OCUPADO', 'Outra gravação está em andamento. Tente de novo em instantes.');
  }
  try {
    const resultado = funcao();
    SpreadsheetApp.flush();
    return resultado;
  } finally {
    trava.releaseLock();
  }
}

function agora_() {
  return new Date().toISOString();
}

function hoje_() {
  return Utilities.formatDate(new Date(), CONFIG.FUSO, 'yyyy-MM-dd');
}
