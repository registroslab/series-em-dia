import test from 'node:test';
import assert from 'node:assert/strict';
import { criarApi } from './apoio/simulador.mjs';

/** API com um Drive e gatilhos de mentira. */
function comDrive() {
  const { contexto, estado } = criarApi(() => [404, {}]);
  const arquivos = { planilha: { lixo: false }, alheio: { lixo: false } };
  let gatilhos = [{ getHandlerFunction: () => 'atualizarCatalogoDiario' }];
  let total = 0;
  const criar = (dados) => { const id = `arq${++total}`; arquivos[id] = { lixo: false, ...dados }; return id; };
  const abrir = (id) => {
    if (!arquivos[id]) throw new Error('Não existe');
    return {
      getId: () => id,
      isTrashed: () => arquivos[id].lixo,
      setTrashed: (v) => { arquivos[id].lixo = v; },
      makeCopy: (nome, pasta) => abrir(criar({ nome, pasta: pasta.getId() })),
    };
  };
  contexto.DriveApp = { getFileById: abrir, getFolderById: abrir, createFolder: (nome) => abrir(criar({ nome, ehPasta: true })) };
  contexto.ScriptApp = {
    WeekDay: { SUNDAY: 'domingo' },
    getProjectTriggers: () => [...gatilhos],
    deleteTrigger: (t) => { gatilhos = gatilhos.filter((g) => g !== t); },
    newTrigger: (funcao) => {
      const passo = { timeBased: () => passo, onWeekDay: () => passo, atHour: () => passo, create: () => gatilhos.push({ getHandlerFunction: () => funcao }) };
      return passo;
    },
  };
  return {
    contexto, estado, arquivos,
    funcoes: () => gatilhos.map((t) => t.getHandlerFunction()),
    copias: () => Object.values(arquivos).filter((a) => a.pasta),
    pastas: () => Object.values(arquivos).filter((a) => a.ehPasta),
  };
}

test('cópia: guarda as 8 últimas e não toca em outro arquivo', () => {
  const d = comDrive();
  for (let i = 0; i < 11; i++) d.contexto.copiarPlanilhaSemanal();
  assert.deepEqual(d.copias().map((c) => c.lixo), [true, true, true, ...Array(8).fill(false)]);
  assert.equal(d.pastas().length, 1);
  assert.equal(d.arquivos.planilha.lixo || d.arquivos.alheio.lixo, false);
  assert.doesNotMatch(d.estado.registros.join(), /planilha|arq\d/);
});

test('cópia: ativar duas vezes deixa um gatilho só e preserva o do catálogo', () => {
  const d = comDrive();
  d.contexto.ativarCopiaSemanal();
  d.contexto.ativarCopiaSemanal();
  assert.deepEqual(d.funcoes(), ['atualizarCatalogoDiario', 'copiarPlanilhaSemanal']);
  assert.equal(d.copias().length, 2);
});

test('cópia: pasta na lixeira ou cópia apagada à mão não param a rotina', () => {
  const d = comDrive();
  for (let i = 0; i < 8; i++) d.contexto.copiarPlanilhaSemanal();
  delete d.arquivos[JSON.parse(d.estado.propriedades.COPIAS_IDS)[0]];
  d.pastas()[0].lixo = true;
  d.contexto.copiarPlanilhaSemanal();
  assert.equal(d.pastas().length, 2);
  assert.equal(JSON.parse(d.estado.propriedades.COPIAS_IDS).length, 8);
});
