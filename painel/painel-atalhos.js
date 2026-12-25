'use strict';

(function (raiz) {
  const { textoDaVoz, Atalhos, Veio } = raiz;
  const { elemento } = Veio;
  const { ACOES } = Atalhos;

  const PARTE_DO_CATALOGO = { [ACOES.LEGENDA]: 'minerar', [ACOES.SELECAO]: 'minerar', [ACOES.REPORTAR]: 'reportar' };
  const nomeDaAcao = acao => textoDaVoz(`CFG-11.${PARTE_DO_CATALOGO[acao]}`);

  function ehOEscSozinho(evento) {
    const semModificador = !evento.altKey && !evento.ctrlKey && !evento.shiftKey && !evento.metaKey;
    return evento.type === 'keydown' && evento.key === 'Escape' && semModificador;
  }

  function montarGravadorDeAtalhos(corpo, { prefixo, lugar = corpo, comReportar = false }) {
    const acoes = comReportar ? [ACOES.LEGENDA, ACOES.REPORTAR] : [ACOES.LEGENDA];
    const doPadrao = comReportar ? Object.values(ACOES) : Atalhos.DE_MINERAR;
    const estado = {
      atalhos: { ...Atalhos.ATALHOS_PADRAO },
      gravando: null,
      aviso: null,
    };
    const linhas = new Map();
    let restaurar = null;

    corpo.append(...acoes.map(montarLinha), montarRestaurar());
    Atalhos.acompanharAtalhos(atalhos => {
      estado.atalhos = atalhos;
      desenhar();
    });
    const pararAoSair = () => { if (estado.gravando) pararDeGravar(); };
    window.addEventListener('hashchange', pararAoSair);
    new MutationObserver(() => { if (lugar.hidden) pararAoSair(); })
      .observe(lugar, { attributes: true, attributeFilter: ['hidden'] });

    function montarLinha(acao) {
      const parte = PARTE_DO_CATALOGO[acao];
      const idDoNome = `${prefixo}-atalho-${acao}-nome`;

      const nome = elemento('b', 'cfg-atalho__nome', textoDaVoz(`CFG-11.${parte}`));
      nome.id = idDoNome;
      const texto = elemento('div', 'cfg-atalho__texto', nome,
        elemento('span', 'cfg-nota', textoDaVoz(`CFG-34.${parte}`)));
      const antigo = elemento('span', 'cfg-nota');
      antigo.hidden = true;
      if (acao === ACOES.LEGENDA) texto.append(antigo);

      const tecla = elemento('span', 'cfg-atalho__tecla');
      const botao = elemento('button', 'veio-botao veio-botao--contorno', textoDaVoz('CFG-12.gravar'));
      botao.type = 'button';
      botao.setAttribute('aria-describedby', idDoNome);
      botao.addEventListener('click', () => (estado.gravando === acao ? pararDeGravar() : comecarAGravar(acao)));

      const anuncio = elemento('span', 'cfg-atalho__anuncio');
      anuncio.setAttribute('role', 'status');

      const aviso = elemento('p', 'cfg-atalho__aviso');
      aviso.setAttribute('role', 'alert');
      aviso.hidden = true;

      const linha = elemento('div', 'cfg-atalho', texto, elemento('div', 'cfg-acoes', tecla, botao), anuncio, aviso);
      linha.setAttribute('role', 'group');
      linha.setAttribute('aria-labelledby', idDoNome);
      linhas.set(acao, { tecla, botao, anuncio, aviso, antigo });
      return linha;
    }

    function montarRestaurar() {
      const botao = elemento('button', 'veio-botao veio-botao--fantasma', textoDaVoz('CFG-21'));
      botao.type = 'button';
      botao.addEventListener('click', restaurarOPadrao);
      restaurar = elemento('div', 'cfg-atalho cfg-atalho--restaurar',
        elemento('span', 'cfg-nota', textoDaVoz(comReportar ? 'CFG-22.comReportar' : 'CFG-22.minerar')), botao);
      return restaurar;
    }

    function desenhar() {
      for (const [acao, { tecla, botao, anuncio, aviso }] of linhas) {
        const gravando = estado.gravando === acao;
        tecla.replaceChildren(gravando ? pilulaDeGravacao() : Veio.montarTecla(
          Atalhos.rotuloDoAtalho(estado.atalhos[acao]), { seVazia: textoDaVoz('CFG-12.semAtalho') }));
        anuncio.textContent = gravando ? textoDaVoz('CFG-13') : '';
        botao.textContent = textoDaVoz(gravando ? 'CFG-12.cancelar' : 'CFG-12.gravar');
        botao.classList.toggle('cfg-atalho__cancelar', gravando);
        botao.disabled = !!estado.gravando && !gravando;

        const texto = estado.aviso?.acao === acao ? estado.aviso.texto : avisoDoAtalhoTomado(acao);
        aviso.hidden = !texto;
        aviso.textContent = texto;
      }
      desenharOAntigoDeSelecao();
      restaurar.hidden = Atalhos.estaNoPadrao(estado.atalhos, doPadrao);
      restaurar.querySelector('button').disabled = !!estado.gravando;
    }

    function desenharOAntigoDeSelecao() {
      const atalho = Atalhos.rotuloDoAtalho(Atalhos.atalhoAntigoDeSelecao(estado.atalhos));
      const { antigo } = linhas.get(ACOES.LEGENDA);
      antigo.hidden = !atalho;
      antigo.textContent = atalho && textoDaVoz('CFG-34.minerarAntigo', { atalho });
    }

    function avisoDoAtalhoTomado(acao) {
      const deMinerar = Atalhos.quemMineraComOAtalho(estado.atalhos, acao);
      return deMinerar ? textoDaVoz('CFG-47', { acao: nomeDaAcao(deMinerar) }) : '';
    }

    function pilulaDeGravacao() {
      const pilula = elemento('span', 'cfg-gravando', textoDaVoz('CFG-13'));
      pilula.setAttribute('aria-hidden', 'true');
      return pilula;
    }

    function piscarATecla(acao) {
      const kbd = linhas.get(acao).tecla.querySelector('kbd');
      kbd?.classList.add('cfg-atalho__tecla--nova');
    }

    function comecarAGravar(acao) {
      estado.gravando = acao;
      estado.aviso = null;
      Atalhos.guardarTodasAsSolturas(true);
      desenhar();
      window.addEventListener('keydown', aoGravar, true);
      window.addEventListener('mousedown', aoGravar, true);
    }

    function pararDeGravar() {
      const acao = estado.gravando;
      estado.gravando = null;
      estado.aviso = null;
      Atalhos.guardarTodasAsSolturas(false);
      window.removeEventListener('keydown', aoGravar, true);
      window.removeEventListener('mousedown', aoGravar, true);
      desenhar();
      return acao;
    }

    function aoGravar(evento) {
      const acao = estado.gravando;
      if (ehOEscSozinho(evento)) {
        evento.preventDefault();
        evento.stopImmediatePropagation();
        pararDeGravar();
        linhas.get(acao).botao.focus();
        return;
      }

      const novo = Atalhos.atalhoDoEvento(evento);
      if (!novo) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      if (novo.type === 'mouse') Atalhos.guardarSolturaDoBotao(novo.button);

      const outra = Atalhos.quemJaTemOAtalho(estado.atalhos, acao, novo);
      if (outra) {
        estado.aviso = { acao, texto: textoDaVoz('CFG-19', { acao: nomeDaAcao(outra) }) };
        desenhar();
        return;
      }

      pararDeGravar();
      estado.atalhos = Atalhos.gravarAtalho(estado.atalhos, acao, novo);
      desenhar();
      piscarATecla(acao);
      linhas.get(acao).botao.focus();
    }

    function restaurarOPadrao() {
      estado.atalhos = { ...estado.atalhos, ...Object.fromEntries(doPadrao.map(acao => [acao, Atalhos.ATALHOS_PADRAO[acao]])) };
      desenhar();
      linhas.get(acoes[0]).botao.focus();
      Atalhos.restaurarAtalhosPadrao(doPadrao);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    montarGravadorDeAtalhos(document.getElementById('cfg-atalhos-corpo'), { prefixo: 'cfg', comReportar: true });
  });

  raiz.GravadorDeAtalhos = { montar: montarGravadorDeAtalhos };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
