// Fila de envio e cópia local.
// Toda marcação entra na fila (gravada no aparelho) antes de ir ao servidor e só sai dela depois da resposta.
// Envio e leitura nunca correm ao mesmo tempo: uma leitura começada antes de um envio traria dados velhos.

import { aplicarAcao, idsTrocados, incorporarSerie, trocarIds } from './dados.js';

const ESPERAS_MS = [5000, 15000, 60000];
// Repetir na hora não resolve: o servidor recusou o conteúdo. A ação sai da fila, para não travar as outras, e fica guardada.
const RECUSAS = ['DADOS_INVALIDOS', 'NAO_ENCONTRADO'];

export function criarSincronia({ chamar, armazem, aoMudar, aoRecusar, comTrava = (funcao) => funcao(), agendar = setTimeout }) {
  let copia = null;
  let rodando = null;
  let querRecarregar = false;
  let estado = 'salvo';
  let falhas = 0;
  let temporizador;

  const mudarEstado = (novo) => {
    estado = novo;
    aoMudar();
  };

  function dados() {
    return copia && armazem.lerFila().reduce(aplicarAcao, copia);
  }

  async function lerCopiaLocal() {
    copia = (await armazem.lerCopia()) ?? copia;
    aoMudar();
  }

  function usarCopia(nova) {
    copia = nova;
    return armazem.salvarCopia(nova);
  }

  /** Muda a tela na hora e envia por trás. Devolve a ação, para poder desfazer. */
  function registrar(acao, pedido) {
    const nova = { chave: crypto.randomUUID(), acao, dados: pedido, criada_em: new Date().toISOString() };
    armazem.mudarFila((fila) => [...fila, nova]);
    aoMudar();
    sincronizar();
    return nova;
  }

  function desfazerMarcacao(marcacao) {
    if (armazem.lerRecusadas().some((a) => a.chave === marcacao.chave)) {
      tirarRecusadas([marcacao.chave]);
      return;
    }
    // Só sai da fila sem avisar o servidor se nunca houve tentativa: a resposta pode ter se perdido no caminho.
    if (armazem.lerFila().some((a) => a.chave === marcacao.chave && !a.tentada)) {
      armazem.mudarFila((fila) => fila.filter((a) => a.chave !== marcacao.chave));
      aoMudar();
      return;
    }
    const mesma = (item) => (v) => v.serie_id === item.serie_id && v.temporada === item.temporada
      && v.episodio === item.episodio && v.rodada === item.rodada;
    const ids = marcacao.dados.itens.map((item) => dados().visualizacoes.find(mesma(item))?.id).filter(Boolean);
    if (ids.length) registrar('desmarcar', { ids });
  }

  function tirarRecusadas(chaves) {
    armazem.mudarRecusadas((lista) => lista.filter((a) => !chaves.includes(a.chave)));
    aoMudar();
  }

  /** Voltam para a fila na ordem em que foram feitas. */
  function tentarRecusadas() {
    const lista = armazem.lerRecusadas();
    const chaves = lista.map((a) => a.chave);
    // Entra na fila antes de sair daqui: se o app fechar no meio, nada se perde.
    armazem.mudarFila((fila) => [...fila.filter((a) => !chaves.includes(a.chave)), ...lista.map(({ motivo, ...acao }) => acao)]);
    tirarRecusadas(chaves);
    return sincronizar();
  }

  /** Envia a fila e, se pedido, busca os dados de novo. Nunca rejeita. */
  function sincronizar({ recarregar = false } = {}) {
    querRecarregar ||= recarregar;
    if (rodando) return rodando;
    clearTimeout(temporizador);
    rodando = Promise.resolve(comTrava(executar)).then(liberar);
    return rodando;
  }

  function liberar(concluiu) {
    rodando = null;
    // Algo entrou entre a última conferência e agora.
    if (concluiu && (armazem.lerFila().length || querRecarregar)) return sincronizar();
    return undefined;
  }

  /**
   * Não passa pela fila: os dados da série vêm do servidor. Rejeita se não der certo.
   * Antes, envia o que está pendente: uma remoção atrasada da mesma série a tiraria de novo.
   */
  async function adicionarSerie(serieId) {
    if (armazem.lerFila().length) await sincronizar();
    while (rodando) await rodando;
    if (armazem.lerFila().length) throw Object.assign(new Error('Ainda há alterações por enviar.'), { codigo: 'SEM_CONEXAO' });
    const pedido = Promise.resolve(comTrava(async () => {
      const nova = await chamar('adicionar', { serie_id: serieId });
      copia = (await armazem.lerCopia()) ?? copia;
      if (copia) await usarCopia(incorporarSerie(copia, nova));
    }));
    rodando = pedido.then(() => true, () => true).then(liberar);
    await pedido;
    aoMudar();
  }

  async function executar() {
    try {
      // Outra janela pode ter atualizado a cópia.
      copia = (await armazem.lerCopia()) ?? copia;
      for (;;) {
        const [acao] = armazem.lerFila();
        if (acao) await enviar(acao);
        else if (querRecarregar) await recarregarDados();
        else break;
      }
      falhas = 0;
      mudarEstado('salvo');
      return true;
    } catch (erro) {
      tratarFalha(erro);
      return false;
    }
  }

  async function enviar(acao) {
    mudarEstado('salvando');
    armazem.mudarFila((fila) => fila.map((a) => (a.chave === acao.chave ? { ...a, tentada: true } : a)));
    let resposta;
    try {
      resposta = await chamar(acao.acao, acao.dados);
    } catch (erro) {
      if (!RECUSAS.includes(erro.codigo)) throw erro;
      armazem.mudarRecusadas((lista) => [...lista.filter((a) => a.chave !== acao.chave), { ...acao, motivo: erro.message }]);
      armazem.mudarFila((fila) => fila.filter((a) => a.chave !== acao.chave));
      querRecarregar = true;
      aoRecusar(erro);
      return;
    }
    const trocas = idsTrocados(acao, resposta);
    // A cópia é gravada antes de tirar da fila: se o app fechar no meio, a ação só é reenviada.
    if (copia) await usarCopia(aplicarAcao(copia, trocarIds(acao, trocas)));
    armazem.mudarFila((fila) => fila.filter((a) => a.chave !== acao.chave).map((a) => trocarIds(a, trocas)));
  }

  async function recarregarDados() {
    mudarEstado('atualizando');
    const nova = await chamar('carregar', {});
    querRecarregar = false;
    await usarCopia(nova);
  }

  function tratarFalha(erro) {
    if (!erro.codigo) console.error(erro);
    if (erro.codigo === 'ACESSO_NEGADO') return mudarEstado('acesso_negado');
    if (armazem.lerFila().length) {
      temporizador = agendar(() => sincronizar(), ESPERAS_MS[Math.min(falhas, ESPERAS_MS.length - 1)]);
    }
    falhas += 1;
    return mudarEstado(erro.codigo === 'SEM_CONEXAO' ? 'sem_conexao' : 'erro');
  }

  return {
    dados,
    lerCopiaLocal,
    usarCopia,
    registrar,
    desfazerMarcacao,
    adicionarSerie,
    sincronizar,
    tentarRecusadas,
    descartarRecusadas: tirarRecusadas,
    situacao: () => ({ estado, pendentes: armazem.lerFila().length, recusadas: armazem.lerRecusadas().length }),
  };
}
