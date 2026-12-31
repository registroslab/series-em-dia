/**
 * Séries em Dia: conferência dos dados recebidos
 */

function invalido_(mensagem) {
  return new ErroApi('DADOS_INVALIDOS', mensagem);
}

function ehObjeto_(valor) {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function exigirInteiro_(valor, minimo, maximo, nome) {
  if (!Number.isInteger(valor) || valor < minimo || valor > maximo) throw invalido_('Valor inválido em ' + nome + '.');
  return valor;
}

function exigirSerieId_(valor) {
  return exigirInteiro_(valor, 1, 1e9, 'serie_id');
}

function exigirTexto_(valor, nome) {
  if (typeof valor !== 'string') throw invalido_('Valor inválido em ' + nome + '.');
  if (valor.length > CONFIG.MAX_TEXTO) throw invalido_('O texto passa de ' + CONFIG.MAX_TEXTO + ' caracteres.');
  return valor;
}

function exigirUuid_(valor) {
  if (typeof valor !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(valor)) {
    throw invalido_('Identificador de visualização inválido.');
  }
  return valor.toLowerCase();
}

/** Vazio significa "não lembro". */
function exigirDataAssistido_(valor) {
  if (valor === '') return '';
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) throw invalido_('Data inválida.');
  const partes = valor.split('-').map(Number);
  const data = new Date(Date.UTC(partes[0], partes[1] - 1, partes[2]));
  if (partes[0] < 1900 || data.toISOString().slice(0, 10) !== valor) throw invalido_('Data inválida.');
  if (valor > hoje_()) throw invalido_('A data não pode ser futura.');
  return valor;
}

function exigirItens_(valor, minimo) {
  if (!Array.isArray(valor) || valor.length < minimo || valor.length > CONFIG.MAX_ITENS) {
    throw invalido_('Lista de itens inválida.');
  }
  return valor;
}

function exigirVisualizacao_(item) {
  if (!ehObjeto_(item)) throw invalido_('Item inválido.');
  return {
    id: exigirUuid_(item.id),
    serie_id: exigirSerieId_(item.serie_id),
    temporada: exigirInteiro_(item.temporada, 0, 9999, 'temporada'),
    episodio: exigirInteiro_(item.episodio, 0, 99999, 'episodio'),
    rodada: exigirInteiro_(item.rodada, 1, 999, 'rodada'),
    data_assistido: exigirDataAssistido_(item.data_assistido),
  };
}

function exigirNota_(valor) {
  return valor === '' ? '' : exigirInteiro_(valor, 1, 5, 'minha_nota');
}

/** Aceita só os campos previstos: o aparelho não altera dados do catálogo. */
function exigirCampos_(dados, chaves, regras) {
  const campos = {};
  Object.keys(dados).forEach(function (nome) {
    if (chaves.indexOf(nome) >= 0) return;
    if (!Object.prototype.hasOwnProperty.call(regras, nome)) throw invalido_('Campo não permitido: ' + nome.slice(0, 40) + '.');
    campos[nome] = regras[nome](dados[nome]);
  });
  if (!Object.keys(campos).length) throw invalido_('Nenhum campo para salvar.');
  return campos;
}
