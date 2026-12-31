// Resumo: tempo acumulado, comparação entre anos, medidas por período e listas.
// As contas vêm prontas de calculos.js; aqui só se escolhe o texto e o tamanho das barras.

import { calcularResumo, detalharPeriodo, emDiasEHoras, listarSemDuracao, montarMapa, ordenarMapa } from '../calculos.js';
import { criar, criarSvg, manterFoco, pintar } from '../dom.js';
import { MESES, contar, decimal, horas, nomePais } from '../formatos.js';
import { listaMelhores } from '../pecas.js';

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const DIAS_POR_EXTENSO = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const MAXIMO_ATORES = 5;
const MAXIMO_MELHORES = 5;

export function telaResumo() {
  const elemento = criar('div');
  let dados;
  // Vazios até o usuário escolher: valem o mês e o ano atuais.
  let mesEscolhido = null;
  let periodoEscolhido = null;

  function atualizar(novos) {
    dados = novos;
    desenhar();
  }

  function desenhar() {
    const resumo = calcularResumo(dados);
    const mapa = montarMapa(dados);
    const anoAtual = Number(dados.hoje.slice(0, 4));
    const temVistas = resumo.total.visualizacoes > 0;
    manterFoco(elemento, () => elemento.replaceChildren(
      criar('div', { class: 'resumo-topo' }, topo(resumo.total), temVistas && comparacao(resumo, anoAtual), retrospectivas(resumo, anoAtual)),
      ...(temVistas ? periodo(resumo, mapa, anoAtual) : []),
      criar('div', { class: 'grade-paineis' },
        temVistas && melhores(resumo.top10),
        temVistas && revistas(mapa),
        zerarLista(resumo.zerar_lista),
        paradas(resumo.paradas, mapa)),
      criar('a', { class: 'botao botao-vazado ver-ajustes', href: '#/ajustes' }, 'Ajustes e créditos'),
    ));
  }

  function topo(total) {
    const numero = Math.round(total.minutos / 60).toLocaleString('pt-BR');
    const tempo = emDiasEHoras(total.minutos);
    const semParar = tempo.dias ? `, o mesmo que ${contar(tempo.dias, 'dia', 'dias')} e ${tempo.horas} h sem parar` : '';
    const texto = total.visualizacoes
      ? [
        `acumuladas${semParar}.`,
        total.episodios_diferentes === 1 ? 'É 1 episódio' : `São ${total.episodios_diferentes.toLocaleString('pt-BR')} episódios diferentes`,
        `e ${contar(total.series_completas, 'série completa', 'séries completas')}.`,
        total.minutos_revendo ? `${horas(total.minutos_revendo)} foram revendo séries.` : '',
      ].filter(Boolean).join(' ')
      : 'Marque o primeiro episódio e suas horas aparecem aqui.';
    return [
      criar('h1', { class: 'titulo' }, 'Tempo de tela'),
      criar('p', { class: `tempo-total${numero.length > 3 ? ' longo' : ''}` }, `${numero} h`),
      criar('p', { class: 'tempo-texto' }, texto),
      semDuracao(),
    ];
  }

  function semDuracao() {
    const lista = listarSemDuracao(dados);
    if (!lista.length) return null;
    const nomes = new Map(dados.series.map((s) => [s.serie_id, s.nome]));
    return criar('details', { class: 'sem-duracao' },
      criar('summary', {}, `${contar(lista.length, 'episódio sem duração conta', 'episódios sem duração contam')} 0 h`),
      lista.map((e) => criar('a', { href: `#/episodio/${e.serie_id}/${e.temporada}/${e.episodio}` },
        `${nomes.get(e.serie_id)}, T${e.temporada} E${e.episodio}`)));
  }

  function comparacao(resumo, anoAtual) {
    const anoAnterior = anoAtual - 1;
    const atual = resumo.comparacao[`minutos_${anoAtual}`];
    const anterior = resumo.comparacao[`minutos_${anoAnterior}_mesmo_periodo`];
    const maior = Math.max(atual, anterior);
    const { minutos_sem_data: semData } = resumo.total;
    return criar('section', { class: 'painel' },
      criar('h2', {}, `${anoAtual} e ${anoAnterior}`),
      criar('p', { class: 'explicacao' }, textoComparacao(resumo.comparacao.variacao_pct, anoAnterior),
        semData ? ` Outras ${horas(semData)} não têm data e contam só no acumulado.` : ''),
      [[anoAtual, atual, ''], [anoAnterior, anterior, ' anterior']].map(([ano, minutos, classe]) => criar('div', { class: 'ano' },
        criar('span', {}, String(ano)), criar('div', {}, barra(minutos, maior, classe)), criar('span', {}, horas(minutos)))),
      meses(resumo.por_mes, anoAtual, anoAnterior));
  }

  function meses(porMes, anoAtual, anoAnterior) {
    const escolhido = mesEscolhido ?? Number(dados.hoje.slice(5, 7)) - 1;
    const maior = Math.max(...porMes[anoAtual], ...porMes[anoAnterior]);
    const texto = (i) => `${MESES[i]}: ${horas(porMes[anoAtual][i])} em ${anoAtual} e ${horas(porMes[anoAnterior][i])} em ${anoAnterior}`;
    return [
      criar('div', { class: 'meses', role: 'group', 'aria-label': 'Horas por mês' }, MESES.map((mes, i) => criar('button', {
        type: 'button',
        'data-foco': `mes-${i}`,
        'aria-pressed': String(i === escolhido),
        'aria-label': texto(i),
        onclick: () => { mesEscolhido = i; desenhar(); },
      }, criar('span', {},
        medir(criar('i', { class: 'anterior' }), porMes[anoAnterior][i], maior),
        medir(criar('i'), porMes[anoAtual][i], maior)), mes))),
      criar('p', { class: 'mes-valores', role: 'status' }, texto(escolhido)),
    ];
  }

  /** O ano mais recente com dados ganha o destaque: em janeiro, ainda pode ser o anterior. */
  function retrospectivas(resumo, anoAtual) {
    const anos = [anoAtual, anoAtual - 1].filter((ano) => resumo.periodo[ano]);
    return anos.length > 0 && criar('div', { class: 'retrospectivas' }, anos.map((ano, i) => criar('a', { href: `#/retrospectiva/${ano}` },
      i ? `Rever a de ${ano}` : `Ver a retrospectiva de ${ano}`,
      criarSvg('M3 11h15M12 5l6 6-6 6', { width: 16, height: 16, 'stroke-width': 2.4 }))));
  }

  function periodo(resumo, mapa, anoAtual) {
    // Ano sem dados não vira opção.
    const opcoes = [String(anoAtual), String(anoAtual - 1), 'tudo'].filter((id) => resumo.periodo[id]);
    const escolhido = opcoes.includes(periodoEscolhido) ? periodoEscolhido : opcoes[0];
    const valores = resumo.periodo[escolhido];
    const extra = detalharPeriodo(dados, escolhido);
    const cores = new Map(dados.series.map((s) => [s.serie_id, s.cor]));
    const corPorNome = new Map(mapa.map((s) => [s.nome, cores.get(s.serie_id)]));
    const { genero_principal: genero, dia_mais_forte: dia } = extra;
    return [
      opcoes.length > 1 && criar('div', { class: 'opcoes periodos', role: 'group', 'aria-label': 'Período' }, opcoes.map((id) => criar('button', {
        type: 'button',
        'data-foco': `periodo-${id}`,
        'aria-pressed': String(id === escolhido),
        onclick: () => { periodoEscolhido = id; desenhar(); },
      }, id === 'tudo' ? 'Tudo' : id))),
      criar('div', { class: 'grade-paineis' },
        painel('Gêneros', genero && `${genero.nome} ocupa ${genero.percentual}% do tempo. Série com mais de um gênero divide as horas entre eles.`,
          medidas(valores.por_genero)),
        painel('Onde você assiste', 'Horas em cada streaming, para ver qual assinatura vale a pena.', medidas(valores.por_streaming)),
        painel('Dias da semana', dia === null ? 'Sem datas neste período.'
          : `Seu dia mais forte é ${DIAS_POR_EXTENSO[dia]}. O recorde foi de ${contar(valores.maratona.episodios, 'episódio', 'episódios')} num dia. Valores em horas.`,
        dia !== null && semana(valores.por_dia_semana_seg_a_dom)),
        painel('Horas por série', '', medidas(valores.por_serie, { cor: (nome) => corPorNome.get(nome) })),
        painel('Atores que mais aparecem', 'Horas das séries em que cada um atua, no período escolhido.', medidas(valores.por_ator, {
          maximo: MAXIMO_ATORES,
          antes: (nome) => `${contar(extra.series_por_ator[nome], 'série', 'séries')}, `,
          vazio: 'Nenhum elenco informado.',
        })),
        painel('Países de origem', '', medidas(valores.por_pais, { nome: nomePais, vazio: 'Nenhum país informado.' }))),
    ].filter(Boolean);
  }

  return { elemento, atualizar };
}

// ---------- Partes ----------

function textoComparacao(variacao, anoAnterior) {
  if (variacao === null) return `Não há nada registrado de janeiro até este dia em ${anoAnterior} para comparar.`;
  const quanto = variacao === 0 ? 'o mesmo que' : `${Math.abs(variacao).toLocaleString('pt-BR')}% a ${variacao > 0 ? 'mais' : 'menos'} que`;
  return `De janeiro até hoje, você assistiu ${quanto} no mesmo período de ${anoAnterior}.`;
}

const painel = (titulo, explicacao, ...conteudo) => criar('section', { class: 'painel' },
  criar('h2', {}, titulo), explicacao && criar('p', { class: 'explicacao' }, explicacao), ...conteudo);

/** Tamanho relativo ao maior valor do gráfico, de 0 a 1. */
function medir(elemento, valor, maior) {
  elemento.style.setProperty('--valor', maior ? valor / maior : 0);
  return elemento;
}

const barra = (valor, maior, classe = '') => medir(criar('span', { class: `barra${classe}${valor ? '' : ' zero'}` }), valor, maior);

function medidas(mapa, { nome = (chave) => chave, cor, antes = () => '', maximo = Infinity, vazio } = {}) {
  const itens = ordenarMapa(mapa).slice(0, maximo);
  if (!itens.length) return criar('p', { class: 'vazio' }, vazio);
  return itens.map(([chave, minutos]) => {
    const desenho = barra(minutos, itens[0][1]);
    return criar('div', { class: 'medida' },
      criar('div', {}, criar('span', {}, nome(chave)), criar('span', {}, antes(chave) + horas(minutos))),
      cor ? pintar(desenho, cor(chave)) : desenho);
  });
}

function semana(porDia) {
  const maior = Math.max(...porDia);
  return criar('div', { class: 'semana' }, porDia.map((minutos, i) => criar('div', {},
    criar('div', {}, decimal(minutos / 60), medir(criar('i'), minutos, maior)), DIAS[i])));
}

const melhores = (top) => painel('Melhores episódios', 'As maiores notas do TMDB entre os que você já viu.',
  listaMelhores(top.slice(0, MAXIMO_MELHORES)),
  criar('a', { class: 'botao botao-vazado ver-notas', href: '#/notas' }, 'Ver o quadro de notas'));

const linhaSerie = (serieId, nome, texto) => criar('a', { class: 'linha-serie', href: `#/serie/${serieId}` },
  criar('strong', {}, nome), criar('span', {}, texto));

function revistas(mapa) {
  const lista = mapa.filter((s) => s.rodada > 1);
  return painel('Vistas mais de uma vez', '', lista.length
    ? lista.map((s) => linhaSerie(s.serie_id, s.nome, s.faltam ? `${s.rodada}ª vez, em andamento` : `${s.rodada} vezes`))
    : criar('p', { class: 'vazio' }, 'Nenhuma ainda.'));
}

function zerarLista({ minutos, ritmo_min_por_semana: ritmo, semanas }) {
  let texto = 'Sem episódios nos últimos 90 dias para calcular o ritmo.';
  if (!minutos) texto = 'Você está em dia com tudo.';
  else if (semanas) texto = `No ritmo dos últimos 90 dias (${horas(ritmo)} por semana), você termina tudo em cerca de ${contar(semanas, 'semana', 'semanas')}.`;
  return painel('Para zerar a lista', '',
    criar('p', { class: 'falta-total' }, `${Math.round(minutos / 60).toLocaleString('pt-BR')} h`), criar('p', {}, texto));
}

function paradas(lista, mapa) {
  const porNome = new Map(mapa.map((s) => [s.nome, s]));
  return painel('Paradas há mais de 30 dias', '', lista.length
    ? lista.map(({ serie, dias }) => {
      const { serie_id: serieId, proximo } = porNome.get(serie);
      return linhaSerie(serieId, serie, `T${proximo.temporada} E${proximo.episodio}, há ${dias} dias`);
    })
    : criar('p', { class: 'vazio' }, 'Nenhuma série parada.'));
}
