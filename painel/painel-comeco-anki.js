'use strict';

(function (raiz) {
  const INTERVALO_DO_OLHAR_MS = 2000;

  function botao(classe, rotulo, aoApertar) {
    const novo = raiz.Veio.elemento('button', `veio-botao ${classe}`, rotulo);
    novo.type = 'button';
    novo.addEventListener('click', aoApertar);
    return novo;
  }

  function montarOArquivo(aoBaixar) {
    const bloco = raiz.PecasDosPassos.montarOArquivo('veio-botao--primario', aoBaixar);
    const baixar = bloco.querySelector('a[download]');
    baixar.textContent = raiz.textoDaVoz('CAN-01.baixarArquivo');
    return { bloco, baixar, animacao: bloco.querySelector('.pc-animacao') };
  }

  function montarOsBotoes({ aoClicar, aoAbrirOAnki, aoTentar }) {
    const { textoDaVoz, PecasDosPassos } = raiz;
    const baixarOAnki = PecasDosPassos.montarOAnki(parte => `caa-${parte}`, 'veio-botao--primario').doDownload.querySelector('a');
    baixarOAnki.addEventListener('click', () => aoClicar('baixarOAnki'));
    return {
      baixarOAnki,
      jaTenho: botao('veio-botao--contorno', textoDaVoz('ONB-18.jaTenho'), () => aoClicar('jaTenho')),
      jaAbri: botao('veio-botao--primario', textoDaVoz('CAN-01.jaAbri'), aoAbrirOAnki),
      tentar: botao('veio-botao--primario', textoDaVoz('BRG-50.tentarDeNovo'), aoTentar),
    };
  }

  function montarAFalha(aoRepetir) {
    const { elemento } = raiz.Veio;
    const texto = elemento('p', 'caa-falha__texto');
    texto.setAttribute('role', 'alert');
    const repetir = botao('veio-botao--primario', '', aoRepetir);
    return { bloco: elemento('div', 'caa-falha', texto, repetir), texto, repetir };
  }

  function montarAsPecas(acoes) {
    const { elemento } = raiz.Veio;
    const frase = elemento('h2', 'caa-frase');
    frase.tabIndex = -1;
    const apoio = elemento('p', 'caa-apoio');
    const anuncio = elemento('div', 'caa-anuncio', frase, apoio);
    anuncio.setAttribute('aria-live', 'polite');
    const botoes = montarOsBotoes(acoes);
    const fileira = elemento('div', 'caa-botoes', ...Object.values(botoes));
    const arquivo = montarOArquivo(() => acoes.aoClicar('baixouOArquivo'));
    const vaga = elemento('div', 'caa-peca');
    const falha = montarAFalha(acoes.aoRepetir);
    const agoraNao = botao('veio-botao--fantasma', raiz.textoDaVoz('ONB-04.agoraNao'), acoes.aoAdiar);
    const no = elemento('section', 'caa', anuncio, fileira, arquivo.bloco, vaga, falha.bloco, agoraNao);
    no.hidden = true;
    return { no, frase, apoio, botoes, fileira, arquivo, vaga, falha, agoraNao };
  }

  function escrever(onde, texto) {
    if (onde.textContent !== texto) onde.textContent = texto;
  }

  function desenharOArquivo({ bloco, baixar, animacao }, parte) {
    bloco.hidden = parte === null;
    animacao.hidden = parte !== 'completo';
    baixar.hidden = parte === 'codigo';
  }

  function desenharATela(pecas, tela) {
    const { textoDaVoz } = raiz;
    escrever(pecas.frase, textoDaVoz(tela.frase));
    pecas.apoio.hidden = tela.apoio === null;
    escrever(pecas.apoio, tela.apoio === null ? '' : textoDaVoz(tela.apoio));
    for (const [nome, item] of Object.entries(pecas.botoes)) item.hidden = !tela.botoes.includes(nome);
    pecas.fileira.hidden = tela.botoes.length === 0;
    desenharOArquivo(pecas.arquivo, tela.arquivo);
    pecas.agoraNao.hidden = tela.momento === 'pronto';
  }

  function desenharAFalha({ bloco, texto, repetir }, falha) {
    const { textoDaVoz } = raiz;
    bloco.hidden = !falha;
    escrever(texto, falha ? textoDaVoz(falha.texto, falha.valores) : '');
    repetir.hidden = !falha?.botao;
    if (falha?.botao) escrever(repetir, textoDaVoz(falha.botao));
  }

  function desmontarAPeca(conversa) {
    conversa.peca?.desmontar();
    conversa.peca = null;
  }

  function montarAPeca(conversa) {
    if (conversa.peca) return;
    const { comecarJa } = conversa;
    conversa.comecarJa = false;
    conversa.peca = conversa.conectar.montar(conversa.pecas.vaga, {
      comecarJa,
      aoConectar: () => raiz.ConexaoAnki.tentarDeNovo(),
      aoFalhar: (motivo, dados) => falhou(conversa, motivo, dados),
    });
  }

  function falhou(conversa, motivo, dados) {
    if (!conversa.vivo) return;
    conversa.falha = motivo === null ? null : raiz.ComecoDoAnkiEstado.falhaDe(motivo, dados);
    if (conversa.falha?.pausaMs) conversa.pausaAte = Date.now() + conversa.falha.pausaMs;
    desenhar(conversa);
    if (conversa.falha?.botao) conversa.pecas.falha.repetir.focus();
  }

  function desenharAPeca(conversa, cabe) {
    desenharAFalha(conversa.pecas.falha, cabe ? conversa.falha : null);
    if (cabe && !conversa.falha?.substituiAPeca) montarAPeca(conversa);
    else desmontarAPeca(conversa);
  }

  function esperouDemais(conversa, momento) {
    const { espera } = conversa;
    if (momento !== 'reabrir') {
      Object.assign(espera, { esperandoDesde: null, semResposta: false });
      return false;
    }
    const { esperandoDesde, semResposta } = raiz.RetratoDosPassos.espera(espera, { ligada: false, agora: Date.now() });
    Object.assign(espera, { esperandoDesde, semResposta });
    return semResposta;
  }

  function telaDeAgora(conversa) {
    const { ConexaoAnki, ComecoDoAnkiEstado: Estado } = raiz;
    const estado = {
      situacao: ConexaoAnki.situacao(),
      pareamento: ConexaoAnki.pareamento(),
      jaConectou: ConexaoAnki.jaConectou(),
      ligou: conversa.ligou,
      passo: conversa.passo,
      sistema: conversa.sistema,
    };
    const tela = Estado.telaDe({ ...estado, semResposta: false });
    if (!tela) return null;
    return esperouDemais(conversa, tela.momento) ? Estado.telaDe({ ...estado, semResposta: true }) : tela;
  }

  function passarDeMomento(conversa, momento) {
    const anterior = conversa.momento;
    if (anterior === momento) return false;
    conversa.momento = momento;
    conversa.comecarJa = false;
    if (!conversa.falha?.pausaMs) conversa.falha = null;
    return anterior !== null;
  }

  function avisarQueLigou(conversa) {
    if (conversa.avisou) return;
    conversa.avisou = true;
    queueMicrotask(() => { if (conversa.vivo) conversa.aoLigar?.(); });
  }

  function desenhar(conversa) {
    if (!conversa.vivo) return;
    const { pecas } = conversa;
    const tela = telaDeAgora(conversa);
    pecas.no.hidden = !tela;
    if (!tela) return;
    const tinhaFoco = pecas.no.contains(document.activeElement);
    const passou = passarDeMomento(conversa, tela.momento);
    desenharATela(pecas, tela);
    desenharAPeca(conversa, tela.peca);
    if (passou && tinhaFoco) pecas.frase.focus();
    if (tela.momento === 'pronto') avisarQueLigou(conversa);
  }

  const visivel = ({ lugar }) => !document.hidden && lugar.checkVisibility();

  function vencerAPausa(conversa) {
    if (conversa.falha?.pausaMs && Date.now() >= conversa.pausaAte) conversa.falha = null;
  }

  function olhar(conversa) {
    if (!visivel(conversa)) return;
    vencerAPausa(conversa);
    desenhar(conversa);
    if (conversa.momento !== 'pronto') raiz.ConexaoAnki.conferir();
  }

  function aoMudarAConexao(conversa, situacao) {
    const { SITUACAO } = raiz.ConexaoAnki;
    if (situacao === SITUACAO.LIGADA) conversa.ligou = true;
    if (situacao !== SITUACAO.CONECTANDO) desenhar(conversa);
  }

  function clicar(conversa, acao) {
    conversa.passo = raiz.ComecoDoAnkiEstado.depoisDe(conversa.passo, acao);
    desenhar(conversa);
  }

  function novaConversa(lugar, { conectar, aoLigar }) {
    return {
      lugar, conectar, aoLigar, pecas: null, peca: null,
      sistema: raiz.ComecoDoAnkiEstado.sistemaDe(navigator.userAgentData?.platform ?? navigator.userAgent),
      passo: 'baixar', momento: null, ligou: false, avisou: false, vivo: true,
      falha: null, pausaAte: 0, comecarJa: false,
      espera: { visivel: true, esperandoDesde: null, semResposta: false, pronto: false },
    };
  }

  function acoesDa(conversa, aoDeixarParaDepois) {
    return {
      aoClicar: acao => clicar(conversa, acao),
      aoAbrirOAnki: () => {
        clicar(conversa, 'jaAbri');
        raiz.ConexaoAnki.conferir();
      },
      aoTentar: () => raiz.ConexaoAnki.tentarDeNovo(),
      aoRepetir: () => {
        Object.assign(conversa, { falha: null, comecarJa: true });
        desenhar(conversa);
      },
      aoAdiar: () => aoDeixarParaDepois?.(),
    };
  }

  function montar(lugar, opcoes) {
    const { ConexaoAnki } = raiz;
    const conversa = novaConversa(lugar, opcoes);
    conversa.pecas = montarAsPecas(acoesDa(conversa, opcoes.aoDeixarParaDepois));
    lugar.append(conversa.pecas.no);

    const aoOlhar = () => olhar(conversa);
    const deixarDeAcompanhar = ConexaoAnki.acompanhar(situacao => aoMudarAConexao(conversa, situacao));
    const relogio = setInterval(aoOlhar, INTERVALO_DO_OLHAR_MS);
    document.addEventListener('visibilitychange', aoOlhar);
    if (visivel(conversa)) ConexaoAnki.conferir();

    return {
      desmontar() {
        conversa.vivo = false;
        clearInterval(relogio);
        document.removeEventListener('visibilitychange', aoOlhar);
        deixarDeAcompanhar();
        desmontarAPeca(conversa);
        conversa.pecas.no.remove();
      },
    };
  }

  raiz.ComecoDoAnki = Object.freeze({ montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
