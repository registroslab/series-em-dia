// Ajustes: conexão, catálogo, exportação, código de acesso, créditos, versão e saída.

import { baixarArquivo, criar } from '../dom.js';
import { contar, dataPorExtenso } from '../formatos.js';
import { botaoVoltar, confirmar } from '../pecas.js';
import { versaoCurta } from '../versao.js';

const AVISO_TMDB = 'This product uses the TMDB API but is not endorsed or certified by TMDB.';
// Com um destes, insistir nas outras séries não adianta.
const ERROS_GERAIS = ['SEM_CONEXAO', 'ACESSO_NEGADO', 'RESPOSTA_INVALIDA'];

const NOMES_DAS_ACOES = {
  marcar: 'Marcar', desmarcar: 'Desmarcar', mudarData: 'Mudar a data', novaRodada: 'Assistir de novo', desfazerRodada: 'Desfazer a última vez',
  salvarSerie: 'Mudar os dados da série', salvarEpisodio: 'Mudar os dados do episódio', removerSerie: 'Remover da lista',
};

/** Uma linha sobre a alteração que o servidor não aceitou. */
export function descreverRecusada({ acao, dados: pedido }, series) {
  const itens = pedido.itens ?? [];
  const serieId = pedido.serie_id ?? itens[0]?.serie_id;
  const nome = series.find((s) => s.serie_id === serieId)?.nome;
  const { temporada, episodio } = itens.length === 1 ? itens[0] : pedido;
  const data = pedido.data_assistido ?? itens[0]?.data_assistido;
  return [
    nome ? `${NOMES_DAS_ACOES[acao]}: ${nome}` : NOMES_DAS_ACOES[acao],
    episodio !== undefined && `T${temporada} E${episodio}`,
    itens.length > 1 && `${itens.length} episódios`,
    data && dataPorExtenso(data),
  ].filter(Boolean).join(', ');
}

/** Conteúdo do arquivo exportado. Não leva o endereço da API nem o código de acesso. */
export function montarExportacao(dados, { exportadoEm, pendentes }) {
  const { series, episodios, elenco, visualizacoes, horario } = dados;
  return {
    app: 'series-em-dia',
    formato: 1,
    exportado_em: exportadoEm,
    // Quando os dados saíram da planilha, e quantas alterações deste aparelho ainda não tinham chegado lá.
    dados_de: horario ?? '',
    alteracoes_nao_enviadas: pendentes,
    series,
    episodios,
    elenco,
    visualizacoes,
  };
}

/** Esta tela continua viva ao sair dela: a atualização do catálogo demora e segue por trás. */
export function telaAjustes(app) {
  let dados;
  const recusadas = criar('section', { class: 'bloco' });
  const conexao = criar('p');
  const situacaoCatalogo = criar('p', { role: 'status' });
  const botaoCatalogo = criar('button', { type: 'button', class: 'botao botao-vazado', onclick: atualizarCatalogo }, 'Atualizar catálogo agora');
  const botaoExportar = criar('button', { type: 'button', class: 'botao botao-vazado', onclick: exportar }, 'Exportar meus dados');
  const erroCodigo = criar('p', { class: 'erro', role: 'alert' });
  const campoCodigo = criar('input', { type: 'password', name: 'password', autocomplete: 'current-password' });
  const botaoCodigo = criar('button', { type: 'submit', class: 'botao botao-vazado' }, 'Trocar código');

  const elemento = criar('div', { class: 'ajustes' },
    criar('div', { class: 'barra-voltar' }, botaoVoltar(app.voltar)),
    criar('h1', { class: 'titulo' }, 'Ajustes'),
    recusadas,
    bloco('Conexão', null, conexao),
    bloco('Catálogo', 'Episódios, datas e onde assistir se renovam sozinhos a cada poucos dias. Suas marcações não mudam.',
      botaoCatalogo, situacaoCatalogo),
    bloco('Seus dados', 'Baixa um arquivo JSON com suas séries, notas, comentários e tudo o que você marcou. Séries que você removeu da lista continuam só na planilha.',
      botaoExportar),
    bloco('Código de acesso', 'Se você gerou um código novo no servidor, digite aqui.',
      criar('form', { novalidate: true, onsubmit: trocarCodigo },
        criar('label', { class: 'campo' }, 'Código de acesso novo', campoCodigo), erroCodigo, botaoCodigo)),
    bloco('Créditos', null,
      criar('div', { class: 'logo-tmdb' }, criar('img', { src: 'icones/tmdb.svg', alt: 'TMDB', width: 123, height: 16 })),
      criar('p', { lang: 'en' }, AVISO_TMDB),
      criar('p', {}, 'Informações e imagens das séries: ', linkExterno('https://www.themoviedb.org/', 'TMDB'), '.'),
      criar('p', {}, 'Dados de onde assistir: ', linkExterno('https://www.justwatch.com/', 'JustWatch'), '.')),
    bloco('Versão', versaoCurta),
    bloco('Sair deste aparelho', 'Apaga daqui o código de acesso e a cópia dos dados. O que já foi enviado continua na planilha.',
      criar('button', { type: 'button', class: 'botao botao-perigo', onclick: sair }, 'Sair deste aparelho')));

  function desenharRecusadas() {
    const lista = app.recusadas();
    recusadas.hidden = !lista.length;
    recusadas.replaceChildren(
      criar('h2', { class: 'secao' }, 'Alterações não aceitas'),
      criar('p', {}, 'O servidor recusou o que está abaixo, e por isso não aparece nas suas séries. Se o motivo for a data, confira o relógio do aparelho.'),
      criar('ul', { class: 'recusadas' }, lista.map((a) => criar('li', {}, descreverRecusada(a, dados.series), criar('small', {}, a.motivo)))),
      criar('button', { type: 'button', class: 'botao', onclick: () => app.tentarRecusadas() }, 'Tentar de novo'),
      criar('button', { type: 'button', class: 'botao botao-perigo', onclick: () => descartar(lista) }, 'Descartar'));
  }

  async function descartar(lista) {
    if (await confirmar(`Descartar ${contar(lista.length, 'alteração', 'alterações')}? Não dá para desfazer.`, 'Descartar')) {
      app.descartarRecusadas(lista.map((a) => a.chave));
    }
  }

  async function atualizarCatalogo() {
    if (botaoCatalogo.disabled) return;
    botaoCatalogo.disabled = true;
    // Uma série por pedido: todas de uma vez passariam do tempo de resposta.
    const series = dados.series.map(({ serie_id: id, nome }) => ({ id, nome }));
    const falhas = [];
    let feitas = 0;
    let interrompida = '';
    for (const [i, { id, nome }] of series.entries()) {
      situacaoCatalogo.textContent = `Atualizando ${i + 1} de ${series.length}: ${nome}`;
      try {
        await app.atualizarCatalogo(id);
        feitas += 1;
      } catch (erro) {
        if (ERROS_GERAIS.includes(erro.codigo)) {
          interrompida = erro.message;
          break;
        }
        falhas.push(nome);
      }
    }
    if (feitas) app.recarregar();
    situacaoCatalogo.textContent = [
      `${contar(feitas, 'série atualizada', 'séries atualizadas')}.`,
      falhas.length && `Não consegui: ${falhas.join(', ')}.`,
      interrompida && `Parei antes do fim. ${interrompida}`,
    ].filter(Boolean).join(' ');
    botaoCatalogo.disabled = false;
  }

  async function exportar() {
    if (botaoExportar.disabled) return;
    botaoExportar.disabled = true;
    botaoExportar.textContent = 'Preparando…';
    try {
      const { atuais, estado, pendentes } = await app.dadosAtuais();
      const conteudo = montarExportacao(atuais, { exportadoEm: new Date().toISOString(), pendentes });
      // O começo do nome está no .gitignore: o arquivo nunca entra no repositório.
      baixarArquivo(new Blob([JSON.stringify(conteudo, null, 1)], { type: 'application/json' }), `exportacao-series-em-dia-${app.hoje()}.json`);
      app.avisar(estado === 'salvo'
        ? 'Arquivo salvo nos downloads deste aparelho.'
        : 'Não falei com o servidor. O arquivo tem a cópia guardada neste aparelho.');
    } catch (erro) {
      console.error(erro);
      app.avisar('Não consegui gerar o arquivo. Tente de novo.');
    } finally {
      botaoExportar.disabled = false;
      botaoExportar.textContent = 'Exportar meus dados';
    }
  }

  async function trocarCodigo(evento) {
    evento.preventDefault();
    const codigo = campoCodigo.value.trim();
    if (botaoCodigo.disabled) return;
    erroCodigo.textContent = codigo ? '' : 'Digite o código novo.';
    if (!codigo) return;
    botaoCodigo.disabled = true;
    try {
      await app.trocarCodigo(codigo);
      campoCodigo.value = '';
      app.avisar('Código trocado.');
    } catch (erro) {
      erroCodigo.textContent = erro.codigo === 'ACESSO_NEGADO'
        ? 'Código inválido. O anterior continua valendo neste aparelho.' : erro.message;
    } finally {
      botaoCodigo.disabled = false;
    }
  }

  async function sair() {
    const pendentes = app.pendentes();
    const aviso = pendentes
      ? `${contar(pendentes, 'alteração ainda não foi enviada e será perdida', 'alterações ainda não foram enviadas e serão perdidas')}. Sair mesmo assim?`
      : 'Sair deste aparelho? Para voltar, você vai precisar do endereço da API e do código de acesso.';
    if (await confirmar(aviso, 'Sair')) await app.sair();
  }

  return { elemento, atualizar(novos) { dados = novos; conexao.textContent = `${app.gravacao()}.`; desenharRecusadas(); } };
}

const bloco = (titulo, texto, ...conteudo) => criar('section', { class: 'bloco' },
  criar('h2', { class: 'secao' }, titulo), texto && criar('p', {}, texto), ...conteudo);

const linkExterno = (href, texto) => criar('a', { href, target: '_blank', rel: 'noopener noreferrer' }, texto);
