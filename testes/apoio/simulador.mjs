// Executa os arquivos de apps-script/ com planilha, trava e TMDB simulados.
import vm from 'node:vm';
import { readdirSync, readFileSync } from 'node:fs';

const PASTA = new URL('../../apps-script/', import.meta.url);

class Aba {
  constructor() { this.celulas = []; this.formatos = []; this.maxLinhas = 5; this.maxColunas = 4; }
  getMaxRows() { return this.maxLinhas; }
  getMaxColumns() { return this.maxColunas; }
  getLastRow() { return this.celulas.reduce((u, l, i) => ((l ?? []).some((v) => v !== '' && v !== undefined) ? i + 1 : u), 0); }
  getLastColumn() { return Math.max(0, ...this.celulas.map((l) => (l ?? []).length)); }
  insertRowsAfter(_, n) { this.maxLinhas += n; }
  insertColumnsAfter(_, n) { this.maxColunas += n; }
  deleteRows(inicio, n) { this.celulas.splice(inicio - 1, n); this.formatos.splice(inicio - 1, n); this.maxLinhas -= n; }
  setFrozenRows() {}
  getRange(linha, coluna, linhas = 1, colunas = 1) {
    if (linha + linhas - 1 > this.maxLinhas || coluna + colunas - 1 > this.maxColunas) throw new Error('Fora da grade');
    const cada = (f) => { for (let i = 0; i < linhas; i++) for (let j = 0; j < colunas; j++) f(i, j, linha - 1 + i, coluna - 1 + j); };
    const faixa = {
      getValues: () => Array.from({ length: linhas }, (_, i) => Array.from({ length: colunas }, (_, j) => this.celulas[linha - 1 + i]?.[coluna - 1 + j] ?? '')),
      setValues: (valores) => {
        if (valores.length !== linhas || valores.some((l) => l.length !== colunas)) throw new Error('Tamanho errado');
        cada((i, j, l, c) => { (this.celulas[l] ??= [])[c] = converter(valores[i][j], this.formatos[l]?.[c]); });
        return faixa;
      },
      setNumberFormats: (f) => { cada((i, j, l, c) => { (this.formatos[l] ??= [])[c] = f[i][j]; }); return faixa; },
      setNumberFormat: (f) => { cada((i, j, l, c) => { (this.formatos[l] ??= [])[c] = f; }); return faixa; },
      setFontWeight: () => faixa,
    };
    return faixa;
  }
}

// Imita o Sheets: consome o apóstrofo, cria fórmula e converte data em coluna sem formato de texto.
function converter(valor, formato) {
  if (typeof valor !== 'string') return valor;
  if (valor.startsWith("'")) return valor.slice(1);
  if (valor.startsWith('=')) throw new Error('Virou fórmula: ' + valor);
  if (formato !== '@' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return new Date(valor);
  return valor;
}

export const ACESSO = 'a'.repeat(64);

export function criarApi(tmdb) {
  const abas = {};
  const propriedades = { PLANILHA_ID: 'planilha', TMDB_TOKEN: 'token-tmdb', ACESSO_TOKEN: ACESSO };
  const estado = { travada: false, registros: [], abas, propriedades };
  const registrar = (...textos) => estado.registros.push(textos.join(' '));
  const planilha = {
    getSheetByName: (n) => abas[n] ?? null,
    insertSheet: (n) => (abas[n] = new Aba()),
    setSpreadsheetTimeZone() {},
  };
  const contexto = vm.createContext({
    console: { log: registrar, warn: registrar, error: registrar },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (n) => propriedades[n] ?? null, setProperty: (n, v) => { propriedades[n] = v; } }) },
    SpreadsheetApp: { openById: () => planilha, flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => !estado.travada, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
    UrlFetchApp: { fetch: (url) => { const [codigo, corpo] = tmdb(new URL(url)); return { getResponseCode: () => codigo, getContentText: () => JSON.stringify(corpo) }; } },
    Utilities: {
      sleep() {},
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, fuso) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(d),
    },
  });
  for (const nome of readdirSync(PASTA).filter((n) => n.endsWith('.js'))) {
    vm.runInContext(readFileSync(new URL(nome, PASTA), 'utf8'), contexto, { filename: nome });
  }
  const executar = (codigo) => vm.runInContext(codigo, contexto);
  const chamar = (acao, dados, acesso = ACESSO) => JSON.parse(contexto.doPost({ postData: { contents: JSON.stringify({ acesso, acao, dados }) } }));
  return { estado, executar, chamar, contexto };
}
