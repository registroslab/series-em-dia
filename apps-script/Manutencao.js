/**
 * Séries em Dia: funções para executar no editor
 *
 * prepararPlanilha(): cria abas e colunas que faltarem. Pode rodar de novo sem apagar nada.
 * gerarAcesso(): cria um código de acesso novo e desconecta os aparelhos.
 * diagnosticar(): confere propriedades, abas e TMDB, sem mostrar segredos.
 */

function prepararPlanilha() {
  comTrava_(function () {
    const planilha = abrirPlanilha_();
    planilha.setSpreadsheetTimeZone(CONFIG.FUSO);
    Object.keys(ABAS).forEach(function (nomeAba) {
      const aba = planilha.getSheetByName(nomeAba) || planilha.insertSheet(nomeAba);
      const largura = aba.getLastColumn();
      const cabecalho = largura
        ? aba.getRange(1, 1, 1, largura).getValues()[0].map(function (nome) { return String(nome).trim(); })
        : [];
      const faltam = ABAS[nomeAba].map(function (coluna) { return coluna[0]; })
        .filter(function (nome) { return cabecalho.indexOf(nome) < 0; });
      if (faltam.length) {
        const excesso = largura + faltam.length - aba.getMaxColumns();
        if (excesso > 0) aba.insertColumnsAfter(aba.getMaxColumns(), excesso);
        aba.getRange(1, largura + 1, 1, faltam.length).setValues([faltam]).setFontWeight('bold');
      }
      const completo = cabecalho.concat(faltam);
      const linhas = aba.getMaxRows() - 1;
      ABAS[nomeAba].forEach(function (coluna) {
        if (linhas > 0) aba.getRange(2, completo.indexOf(coluna[0]) + 1, linhas, 1).setNumberFormat(formatoColuna_(coluna[1]));
      });
      aba.setFrozenRows(1);
      console.log(nomeAba + ': ' + (faltam.length ? faltam.length + ' colunas criadas' : 'já estava pronta'));
    });
  });
  console.log('Planilha pronta.');
}

function gerarAcesso() {
  const codigo = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty(CONFIG.PROPRIEDADES.ACESSO, codigo);
  console.log('Código de acesso novo. Guarde num lugar seguro, ele não será mostrado de novo:\n' + codigo
    + '\nQuem usava o código anterior foi desconectado.');
}

function diagnosticar() {
  const erros = [];
  const conferir = function (nome, funcao) {
    try {
      console.log('OK: ' + nome + (funcao() || ''));
    } catch (erro) {
      erros.push(nome);
      // A mensagem original pode trazer o ID da planilha.
      const mensagem = String(erro.message).replace(/[A-Za-z0-9_-]{25,}/g, '(oculto)');
      console.log('ERRO: ' + nome + '. ' + mensagem);
    }
  };

  Object.keys(CONFIG.PROPRIEDADES).forEach(function (chave) {
    const nome = CONFIG.PROPRIEDADES[chave];
    conferir('propriedade ' + nome, function () {
      if (!propriedade_(nome)) throw new Error('Não cadastrada.');
    });
  });
  conferir('tamanho do código de acesso', function () {
    if (propriedade_(CONFIG.PROPRIEDADES.ACESSO).length < CONFIG.MIN_CODIGO_ACESSO) throw new Error('Execute gerarAcesso().');
  });
  Object.keys(ABAS).forEach(function (nomeAba) {
    conferir('aba ' + nomeAba, function () {
      return ', ' + lerTabela_(abrirPlanilha_(), nomeAba).linhas.length + ' linhas';
    });
  });
  conferir('visualizações sem duplicidade', function () {
    const ativas = lerTabela_(abrirPlanilha_(), 'Visualizacoes').linhas
      .filter(function (v) { return !v.removido_em; }).map(chaveVisualizacao_);
    const repetidas = ativas.length - new Set(ativas).size;
    if (repetidas) throw new Error(repetidas + ' repetidas.');
  });
  conferir('chave do TMDB', function () { chamarTmdb_('/configuration'); });

  if (erros.length) throw new Error('Diagnóstico com ' + erros.length + ' erro(s). Veja as linhas com ERRO no registro.');
  console.log('Diagnóstico sem erros.');
}
