// PROTÓTIPO DESCARTÁVEL (#1051). Andar pelas telas e trocar as opções das 3 perguntas.
// Nada aqui chama IA, rede ou chrome.*: o que aparece vem de simulado.js.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { CARTAO, MONTAGEM, ANDAMENTO, CAMINHO, PASSOS, OPCOES, CONSERTO_DO_CONFLITO, NOTAS } = PM.Simulado;
  const { estado, TELAS, segundos } = PM.Telas;

  const palco = document.getElementById('palco');
  const trilho = document.getElementById('trilho');
  const nota = document.getElementById('nota');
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
  }

  // ── andar pelas telas ────────────────────────────────────────────
  function mostrar({ animar = true } = {}) {
    relogios.forEach(clearTimeout);
    relogios = [];
    estado.animar = animar;
    palco.innerHTML = TELAS[estado.passo]();
    palco.classList.toggle('sem-animar', !animar);
    narrarAEspera();
    if (!animar) rolarOFio('instant');
    pintarAMoldura();
    history.replaceState(null, '', `#${[estado.anki, estado.lugar, estado.uau, estado.passo].join('.')}`);
  }

  const AO_ENTRAR = { cartao: { resposta: null }, anki: { ankiLigado: false } };

  function ir(passo) {
    Object.assign(estado, { passo }, AO_ENTRAR[passo]);
    mostrar();
  }

  function recomecar() {
    Object.assign(estado, { passo: 'loja', resposta: null, ankiLigado: false });
    mostrar();
  }

  function responder(resposta) {
    estado.resposta = resposta;
    mostrar({ animar: false });
  }

  function oAnkiRespondeu() {
    estado.ankiLigado = true;
    mostrar({ animar: false });
  }

  function trocarORitmo() {
    estado.rapido = !estado.rapido;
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

  function ouvir() {
    if (!('speechSynthesis' in window)) return avisar('Aqui tocaria a voz do cartão.');
    const fala = new SpeechSynthesisUtterance(CARTAO.termo);
    fala.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(fala);
  }

  const ACOES = {
    escolha: (d) => escolher(d),
    recomecar: () => recomecar(),
    ritmo: () => trocarORitmo(),
    ir: (d) => ir(d.ir),
    ouvir: () => ouvir(),
    resposta: (d) => responder(d.resposta),
    desfazer: () => responder(null),
    ankiRespondeu: () => oAnkiRespondeu(),
    fora: (d) => avisar(d.fora),
  };

  document.addEventListener('click', (evento) => {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    const nome = Object.keys(ACOES).find((acao) => acao in alvo.dataset);
    if (nome) ACOES[nome](alvo.dataset);
  });

  const ehOAtalhoDeFabrica = (evento) => evento.altKey && evento.code === 'KeyS';

  document.addEventListener('keydown', (evento) => {
    if (estado.passo !== PASSO_DO_VIDEO) return;
    if (!ehOAtalhoDeFabrica(evento)) return;
    evento.preventDefault();
    ir(PASSO_DO_CARTAO);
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
