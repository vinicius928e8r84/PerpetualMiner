// PROTÓTIPO DESCARTÁVEL (#1051). A IA ligando o Anki sozinha: a conversa (variantes B e C), as peças que o palco
// da variante A reaproveita, as janelas do sistema (desenhos) e o quadro do que dá para automatizar.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const {
    SISTEMAS, TEM_ANKI, ETAPAS, ROTEIRO, FASES_DA_PRIMEIRA_ABERTURA, GESTOS, ANTES_ERA, FALAS, JANELAS, SO_O_SIM, QUADRO, QUEM, O_QUE_FALTA_EXISTIR,
  } = PM.SimuladoDoAnki;
  const { estado, MARCA, segundos, daIA, daPessoa, doPrototipo } = PM.Pecas;

  // ── as fases deste caminho: mudam com o computador e com ter ou não o Anki ──
  const fases = () => ['convite', 'permissao', ...SISTEMAS[estado.so].gestos, 'instalando', ...FASES_DA_PRIMEIRA_ABERTURA[estado.temAnki], 'ligado'];
  const posicao = (fase) => fases().indexOf(fase);
  const chegouEm = (fase) => posicao(estado.fase) >= posicao(fase);
  const passouDe = (fase) => posicao(estado.fase) > posicao(fase);
  const proximaFase = () => fases()[posicao(estado.fase) + 1] || 'ligado';
  const etapasDa = (fase) => ROTEIRO[estado.temAnki][fase] || [];
  const duracaoDaFase = () => etapasDa(estado.fase).reduce((soma, id) => soma + ETAPAS[id].dura, 0);

  // ── o que a IA faz sozinha, etapa por etapa ──────────────────────
  const textoDa = (etapa) => etapa.texto[estado.so] || etapa.texto;
  const situacaoDa = (fase) => {
    if (passouDe(fase)) return 'feita';
    return estado.fase === fase ? 'fazendo' : 'espera';
  };

  function etapasComHora(fase) {
    let comeca = 0;
    return etapasDa(fase).map((id) => {
      const etapa = { ...ETAPAS[id], comeca, situacao: situacaoDa(fase) };
      comeca += etapa.dura;
      return etapa;
    });
  }

  function linhaDaEtapa(etapa) {
    return `<li class="etapa etapa--${etapa.situacao} ${etapa.barra || ''}" style="--comeca:${segundos(etapa.comeca)}s;--dura:${segundos(etapa.dura)}s">
      <span class="etapa__marca"><i class="etapa__roda"></i><i class="etapa__ok">✓</i></span>
      <span>${textoDa(etapa)}</span>
    </li>`;
  }

  function listaDasEtapas() {
    const etapas = [...etapasComHora('instalando'), ...etapasComHora('ligando')];
    return `<ol class="etapas" aria-label="O que o PerpetualMiner faz sozinho">${etapas.map(linhaDaEtapa).join('')}</ol>`;
  }

  const oQueFacoSozinha = () => (chegouEm('instalando') ? daIA(FALAS.instalando) + listaDasEtapas() : '');

  // ── a conversa ───────────────────────────────────────────────────
  const FALA_DO_GESTO = {
    permissao: () => FALAS.permissao,
    baixado: () => FALAS.baixado(SISTEMAS[estado.so].arquivo),
    disco: () => FALAS.disco,
    aviso: () => FALAS.aviso,
    idioma: () => FALAS.idioma,
    confirma: () => FALAS.idioma,
  };
  const textoDoGesto = () => (FALA_DO_GESTO[estado.fase] || (() => ''))();
  const falaDoGesto = () => (FALA_DO_GESTO[estado.fase] ? daIA(textoDoGesto()) : '');

  const BOTAO_DE_LIGAR = '<div class="acoes"><button type="button" class="veio-botao veio-botao--primario botao-grande" data-ligar-o-anki>Ligar o Anki</button></div>';
  const apresentacao = () => daIA(FALAS.abertura[estado.anki]) + daIA(FALAS.papel);
  const conviteDoAnki = () => apresentacao() + BOTAO_DE_LIGAR;

  function fioDoAnki(fecho) {
    return [
      apresentacao(),
      estado.fase === 'convite' ? BOTAO_DE_LIGAR : daPessoa('Ligar o Anki'),
      oQueFacoSozinha(),
      falaDoGesto(),
      estado.fase === 'ligado' ? daIA(FALAS.ligado[estado.anki]) + fecho : '',
    ].join('');
  }

  // ── as janelas que não são nossas: Chrome, Mac e Anki, desenhados por cima da aba ──
  const seTem = (valor, html) => (valor ? html(valor) : '');
  const botaoDeAceitar = (rotulo) => `<button type="button" class="veio-botao veio-botao--primario veio-botao--compacto" data-anki-avanca>${rotulo}</button>`;
  const botaoDeRecusar = (rotulo) => `<button type="button" class="veio-botao veio-botao--contorno veio-botao--compacto" data-fora="${SO_O_SIM}">${rotulo}</button>`;
  const itemDaLista = (marcado) => (item) => `<li ${item === marcado ? 'aria-selected="true"' : ''}>${item}</li>`;

  function corpoDaJanela(j) {
    return `<b class="sistema__titulo">${j.titulo}</b>
      ${seTem(j.texto, (texto) => `<p>${texto}</p>`)}
      ${seTem(j.lista, (lista) => `<ul class="sistema__lista">${lista.map(itemDaLista(j.marcado)).join('')}</ul>`)}
      <div class="sistema__botoes">${seTem(j.recusar, botaoDeRecusar)}${seTem(j.aceitar, botaoDeAceitar)}</div>`;
  }

  function corpoDoDownload(j) {
    return `<b class="sistema__titulo">${j.titulo}</b>
      <div class="sistema__arquivo">${MARCA}<span><b>${SISTEMAS[estado.so].arquivo}</b><small>Concluído</small></span>${botaoDeAceitar(j.aceitar)}</div>`;
  }

  function corpoDoDisco(j) {
    return `<b class="sistema__titulo">${j.titulo}</b>
      <button type="button" class="sistema__icone" data-anki-avanca>${MARCA}<span>${j.titulo}</span></button>
      <p>${j.texto}</p>`;
  }

  const CORPO = { baixado: corpoDoDownload, disco: corpoDoDisco };

  function janelaDoSistema() {
    const j = JANELAS[estado.fase];
    if (!j) return '';
    const corpo = CORPO[estado.fase] || corpoDaJanela;
    return `<div class="sistema sistema--${j.lugar}">
      <div class="sistema__janela sistema__janela--${estado.fase}" role="dialog" aria-label="Janela do ${j.dono}">
        ${doPrototipo(`Desenho: janela do ${j.dono}`)}
        ${corpo(j)}
      </div>
    </div>`;
  }

  // ── o quadro do protótipo: o que é sozinho e o que sobra, no Mac e no Windows ──
  const gestosDesteCaminho = () => fases().filter((fase) => GESTOS[fase]).map((fase) => GESTOS[fase]);
  const valeAqui = (linha) => [undefined, estado.temAnki].includes(linha.soPara);
  const doSistema = (so) => (so === estado.so ? 'class="quadro__atual"' : '');

  function linhaDoQuadro(linha) {
    return `<tr class="quadro__linha--${linha.quem}">
      <th scope="row">${linha.etapa}</th>
      <td><span class="quadro__quem">${QUEM[linha.quem]}</span></td>
      <td ${doSistema('mac')}>${linha.mac}</td>
      <td ${doSistema('windows')}>${linha.windows}</td>
      <td>${linha.prova}</td>
    </tr>`;
  }

  function quadro() {
    const gestos = gestosDesteCaminho();
    return `<h3>O que o PerpetualMiner faz sozinho e o mínimo que sobra para a pessoa</h3>
      <p class="quadro__resumo"><b>${SISTEMAS[estado.so].nome}, ${TEM_ANKI[estado.temAnki]}: sobram ${gestos.length} gestos para a pessoa.</b></p>
      <ol class="quadro__gestos">${gestos.map((gesto) => `<li>${gesto}</li>`).join('')}</ol>
      <p>Tudo o mais é sozinho. ${ANTES_ERA}</p>
      <div class="quadro__rola"><table>
        <thead><tr><th scope="col">Etapa</th><th scope="col">Quem faz</th><th scope="col" ${doSistema('mac')}>No Mac</th><th scope="col" ${doSistema('windows')}>No Windows</th><th scope="col">O que foi conferido</th></tr></thead>
        <tbody>${QUADRO.filter(valeAqui).map(linhaDoQuadro).join('')}</tbody>
      </table></div>
      <p>${O_QUE_FALTA_EXISTIR}</p>`;
  }

  PM.TelaDoAnki = {
    fioDoAnki, conviteDoAnki, janelaDoSistema, quadro, proximaFase, duracaoDaFase, listaDasEtapas, textoDoGesto, BOTAO_DE_LIGAR,
  };
})(globalThis);
