// Início do app: entrada, abas, indicador de gravação e aviso com "Desfazer".

import { chamarApi } from './api.js';
import * as armazem from './armazem.js';
import { dataDeHoje, paraCalculos } from './dados.js';
import { TEMPO_ENTRE_TOQUES_MS, criar } from './dom.js';
import { criarSincronia } from './sincronia.js';
import { telaAjustes } from './telas/ajustes.js';
import { telaBuscar } from './telas/buscar.js';
import { telaEntrada } from './telas/entrada.js';
import { telaEpisodio } from './telas/episodio.js';
import { telaMapa } from './telas/mapa.js';
import { telaNotas } from './telas/notas.js';
import { telaProximos } from './telas/proximos.js';
import { telaResumo } from './telas/resumo.js';
import { telaRetrospectiva } from './telas/retrospectiva.js';
import { telaSerie } from './telas/serie.js';
import { cuidarDaVersao } from './versao.js';

const TEMPO_DESFAZER_MS = 7000;

const tela = document.getElementById('tela');
const topo = document.getElementById('topo');
const abas = document.getElementById('abas');
const linkAjustes = document.getElementById('ajustes');
const gravacao = document.getElementById('gravacao');
const caixaAviso = document.getElementById('aviso');

let credenciais = armazem.lerCredenciais();
let naEntrada = false;
let rotaAberta = null;
let telaAberta = null;
let ultimoToque = 0;
let temporizadorAviso;
let abaAtual = 'mapa';
let navegou = false;
let tocando = false;
let desenhoAdiado = false;
let ajustes = null;
const telasDasAbas = new Map();
const rolagens = new Map();

const sincronia = criarSincronia({
  chamar: (acao, dados) => chamarApi(credenciais, acao, dados),
  armazem,
  aoMudar: desenhar,
  aoRecusar: (erro) => avisar(`Uma alteração não foi aceita e ficou guardada em Ajustes. ${erro.message}`, () => { location.hash = '#/ajustes'; }, 'Ver'),
  comTrava: (funcao) => (navigator.locks ? navigator.locks.request('series-em-dia:envio', funcao) : funcao()),
});

const app = {
  registrar: guardar,
  marcar: marcarItens,
  desmarcar,
  avisar,
  voltar: () => (navegou ? history.back() : location.replace('#/mapa')),
  voltarAoResumo: () => (navegou ? history.back() : location.replace('#/resumo')),
  parecidas: async (serieId) => (await chamarApi(credenciais, 'parecidas', { serie_id: serieId })).resultados,
  procurar: (nome) => {
    abrirAba('buscar').procurar(nome);
    location.hash = '#/buscar';
  },
  hoje: () => dataDeHoje(),
  pendentes: () => sincronia.situacao().pendentes + sincronia.situacao().recusadas,
  gravacao: () => textoGravacao(sincronia.situacao()),
  recusadas: armazem.lerRecusadas,
  tentarRecusadas: () => sincronia.tentarRecusadas(),
  descartarRecusadas: (chaves) => sincronia.descartarRecusadas(chaves),
  recarregar: () => sincronia.sincronizar({ recarregar: true }),
  atualizarCatalogo: (serieId) => chamarApi(credenciais, 'atualizarCatalogo', { serie_id: serieId }),
  /** Tenta trazer tudo do servidor antes. Se não der, vale a cópia do aparelho com o que está na fila. */
  dadosAtuais: async () => {
    await sincronia.sincronizar({ recarregar: true });
    return { atuais: sincronia.dados(), ...sincronia.situacao() };
  },
  trocarCodigo: async (acesso) => {
    const novas = { ...credenciais, acesso };
    await chamarApi(novas, 'carregar');
    armazem.salvarCredenciais(novas);
    credenciais = novas;
    sincronia.sincronizar({ recarregar: true });
  },
  sair: async () => {
    try {
      await armazem.apagarTudo();
    } catch (erro) {
      console.error(erro);
      avisar('Não consegui apagar os dados deste aparelho. Tente de novo.');
      return;
    }
    location.replace('#/mapa');
    location.reload();
  },
};

// Estas continuam vivas ao trocar de tela, para guardar filtro, busca e posição.
const ABAS = {
  mapa: () => telaMapa({ aoMarcar: marcarProximo }),
  proximos: () => telaProximos({ aoMarcar: marcarProximo }),
  buscar: () => telaBuscar({
    buscar: async (texto) => (await chamarApi(credenciais, 'buscar', { texto })).resultados,
    adicionar: sincronia.adicionarSerie,
    avisar,
  }),
  resumo: () => telaResumo(),
};

function abrirAba(nome) {
  if (!telasDasAbas.has(nome)) telasDasAbas.set(nome, ABAS[nome]());
  return telasDasAbas.get(nome);
}

function abrirRota(rota, dados) {
  if (Object.hasOwn(ABAS, rota)) return abrirAba(rota);
  if (rota === 'notas') return telaNotas(app);
  if (rota === 'ajustes') return (ajustes ??= telaAjustes(app));
  const [pagina, ...numeros] = rota.split('/');
  const [serieId, temporada, episodio] = numeros.map(Number);
  if (pagina === 'retrospectiva') {
    const retrospectiva = telaRetrospectiva(Number(numeros[0]), app);
    return retrospectiva.existe(dados) ? retrospectiva : telaMensagem('Não há nada com data nesse ano para a retrospectiva.');
  }
  let aberta = null;
  if (pagina === 'serie') aberta = telaSerie(serieId, app);
  if (pagina === 'episodio') aberta = telaEpisodio({ serie_id: serieId, temporada, episodio }, app);
  return aberta?.existe(dados) ? aberta : telaMensagem('Essa série ou esse episódio não está na sua lista.');
}

function desenhar() {
  const rota = location.hash.replace(/^#\//, '') || 'mapa';
  // Redesenhar entre o toque e a soltura do dedo trocaria o botão e o toque se perderia.
  if (tocando && rota === rotaAberta) {
    desenhoAdiado = true;
    return undefined;
  }
  desenhoAdiado = false;
  const situacao = sincronia.situacao();
  if (!credenciais || situacao.estado === 'acesso_negado') return abrirEntrada();
  if (naEntrada) return undefined;
  mostrarGravacao(situacao);
  topo.hidden = false;
  abas.hidden = false;

  if (Object.hasOwn(ABAS, rota)) abaAtual = rota;
  if (rota === 'notas' || rota.startsWith('retrospectiva/')) abaAtual = 'resumo';
  const emAjustes = rota === 'ajustes';
  if (emAjustes) linkAjustes.setAttribute('aria-current', 'page');
  else linkAjustes.removeAttribute('aria-current');
  for (const aba of abas.children) {
    if (!emAjustes && aba.hash === `#/${abaAtual}`) aba.setAttribute('aria-current', rota === abaAtual ? 'page' : 'true');
    else aba.removeAttribute('aria-current');
  }

  const dados = sincronia.dados();
  if (!dados) {
    rotaAberta = null;
    return tela.replaceChildren(...telaSemDados(situacao));
  }
  const prontos = paraCalculos(dados, dataDeHoje());
  // A série pode ter saído da lista com a página dela aberta.
  if (rotaAberta === rota && !(telaAberta.existe?.(prontos) ?? true)) rotaAberta = null;
  if (rotaAberta === rota) return telaAberta.atualizar(prontos);

  // Só as abas e a volta de um episódio para a série retomam a posição.
  const retomar = Object.hasOwn(ABAS, rota) || rotaAberta?.startsWith(rota.replace('serie', 'episodio') + '/');
  rotaAberta = rota;
  telaAberta = abrirRota(rota, prontos);
  tela.replaceChildren(telaAberta.elemento);
  telaAberta.abrir?.();
  telaAberta.atualizar(prontos);
  return scrollTo(0, (retomar && rolagens.get(rota)) || 0);
}

function telaSemDados({ estado }) {
  if (!['sem_conexao', 'erro'].includes(estado)) return [criar('p', { class: 'mensagem' }, 'Carregando suas séries…')];
  return [
    criar('p', { class: 'mensagem' }, 'Não consegui carregar suas séries. Confira a internet e tente de novo.'),
    criar('button', { type: 'button', class: 'botao', onclick: () => sincronia.sincronizar({ recarregar: true }) }, 'Tentar de novo'),
  ];
}

const telaMensagem = (texto) => ({ elemento: criar('p', { class: 'mensagem' }, texto), atualizar() {} });

function abrirEntrada() {
  if (naEntrada) return;
  naEntrada = true;
  rotaAberta = null;
  topo.hidden = true;
  abas.hidden = true;
  caixaAviso.replaceChildren();
  tela.replaceChildren(telaEntrada({
    url: credenciais?.url,
    aviso: credenciais ? 'O código de acesso mudou. Digite o novo. Suas marcações pendentes continuam guardadas.' : '',
    aoEntrar: async (novas, dados) => {
      armazem.salvarCredenciais(novas);
      credenciais = novas;
      await sincronia.usarCopia(dados);
      naEntrada = false;
      // Envia o que ficou pendente; o próprio envio redesenha a tela.
      await sincronia.sincronizar();
    },
  }));
}

function textoGravacao({ estado, pendentes, recusadas }) {
  const quantas = pendentes === 1 ? '1 pendente' : `${pendentes} pendentes`;
  const textos = {
    salvo: 'Salvo',
    salvando: 'Salvando…',
    atualizando: 'Atualizando…',
    sem_conexao: pendentes ? `Sem conexão (${quantas})` : 'Sem conexão',
    erro: pendentes ? `Servidor com problema (${quantas})` : 'Não foi possível atualizar',
  };
  return textos[estado] + (recusadas ? ` · ${recusadas} em Ajustes` : '');
}

function mostrarGravacao(situacao) {
  const texto = textoGravacao(situacao);
  if (gravacao.textContent !== texto) gravacao.textContent = texto;
}

function avisar(texto, aoTocar, botao = 'Desfazer') {
  clearTimeout(temporizadorAviso);
  const fechar = () => caixaAviso.replaceChildren();
  caixaAviso.replaceChildren(criar('div', { class: 'aviso-caixa' },
    criar('span', {}, texto),
    aoTocar && criar('button', {
      type: 'button',
      class: 'botao-texto',
      onclick: () => {
        clearTimeout(temporizadorAviso);
        fechar();
        aoTocar();
      },
    }, botao)));
  temporizadorAviso = setTimeout(fechar, TEMPO_DESFAZER_MS);
}

/** Grava na fila do aparelho. Devolve a ação, ou null se não houver espaço. */
function guardar(acao, dados) {
  try {
    return sincronia.registrar(acao, dados);
  } catch (erro) {
    console.error(erro);
    avisar('Não consegui guardar a alteração neste aparelho. Libere espaço e tente de novo.');
    return null;
  }
}

function marcarItens(itens, texto) {
  const marcacao = guardar('marcar', { itens });
  if (marcacao) avisar(texto, () => sincronia.desfazerMarcacao(marcacao));
}

/** Desfazer marca de novo com as mesmas datas. O id é outro: um id desmarcado não volta a valer. */
function desmarcar(serieId, vistas, texto) {
  if (!guardar('desmarcar', { ids: vistas.map((v) => v.id) })) return;
  avisar(texto, () => guardar('marcar', {
    itens: vistas.map(({ temporada, episodio, rodada, data }) => ({
      id: crypto.randomUUID(), serie_id: serieId, temporada, episodio, rodada, data_assistido: data,
    })),
  }));
}

function marcarProximo(episodio, serie) {
  // Aqui o botão muda de episódio a cada toque: o toque duplo marcaria dois.
  if (Date.now() - ultimoToque < TEMPO_ENTRE_TOQUES_MS) return;
  ultimoToque = Date.now();
  marcarItens([{ id: crypto.randomUUID(), ...episodio, data_assistido: dataDeHoje() }],
    `${serie.nome}: T${episodio.temporada} E${episodio.episodio} marcado.`);
}

function soltar() {
  tocando = false;
  if (desenhoAdiado) desenhar();
}

const atualizarSePuder = () => {
  if (credenciais && !naEntrada && !document.hidden) sincronia.sincronizar({ recarregar: true });
};

history.scrollRestoration = 'manual';
addEventListener('hashchange', () => {
  navegou = true;
  desenhar();
});
addEventListener('scroll', () => {
  if (rotaAberta) rolagens.set(rotaAberta, scrollY);
}, { passive: true });
addEventListener('pointerdown', () => { tocando = true; }, true);
addEventListener('click', () => { tocando = false; }, true);
// O clique vem logo depois de soltar: a espera deixa ele chegar ao botão certo.
for (const evento of ['pointerup', 'pointercancel']) addEventListener(evento, () => setTimeout(soltar, 60), true);
addEventListener('online', atualizarSePuder);
// Ao voltar para o app: pode ter mudado o dia ou algo em outro aparelho.
document.addEventListener('visibilitychange', () => {
  // Sair do app no meio de um texto: tirar o foco grava o que foi digitado.
  if (document.hidden) document.activeElement?.blur();
  atualizarSePuder();
});
armazem.aoMudarEmOutraJanela(() => {
  // Saiu do aparelho na outra janela: esta não pode gravar a cópia de volta.
  if (credenciais && !armazem.lerCredenciais()) location.reload();
  else sincronia.lerCopiaLocal();
});
cuidarDaVersao((trocar) => {
  const faixa = document.getElementById('versao-nova');
  if (!faixa.hidden) return;
  const texto = faixa.querySelector('span');
  const botao = faixa.querySelector('button');
  faixa.hidden = false;
  botao.onclick = () => {
    botao.disabled = true;
    botao.textContent = 'Atualizando…';
    setTimeout(() => {
      texto.textContent = 'Não deu para atualizar agora. Feche o app e abra de novo.';
      botao.remove();
    }, 10000);
    trocar();
  };
});

desenhar();
if (credenciais) {
  await sincronia.lerCopiaLocal();
  atualizarSePuder();
}
