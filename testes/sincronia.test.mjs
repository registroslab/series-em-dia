// Fila de envio e cópia local, contra a API simulada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarSincronia } from '../app/js/sincronia.js';
import { dataDeHoje } from '../app/js/dados.js';
import { criarFiltroDeToque } from '../app/js/dom.js';
import { enderecoValido } from '../app/js/api.js';

const erro = (codigo) => Object.assign(new Error(codigo), { codigo });
const item = (episodio, mais) => ({ id: crypto.randomUUID(), serie_id: 1, temporada: 1, episodio, rodada: 1, data_assistido: '2026-01-01', ...mais });
const mesmaVista = (a, b) => ['serie_id', 'temporada', 'episodio', 'rodada'].every((c) => a[c] === b[c]);

function preparar() {
  const servidor = { vistas: [], removidas: new Set(), chamadas: [], falha: null, perderResposta: false, aoChamar: null };
  const guardado = { fila: [], recusadas: [], copia: null };
  const recusas = [];
  const agendados = [];
  const armazem = {
    lerFila: () => structuredClone(guardado.fila),
    mudarFila: (f) => { guardado.fila = structuredClone(f(structuredClone(guardado.fila))); },
    lerRecusadas: () => structuredClone(guardado.recusadas),
    mudarRecusadas: (f) => { guardado.recusadas = structuredClone(f(structuredClone(guardado.recusadas))); },
    lerCopia: async () => structuredClone(guardado.copia),
    salvarCopia: async (d) => { guardado.copia = structuredClone(d); },
  };
  async function chamar(acao, dados) {
    servidor.chamadas.push(acao);
    await servidor.aoChamar?.(acao);
    if (servidor.falha) throw erro(servidor.falha);
    let resposta;
    if (acao === 'carregar') resposta = { series: [], episodios: [], elenco: [], visualizacoes: structuredClone(servidor.vistas) };
    if (acao === 'marcar') {
      resposta = { ids: dados.itens.map((i) => {
        if (servidor.removidas.has(i.id)) return i.id;
        const existente = servidor.vistas.find((v) => mesmaVista(v, i));
        if (!existente) servidor.vistas.push({ ...i });
        return existente?.id ?? i.id;
      }) };
    }
    if (acao === 'desmarcar') {
      dados.ids.forEach((id) => servidor.removidas.add(id));
      servidor.vistas = servidor.vistas.filter((v) => !dados.ids.includes(v.id));
      resposta = { ids: dados.ids };
    }
    if (servidor.perderResposta) throw erro('SEM_CONEXAO');
    return resposta;
  }
  const abrir = () => criarSincronia({ chamar, armazem, aoMudar() {}, aoRecusar: (e) => recusas.push(e.codigo), agendar: (f, ms) => agendados.push(ms) });
  return { servidor, guardado, recusas, agendados, abrir };
}

test('marcar aparece na hora e sai da fila só depois da resposta', async () => {
  const { servidor, guardado, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  s.registrar('marcar', { itens: [item(1)] });
  assert.equal(s.dados().visualizacoes.length, 1);
  assert.equal(guardado.fila.length, 1);
  await s.sincronizar();
  assert.equal(guardado.fila.length, 0);
  assert.equal(guardado.copia.visualizacoes.length, 1);
  assert.equal(servidor.vistas.length, 1);
  assert.deepEqual(s.situacao(), { estado: 'salvo', pendentes: 0, recusadas: 0 });
});

test('sem conexão: a marcação continua visível, sobrevive a fechar o app e é enviada depois', async () => {
  const { servidor, agendados, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  servidor.falha = 'SEM_CONEXAO';
  s.registrar('marcar', { itens: [item(1)] });
  s.registrar('marcar', { itens: [item(2)] });
  await s.sincronizar();
  assert.deepEqual(s.situacao(), { estado: 'sem_conexao', pendentes: 2, recusadas: 0 });
  assert.ok(agendados.length > 0);

  const reaberto = abrir();
  await reaberto.lerCopiaLocal();
  assert.equal(reaberto.dados().visualizacoes.length, 2);
  servidor.falha = null;
  await reaberto.sincronizar({ recarregar: true });
  assert.deepEqual(servidor.vistas.map((v) => v.episodio), [1, 2]);
  assert.equal(reaberto.dados().visualizacoes.length, 2);
});

test('resposta perdida: reenviar não duplica e desfazer chega ao servidor', async () => {
  const { servidor, guardado, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  servidor.perderResposta = true;
  const marcacao = s.registrar('marcar', { itens: [item(1)] });
  await s.sincronizar();
  assert.equal(servidor.vistas.length, 1);
  s.desfazerMarcacao(marcacao);
  assert.equal(s.dados().visualizacoes.length, 0);
  servidor.perderResposta = false;
  await s.sincronizar();
  assert.equal(servidor.vistas.length, 0);
  assert.equal(guardado.fila.length, 0);
});

test('desfazer antes de qualquer tentativa só tira da fila', async () => {
  const { servidor, guardado, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  servidor.falha = 'SEM_CONEXAO';
  s.registrar('marcar', { itens: [item(1)] });
  await s.sincronizar();
  const segunda = s.registrar('marcar', { itens: [item(2)] });
  s.desfazerMarcacao(segunda);
  assert.equal(guardado.fila.length, 1);
  assert.deepEqual(s.dados().visualizacoes.map((v) => v.episodio), [1]);
});

test('desfazer durante o envio, com o episódio já marcado em outro aparelho', async () => {
  const { servidor, guardado, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  servidor.vistas.push(item(1));
  let marcacao;
  servidor.aoChamar = (acao) => { if (acao === 'marcar') s.desfazerMarcacao(marcacao); };
  marcacao = s.registrar('marcar', { itens: [item(1)] });
  await s.sincronizar();
  assert.equal(servidor.vistas.length, 0);
  assert.equal(guardado.copia.visualizacoes.length, 0);
});

test('marcação feita durante a leitura não some nem fica sem envio', async () => {
  const { servidor, abrir } = preparar();
  const s = abrir();
  servidor.aoChamar = (acao) => {
    if (acao !== 'carregar') return;
    servidor.aoChamar = null;
    s.registrar('marcar', { itens: [item(1)] });
  };
  await s.sincronizar({ recarregar: true });
  assert.equal(s.dados().visualizacoes.length, 1);
  assert.equal(servidor.vistas.length, 1);
});

test('ação recusada sai da fila, avisa e busca os dados de novo', async () => {
  const { servidor, guardado, recusas, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  servidor.falha = 'DADOS_INVALIDOS';
  servidor.aoChamar = (acao) => { if (acao === 'carregar') servidor.falha = null; };
  s.registrar('marcar', { itens: [item(1)] });
  await s.sincronizar();
  assert.deepEqual(recusas, ['DADOS_INVALIDOS']);
  assert.equal(guardado.fila.length, 0);
  assert.equal(s.dados().visualizacoes.length, 0);
});

test('ação recusada fica guardada, sobrevive a fechar o app e pode ser enviada de novo', async () => {
  const { servidor, guardado, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  servidor.aoChamar = (acao) => { servidor.falha = acao === 'marcar' ? 'DADOS_INVALIDOS' : null; };
  s.registrar('marcar', { itens: [item(1), item(2)] });
  await s.sincronizar();
  assert.deepEqual(s.situacao(), { estado: 'salvo', pendentes: 0, recusadas: 1 });
  assert.equal(guardado.recusadas[0].motivo, 'DADOS_INVALIDOS');

  const reaberto = abrir();
  await reaberto.tentarRecusadas();
  assert.equal(guardado.recusadas.length, 1, 'recusada de novo, não duplica nem some');
  servidor.aoChamar = () => { servidor.falha = null; };
  await reaberto.tentarRecusadas();
  assert.deepEqual(servidor.vistas.map((v) => v.episodio), [1, 2]);
  assert.deepEqual(reaberto.situacao(), { estado: 'salvo', pendentes: 0, recusadas: 0 });
});

test('desfazer uma marcação recusada tira ela da lista, e descartar também', async () => {
  const { servidor, guardado, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  servidor.aoChamar = (acao) => { servidor.falha = acao === 'marcar' ? 'DADOS_INVALIDOS' : null; };
  const primeira = s.registrar('marcar', { itens: [item(1)] });
  await s.sincronizar();
  s.desfazerMarcacao(primeira);
  assert.equal(guardado.recusadas.length, 0);
  s.registrar('marcar', { itens: [item(2)] });
  await s.sincronizar();
  s.descartarRecusadas(guardado.recusadas.map((a) => a.chave));
  assert.equal(s.situacao().recusadas, 0);
  assert.ok(!servidor.chamadas.includes('desmarcar'));
});

test('toque duplo: só o segundo toque no mesmo botão é ignorado', () => {
  let agora = 1000;
  const repetido = criarFiltroDeToque(() => agora);
  assert.equal(repetido('ep-1-1'), false);
  agora += 150;
  assert.equal(repetido('ep-1-1'), true);
  assert.equal(repetido('ep-1-2'), false);
  agora += 600;
  assert.equal(repetido('ep-1-2'), false);
});

test('código recusado mantém a fila', async () => {
  const { servidor, abrir } = preparar();
  const s = abrir();
  await s.sincronizar({ recarregar: true });
  servidor.falha = 'ACESSO_NEGADO';
  s.registrar('marcar', { itens: [item(1)] });
  await s.sincronizar();
  assert.deepEqual(s.situacao(), { estado: 'acesso_negado', pendentes: 1, recusadas: 0 });
});

test('hoje segue o fuso de Fortaleza', () => {
  assert.equal(dataDeHoje(new Date('2026-01-01T02:59:00Z')), '2025-12-31');
  assert.equal(dataDeHoje(new Date('2026-01-01T03:00:00Z')), '2026-01-01');
});

test('endereço da API: só Apps Script ou este computador', () => {
  for (const url of ['https://script.google.com/macros/s/abc/exec', 'http://localhost:4173/api']) assert.ok(enderecoValido(url), url);
  for (const url of ['', 'abc', 'http://script.google.com/macros/s/abc/exec', 'https://script.google.com/macros/s/abc/dev',
    'https://script.google.com.exemplo.com/macros/s/abc/exec', 'https://exemplo.com/exec']) assert.ok(!enderecoValido(url), url);
});
