/**
 * Séries em Dia: leitura e gravação na planilha
 *
 * Colunas localizadas pelo nome do cabeçalho. Tudo em bloco, nunca célula a célula.
 */

/** Abas e colunas: [nome, tipo]. A primeira coluna nunca fica vazia numa linha válida. */
const ABAS = {
  Series: [
    ['serie_id', 'numero'], ['nome', 'texto'], ['nome_original', 'texto'], ['ano_estreia', 'numero'],
    ['generos', 'lista'], ['paises', 'lista'], ['criadores', 'lista'], ['emissoras', 'lista'],
    ['poster', 'texto'], ['fundo', 'texto'], ['situacao_tmdb', 'texto'],
    ['nota_tmdb', 'numero'], ['votos_tmdb', 'numero'], ['classificacao', 'texto'],
    ['onde_assistir', 'lista'], ['cor', 'texto'], ['rodada_atual', 'numero'], ['abandonada', 'logico'],
    ['minha_nota', 'numero'], ['streaming_assistido', 'texto'], ['anotacao', 'texto'],
    ['adicionada_em', 'texto'], ['catalogo_em', 'texto'], ['removida_em', 'texto'],
  ],
  Episodios: [
    ['serie_id', 'numero'], ['temporada', 'numero'], ['episodio', 'numero'], ['titulo', 'texto'],
    ['data_exibicao', 'data'], ['duracao_tmdb', 'numero'], ['imagem', 'texto'],
    ['nota_tmdb', 'numero'], ['votos_tmdb', 'numero'], ['convidados', 'lista'],
    ['duracao_manual', 'numero'], ['minha_nota', 'numero'], ['comentario', 'texto'],
  ],
  Elenco: [
    ['serie_id', 'numero'], ['pessoa_id', 'numero'], ['nome', 'texto'], ['foto', 'texto'],
    ['episodios', 'numero'], ['ordem', 'numero'],
  ],
  Visualizacoes: [
    ['id', 'texto'], ['serie_id', 'numero'], ['temporada', 'numero'], ['episodio', 'numero'],
    ['rodada', 'numero'], ['data_assistido', 'data'], ['criado_em', 'texto'], ['removido_em', 'texto'],
  ],
};

function abrirPlanilha_() {
  const id = propriedade_(CONFIG.PROPRIEDADES.PLANILHA);
  if (!id) throw new Error('Falta a propriedade ' + CONFIG.PROPRIEDADES.PLANILHA + '.');
  return SpreadsheetApp.openById(id);
}

/** Lê uma aba inteira. Cada linha vira um objeto, com a posição guardada em _linha. */
function lerTabela_(planilha, nomeAba) {
  const aba = planilha.getSheetByName(nomeAba);
  if (!aba) throw new Error('Falta a aba ' + nomeAba + '. Execute prepararPlanilha().');
  const valores = aba.getRange(1, 1, Math.max(1, aba.getLastRow()), Math.max(1, aba.getLastColumn())).getValues();
  const cabecalho = valores[0].map(function (nome) { return String(nome).trim(); });
  const colunas = ABAS[nomeAba].map(function (coluna) {
    const posicao = cabecalho.indexOf(coluna[0]);
    if (posicao < 0) throw new Error('Falta a coluna ' + coluna[0] + ' em ' + nomeAba + '. Execute prepararPlanilha().');
    return { nome: coluna[0], tipo: coluna[1], posicao: posicao };
  });
  const linhas = [];
  for (let i = 1; i < valores.length; i++) {
    if (valores[i][colunas[0].posicao] === '') continue;
    const objeto = { _linha: i + 1 };
    colunas.forEach(function (coluna) {
      objeto[coluna.nome] = daCelula_(valores[i][coluna.posicao], coluna.tipo);
    });
    linhas.push(objeto);
  }
  return { aba: aba, colunas: colunas, linhas: linhas };
}

/** Regrava linhas existentes, juntando as vizinhas num bloco só. */
function gravarLinhas_(tabela, objetos) {
  const ordenados = objetos.slice().sort(function (a, b) { return a._linha - b._linha; });
  agruparVizinhos_(ordenados, function (objeto) { return objeto._linha; }).forEach(function (bloco) {
    gravarBloco_(tabela, bloco[0]._linha, bloco, false);
  });
}

function acrescentarLinhas_(tabela, objetos) {
  if (!objetos.length) return;
  const inicio = tabela.aba.getLastRow() + 1;
  const falta = inicio + objetos.length - 1 - tabela.aba.getMaxRows();
  if (falta > 0) tabela.aba.insertRowsAfter(tabela.aba.getMaxRows(), falta);
  gravarBloco_(tabela, inicio, objetos, true);
  objetos.forEach(function (objeto, i) {
    objeto._linha = inicio + i;
    tabela.linhas.push(objeto);
  });
}

/** Deve ser a última operação na tabela: as posições em _linha deixam de valer. */
function excluirLinhas_(tabela, objetos) {
  const ordenados = objetos.slice().sort(function (a, b) { return a._linha - b._linha; });
  agruparVizinhos_(ordenados, function (objeto) { return objeto._linha; }).reverse().forEach(function (bloco) {
    tabela.aba.deleteRows(bloco[0]._linha, bloco.length);
  });
}

/** Grava só as colunas do app: colunas extras criadas pelo usuário ficam intactas. */
function gravarBloco_(tabela, linhaInicial, objetos, definirFormato) {
  const ordenadas = tabela.colunas.slice().sort(function (a, b) { return a.posicao - b.posicao; });
  agruparVizinhos_(ordenadas, function (coluna) { return coluna.posicao; }).forEach(function (colunas) {
    const faixa = tabela.aba.getRange(linhaInicial, colunas[0].posicao + 1, objetos.length, colunas.length);
    if (definirFormato) {
      faixa.setNumberFormats(objetos.map(function () {
        return colunas.map(function (coluna) { return formatoColuna_(coluna.tipo); });
      }));
    }
    faixa.setValues(objetos.map(function (objeto) {
      return colunas.map(function (coluna) { return paraCelula_(objeto[coluna.nome], coluna.tipo); });
    }));
  });
}

function agruparVizinhos_(itens, posicao) {
  const blocos = [];
  itens.forEach(function (item) {
    const ultimo = blocos[blocos.length - 1];
    if (ultimo && posicao(item) === posicao(ultimo[ultimo.length - 1]) + 1) ultimo.push(item);
    else blocos.push([item]);
  });
  return blocos;
}

function formatoColuna_(tipo) {
  return tipo === 'numero' || tipo === 'logico' ? 'General' : '@';
}

function paraCelula_(valor, tipo) {
  if (tipo === 'logico') return valor === true;
  if (tipo === 'lista') return valor ? JSON.stringify(valor) : '';
  if (valor === undefined || valor === null) return '';
  if (tipo === 'numero') return valor;
  // O apóstrofo inicial impede que o texto vire fórmula.
  return /^[=+\-@']/.test(valor) ? "'" + valor : String(valor);
}

function daCelula_(valor, tipo) {
  if (tipo === 'logico') return valor === true || String(valor).toUpperCase() === 'TRUE';
  if (tipo === 'numero') return valor === '' || isNaN(Number(valor)) ? '' : Number(valor);
  if (tipo === 'lista') {
    try {
      return valor === '' ? [] : JSON.parse(valor);
    } catch (erro) {
      return [];
    }
  }
  if (valor instanceof Date) return Utilities.formatDate(valor, CONFIG.FUSO, 'yyyy-MM-dd');
  // Se o Sheets guardou o apóstrofo de proteção, ele sai aqui.
  return String(valor).replace(/^'(?=[=+\-@'])/, '');
}
