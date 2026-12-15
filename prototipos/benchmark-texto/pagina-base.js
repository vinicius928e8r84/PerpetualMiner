'use strict';

(() => {
  const D = window.DADOS;
  const NOME_DO_IDIOMA = { en: 'inglês', ru: 'russo' };
  const LINHA_DA_FOTO = /^\s*(?:Image:|Google Image Search Queries|\d+\.\s)/i;
  const configuracaoDe = Object.fromEntries(D.configuracoes.map(linha => [linha.chave, linha]));
  const fraseDe = Object.fromEntries(D.frases.map(frase => [frase.id, frase]));

  function pendurar(no, filhos) {
    for (const filho of [].concat(filhos ?? [])) no.append(filho);
    return no;
  }

  function el(etiqueta, atributos, filhos) {
    const no = document.createElement(etiqueta);
    for (const [nome, valor] of Object.entries(atributos ?? {})) {
      if (nome in no) no[nome] = valor;
      else no.setAttribute(nome, valor);
    }
    return pendurar(no, filhos);
  }

  function trocar(no, filhos) {
    no.replaceChildren();
    return pendurar(no, filhos);
  }

  function soOQueSeEstuda(texto) {
    const linhas = texto.split('\n').filter(linha => !LINHA_DA_FOTO.test(linha));
    return linhas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function comODestaque(texto) {
    const pedacos = texto.split(/\*([^*\n]+)\*/);
    return pedacos.map((pedaco, indice) => (indice % 2 ? el('b', {}, pedaco) : pedaco));
  }

  function textoDoCartao(texto) {
    return el('div', { className: 'texto' }, comODestaque(texto || '(resposta vazia)'));
  }

  function nomeDaConfiguracao(chave) {
    const linha = configuracaoDe[chave];
    return `${linha.nome} · instrução ${linha.instrucao}`;
  }

  function dolar(valor, casas) {
    return valor == null ? '—' : valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  }

  function porcento(valor) {
    return valor == null ? '—' : `${Math.round(valor * 100)}%`;
  }

  function cabecalhoDaFrase(frase) {
    const termo = frase.termo_enviado ? `Termo: ${frase.termo_enviado}` : `Cartão da Frase inteira (Termo do conjunto: ${frase.termo})`;
    const contexto = frase.contexto ? ` · Contexto: ${frase.contexto}` : '';
    return el('div', { className: 'frase' }, [
      el('b', {}, frase.frase),
      el('small', {}, `${NOME_DO_IDIOMA[frase.idioma]} · ${frase.classe} · ${termo}${contexto}`),
    ]);
  }

  function mostrarAba(nome) {
    for (const botao of document.querySelectorAll('#abas button')) botao.classList.toggle('ativa', botao.dataset.aba === nome);
    for (const secao of document.querySelectorAll('main > section')) secao.hidden = secao.id !== nome;
  }

  function recadoDaFalha([modelo, falha]) {
    return `FALHA DA REDE em ${modelo} (${falha.vezes}×): ${falha.erro}`;
  }

  function recadosDoAviso() {
    const parou = D.gasto.parou ? [`RODADA INTERROMPIDA, placar incompleto: ${D.gasto.parou}`] : [];
    return [D.aviso, ...parou, ...Object.entries(D.gasto.falhas_da_rede).map(recadoDaFalha)].filter(Boolean);
  }

  function mostrarOAviso() {
    const aviso = document.getElementById('aviso');
    const recados = recadosDoAviso();
    aviso.hidden = recados.length === 0;
    aviso.classList.toggle('parou', recados.length > Number(Boolean(D.aviso)));
    aviso.textContent = recados.join(' ');
  }

  document.getElementById('abas').addEventListener('click', evento => {
    if (evento.target.dataset.aba) mostrarAba(evento.target.dataset.aba);
  });
  mostrarOAviso();

  window.Pagina = { D, NOME_DO_IDIOMA, configuracaoDe, fraseDe, el, trocar, soOQueSeEstuda, textoDoCartao, nomeDaConfiguracao, dolar, porcento, cabecalhoDaFrase };
})();
