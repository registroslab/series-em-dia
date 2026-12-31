// Primeira abertura: endereço da API e código de acesso.

import { chamarApi, enderecoValido } from '../api.js';
import { criar } from '../dom.js';

const MENSAGENS = {
  ACESSO_NEGADO: 'Código de acesso inválido. Confira e tente de novo.',
  SEM_CONEXAO: 'Não consegui falar com o servidor. Confira a internet e o endereço da API.',
  RESPOSTA_INVALIDA: 'Esse endereço não respondeu como a API do Séries em Dia. Confira se copiou o endereço inteiro.',
};

/** `aoEntrar(credenciais, dados)` só é chamado depois que o servidor aceita o código. */
export function telaEntrada({ url = '', aviso = '', aoEntrar }) {
  const campoUrl = criar('input', {
    type: 'url', name: 'username', value: url, required: true, autocomplete: 'username', autocapitalize: 'none',
    spellcheck: 'false', placeholder: 'https://script.google.com/…/exec',
  });
  const campoCodigo = criar('input', { type: 'password', name: 'password', required: true, autocomplete: 'current-password' });
  const erro = criar('p', { class: 'erro', role: 'alert' }, aviso);
  const botao = criar('button', { class: 'botao', type: 'submit' }, 'Entrar');
  const mostrar = criar('button', {
    class: 'botao-texto',
    type: 'button',
    onclick: () => {
      const escondido = campoCodigo.type === 'password';
      campoCodigo.type = escondido ? 'text' : 'password';
      mostrar.textContent = escondido ? 'Esconder código' : 'Mostrar código';
    },
  }, 'Mostrar código');

  async function entrar(evento) {
    evento.preventDefault();
    if (botao.disabled) return;
    const credenciais = { url: campoUrl.value.trim(), acesso: campoCodigo.value.trim() };
    erro.textContent = '';
    if (!enderecoValido(credenciais.url)) {
      erro.textContent = 'O endereço da API começa com https://script.google.com e termina com /exec.';
      campoUrl.focus();
      return;
    }
    if (!credenciais.acesso) {
      erro.textContent = 'Digite o código de acesso.';
      campoCodigo.focus();
      return;
    }
    botao.disabled = true;
    botao.textContent = 'Entrando…';
    try {
      const dados = await chamarApi(credenciais, 'carregar');
      await aoEntrar(credenciais, dados);
    } catch (falha) {
      if (!falha.codigo) console.error(falha);
      erro.textContent = MENSAGENS[falha.codigo] ?? (falha.codigo ? falha.message : 'Não consegui guardar os dados neste aparelho.');
    } finally {
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  }

  return criar('form', { class: 'entrada', novalidate: true, onsubmit: entrar },
    criar('div', { class: 'entrada-topo' },
      criar('img', { src: 'icones/icone.svg', alt: '', width: 44, height: 44 }),
      criar('h1', { class: 'titulo' }, 'Séries em Dia')),
    criar('p', {}, 'Informe os dois dados uma vez. Eles ficam guardados só neste aparelho.'),
    criar('label', { class: 'campo' }, 'Endereço da API', campoUrl),
    criar('label', { class: 'campo' }, 'Código de acesso', campoCodigo),
    mostrar, erro, botao);
}
