// PROTÓTIPO DESCARTÁVEL (#1051). Andar pelas telas e trocar as opções das 3 perguntas.
// Nada aqui chama IA, rede ou chrome.*: o que aparece vem de simulado.js.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { CARTAO, MONTAGEM, ANDAMENTO, CAMINHO, PASSOS, OPCOES, CONSERTO_DO_CONFLITO, NOTAS, REVISAO, NOTA_QUE_TRAZ_DE_VOLTA } = PM.Simulado;
  const { estado, segundos } = PM.Pecas;
  const { TELAS } = PM.Telas;
  const { quadro, proximaFase, duracaoDaFase } = PM.TelaDoAnki;

  const palco = document.getElementById('palco');
  const trilho = document.getElementById('trilho');
  const nota = document.getElementById('nota');
  const quadroDoAnki = document.getElementById('quadro');
  const PASSO_DO_ANKI = 'anki';
  const PASSO_DO_VIDEO = 'video';
  const PASSO_DO_CARTAO = 'cartao';
  let relogios = [];

  function depoisDe(s, fazer) {
    relogios.push(setTimeout(fazer, segundos(s) * 1000));
  }

  function rolarOFio(comportamento) {
    const fio = palco.querySelector('[data-fio]');
    if (fio) fio.scrollTo({ top: fio.scrollHeight, behavior: comportamento });
  }

  function trazerOCartaoParaCima(linha) {
    const fio = linha.closest('[data-fio]');
    fio.scrollTo({ top: linha.offsetTop - fio.offsetTop, behavior: 'smooth' });
  }

  function darPorPronto(linha) {
    linha.querySelector('span').textContent = ANDAMENTO[estado.uau].fim;
    linha.classList.add('andamento--pronto');
    estado.cartaoPronto = true;
  }

  function narrarAEspera() {
    const linha = palco.querySelector('[data-andamento]');
    if (!linha) return;
    if (!estado.animar) return darPorPronto(linha);
    const texto = linha.querySelector('span');
    ANDAMENTO[estado.uau].falas.forEach(([s, fala]) => depoisDe(s, () => { texto.textContent = fala; }));
    depoisDe(MONTAGEM.pronto, () => darPorPronto(linha));
    depoisDe(MONTAGEM.pronto + 0.4, () => trazerOCartaoParaCima(linha));
  }

  // ── a moldura do protótipo: as 3 perguntas, o trilho e a nota ────
  function pintarAsPerguntas() {
    document.querySelectorAll('[data-escolha]').forEach((botao) => {
      botao.setAttribute('aria-pressed', String(estado[botao.dataset.escolha] === botao.dataset.opcao));
    });
    document.querySelectorAll('[data-explica]').forEach((linha) => {
      linha.textContent = OPCOES[linha.dataset.explica][estado[linha.dataset.explica]];
    });
    document.querySelector('[data-ritmo]').textContent = estado.rapido ? 'Espera simulada: 3 s' : 'Espera simulada: 10 s';
  }

  function passoDoTrilho(id, indice) {
    const atual = id === estado.passo ? 'aria-current="step"' : '';
    return `<button type="button" data-ir="${id}" ${atual}><b>${indice + 1} · ${PASSOS[id].rotulo[estado.anki]}</b><small>${PASSOS[id].relogio[estado.anki]}</small></button>`;
  }

  function pintarAMoldura() {
    pintarAsPerguntas();
    trilho.innerHTML = CAMINHO[estado.anki].map(passoDoTrilho).join('');
    nota.innerHTML = NOTAS[estado.passo](estado).map((linha) => `<li>${linha}</li>`).join('');
    quadroDoAnki.hidden = estado.passo !== PASSO_DO_ANKI;
    quadroDoAnki.innerHTML = quadro();
  }

  // ── o Anki sendo ligado: as etapas que andam sozinhas ────────────
  function avancarOAnki() {
    estado.fase = proximaFase();
    mostrar();
  }

  function deixarOAnkiAndar() {
    if (estado.passo !== PASSO_DO_ANKI) return;
    const espera = duracaoDaFase();
    if (espera) depoisDe(espera, avancarOAnki);
  }

  const SEMPRE_NO_FIM = { anki: true };

  // ── andar pelas telas ────────────────────────────────────────────
  function mostrar({ animar = true } = {}) {
    relogios.forEach(clearTimeout);
    relogios = [];
    estado.animar = animar;
    palco.innerHTML = TELAS[estado.passo]();
    palco.classList.toggle('sem-animar', !animar);
    narrarAEspera();
    deixarOAnkiAndar();
    if (!animar || SEMPRE_NO_FIM[estado.passo]) rolarOFio('instant');
    pintarAMoldura();
    history.replaceState(null, '', `#${[estado.anki, estado.lugar, estado.uau, estado.passo].join('.')}`);
  }

  const CARTAO_NOVO = { lado: 'frente', nota: null, erros: 0, resposta: null, cartaoPronto: false };
  const AO_ENTRAR = { cartao: CARTAO_NOVO, anki: { fase: 'convite' } };

  function ir(passo) {
    Object.assign(estado, { passo }, AO_ENTRAR[passo]);
    mostrar();
  }

  function recomecar() {
    Object.assign(estado, { passo: 'loja' }, AO_ENTRAR.cartao, AO_ENTRAR.anki);
    mostrar();
  }

  function ligarOAnki() {
    Object.assign(estado, { passo: PASSO_DO_ANKI, fase: 'permissao' });
    mostrar();
  }

  // ── a revisão do Cartão: virar e responder, como no Anki ─────────
  const esperaVirar = () => [estado.passo === PASSO_DO_CARTAO, estado.cartaoPronto, estado.lado === 'frente'].every(Boolean);
  const esperaNota = () => [estado.passo === PASSO_DO_CARTAO, estado.lado === 'verso', !estado.nota].every(Boolean);

  function virar() {
    if (!esperaVirar()) return;
    Object.assign(estado, { lado: 'verso', virando: true });
    mostrar({ animar: false });
    estado.virando = false;
  }

  const aoErrar = () => ({ lado: 'frente', erros: estado.erros + 1, virando: true });
  const EFEITO_DA_NOTA = { [NOTA_QUE_TRAZ_DE_VOLTA]: aoErrar };

  function darNota(qual) {
    if (!esperaNota()) return;
    const efeito = EFEITO_DA_NOTA[qual] || (() => ({ nota: qual }));
    Object.assign(estado, efeito());
    mostrar({ animar: false });
    estado.virando = false;
  }

  function desfazerANota() {
    Object.assign(estado, { nota: null, resposta: null });
    mostrar({ animar: false });
  }

  function responder(resposta) {
    estado.resposta = resposta;
    mostrar({ animar: false });
  }

  function trocarORitmo() {
    estado.rapido = !estado.rapido;
    Object.assign(estado, AO_ENTRAR[estado.passo]);
    mostrar();
  }

  function avisar(texto) {
    document.querySelector('.aviso-proto')?.remove();
    const aviso = document.createElement('div');
    aviso.className = 'aviso-proto';
    aviso.setAttribute('role', 'status');
    aviso.textContent = texto;
    document.body.append(aviso);
    setTimeout(() => aviso.remove(), 7000);
  }

  // O Cartão já no Anki (pergunta 3) só existe com o Anki pronto (pergunta 1): uma escolha arrasta a outra.
  const emConflito = () => estado.uau === 'noanki' && estado.anki === 'antes';

  function desfazerOConflito(pergunta) {
    if (!emConflito()) return '';
    const { muda, aviso } = CONSERTO_DO_CONFLITO[pergunta];
    Object.assign(estado, muda);
    return aviso;
  }

  function escolher({ escolha, opcao }) {
    estado[escolha] = opcao;
    const aviso = desfazerOConflito(escolha);
    Object.assign(estado, AO_ENTRAR[estado.passo]);
    mostrar();
    if (aviso) avisar(aviso);
  }

  const O_QUE_SE_OUVE = { frase: CARTAO.frase.join(''), termo: CARTAO.termo };

  function ouvir(oQue) {
    if (!('speechSynthesis' in window)) return avisar('Aqui tocaria a voz do cartão.');
    const fala = new SpeechSynthesisUtterance(O_QUE_SE_OUVE[oQue]);
    fala.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(fala);
  }

  const ACOES = {
    escolha: (d) => escolher(d),
    recomecar: () => recomecar(),
    ritmo: () => trocarORitmo(),
    ir: (d) => ir(d.ir),
    ouvir: (d) => ouvir(d.ouvir),
    virar: () => virar(),
    nota: (d) => darNota(d.nota),
    desfazerNota: () => desfazerANota(),
    resposta: (d) => responder(d.resposta),
    desfazer: () => responder(null),
    ligarOAnki: () => ligarOAnki(),
    ankiAvanca: () => avancarOAnki(),
    fora: (d) => avisar(d.fora),
  };

  document.addEventListener('click', (evento) => {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    const nome = Object.keys(ACOES).find((acao) => acao in alvo.dataset);
    if (nome) ACOES[nome](alvo.dataset);
  });

  const ehOAtalhoDeFabrica = (evento) => evento.altKey && evento.code === 'KeyS';

  const TECLAS_DO_CARTAO = { ' ': { vale: esperaVirar, faz: virar } };
  Object.keys(REVISAO).forEach((qual) => {
    TECLAS_DO_CARTAO[REVISAO[qual].tecla] = { vale: esperaNota, faz: () => darNota(qual) };
  });
  const TECLA_SEM_EFEITO = { vale: () => false };

  function teclaDoCartao(evento) {
    const tecla = TECLAS_DO_CARTAO[evento.key] || TECLA_SEM_EFEITO;
    if (!tecla.vale()) return;
    evento.preventDefault();
    tecla.faz();
  }

  function atalhoNoVideo(evento) {
    if (estado.passo !== PASSO_DO_VIDEO) return;
    if (!ehOAtalhoDeFabrica(evento)) return;
    evento.preventDefault();
    ir(PASSO_DO_CARTAO);
  }

  document.addEventListener('keydown', (evento) => {
    atalhoNoVideo(evento);
    teclaDoCartao(evento);
  });

  // ── cada tela tem endereço: #antes.aba.monta.cartao ──────────────
  const VALIDOS = { anki: Object.keys(OPCOES.anki), lugar: Object.keys(OPCOES.lugar), uau: Object.keys(OPCOES.uau), passo: Object.keys(PASSOS) };

  function lerOEndereco() {
    const [anki, lugar, uau, passo] = location.hash.slice(1).split('.');
    const pedido = { anki, lugar, uau, passo };
    const valido = Object.keys(VALIDOS).every((chave) => VALIDOS[chave].includes(pedido[chave]));
    if (valido) Object.assign(estado, pedido);
    desfazerOConflito('uau');
  }

  lerOEndereco();
  mostrar();
})(globalThis);
