// Buscar: procura no TMDB, pela API, e adiciona à lista.

import { criar, imagemTmdb, manterFoco } from '../dom.js';
import { juntar, nomePais } from '../formatos.js';

const ESPERA_MS = 400;
const MIN_LETRAS = 2;
const mensagemDe = (erro) => (erro.codigo === 'SEM_CONEXAO' ? 'Sem conexão. Confira a internet e tente de novo.' : erro.message);

/** `buscar(texto)` devolve os resultados. `adicionar(serieId)` rejeita se não conseguir. */
export function telaBuscar({ buscar, adicionar, avisar }) {
  let naLista = new Set();
  let resultados = [];
  let pedido = 0;
  let temporizador;
  const adicionando = new Set();
  const entrada = criar('input', {
    id: 'busca', type: 'search', placeholder: 'Nome da série', autocomplete: 'off', enterkeyhint: 'search',
    oninput: () => {
      clearTimeout(temporizador);
      temporizador = setTimeout(procurar, ESPERA_MS);
    },
    onkeydown: (evento) => {
      if (evento.key !== 'Enter') return;
      clearTimeout(temporizador);
      procurar();
      entrada.blur();
    },
  });
  const mensagem = criar('p', { class: 'mensagem', role: 'status' });
  const lista = criar('div', { class: 'resultados' });
  const elemento = criar('div', { class: 'busca' },
    criar('h1', { class: 'titulo' }, criar('label', { for: 'busca' }, 'Buscar série')), entrada, mensagem, lista);

  async function procurar() {
    const texto = entrada.value.trim();
    // Resposta atrasada de um texto anterior é descartada.
    pedido += 1;
    const este = pedido;
    if (texto.length < MIN_LETRAS) {
      mensagem.textContent = '';
      resultados = [];
      desenhar();
      return;
    }
    mensagem.textContent = 'Buscando…';
    try {
      const achados = await buscar(texto);
      if (este !== pedido) return;
      resultados = achados;
      mensagem.textContent = achados.length ? '' : 'Nenhuma série com esse nome.';
    } catch (erro) {
      if (este !== pedido) return;
      resultados = [];
      mensagem.textContent = mensagemDe(erro);
    }
    desenhar();
  }

  async function aoAdicionar(serie) {
    adicionando.add(serie.serie_id);
    desenhar();
    try {
      await adicionar(serie.serie_id);
      avisar(`${serie.nome} está na sua lista.`);
    } catch (erro) {
      avisar(`Não consegui adicionar. ${mensagemDe(erro)}`);
    } finally {
      adicionando.delete(serie.serie_id);
      desenhar();
    }
  }

  const desenhar = () => manterFoco(lista, () => lista.replaceChildren(...resultados.map(linha)));

  function linha(serie) {
    const id = serie.serie_id;
    const original = serie.nome_original !== serie.nome && serie.nome_original;
    return criar('div', { class: 'resultado' },
      criar('div', { class: 'miniatura' }, serie.poster && imagemTmdb(serie.poster, 'w185', 48, 72)),
      criar('div', { class: 'resultado-nome' },
        criar('strong', {}, serie.nome),
        criar('span', {}, juntar(serie.ano_estreia, serie.paises.map(nomePais).join(', '), original))),
      naLista.has(id)
        ? criar('a', { class: 'botao botao-vazado', href: `#/serie/${id}`, 'data-foco': `r-${id}`, 'aria-label': `Abrir ${serie.nome}` }, 'Abrir')
        : criar('button', {
          type: 'button', class: 'botao', 'data-foco': `r-${id}`, 'aria-label': `Adicionar ${serie.nome}`,
          'aria-disabled': String(adicionando.has(id)), onclick: () => { if (!adicionando.has(id)) aoAdicionar(serie); },
        }, adicionando.has(id) ? 'Adicionando…' : 'Adicionar'));
  }

  function atualizar(dados) {
    naLista = new Set(dados.series.map((s) => s.serie_id));
    desenhar();
  }

  return {
    elemento,
    atualizar,
    abrir() { if (!entrada.value) entrada.focus(); },
    procurar(texto) {
      entrada.value = texto;
      procurar();
    },
  };
}
