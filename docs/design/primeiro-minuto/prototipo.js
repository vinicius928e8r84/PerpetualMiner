// PROTÓTIPO DESCARTÁVEL (#1051). Andar pelas telas, trocar de variante e fazer o Cartão funcionar.
// Nada aqui chama IA, rede ou chrome.*: o que aparece vem de simulado.js.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { CARTAO, MONTAGEM, ANDAMENTO, PASSOS, VARIANTES, REVISAO, NOTA_QUE_TRAZ_DE_VOLTA } = PM.Simulado;
  const { estado, segundos } = PM.Pecas;
  const { TELAS } = PM.Telas;
  const { proximaFase, duracaoDaFase } = PM.TelaDoAnki;
  const { Moldura } = PM;

  const palco = document.getElementById('palco');
  const PASSO_DO_ANKI = 'anki';
  const PASSO_DO_VIDEO = 'video';
  const PASSO_DO_CARTAO = 'cartao';
  let relogios = [];

  function depoisDe(s, fazer) {
    relogios.push(setTimeout(fazer, segundos(s) * 1000));
  }

  // ── manter à vista o que acabou de mudar (no celular a página rola; na janela larga, a conversa) ──
  function trazerParaAVista() {
    const alvo = palco.querySelector('[data-foco]') || palco.querySelector('[data-fio] > :last-child');
    if (alvo?.scrollIntoView) alvo.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function rolarOFio() {
    const fio = palco.querySelector('[data-fio]');
    if (fio) fio.scrollTop = fio.scrollHeight;
  }

  let telaDeAntes = '';
  const temConversa = () => Boolean(palco.querySelector('[data-fio]'));

  // Tela nova começa do alto; se ela é uma conversa, a última fala fica à vista (no celular ela pode estar lá embaixo).
  function acompanhar() {
    const tela = `${estado.variante}-${estado.passo}`;
    const mudouDeTela = tela !== telaDeAntes;
    telaDeAntes = tela;
    if (mudouDeTela) raiz.scrollTo({ top: 0 });
    rolarOFio();
    if (!mudouDeTela || temConversa()) trazerParaAVista();
  }

  // ── a espera do Cartão: a linha que narra e o momento em que ele fica pronto ──
  function darPorPronto() {
    estado.cartaoPronto = true;
    const linha = palco.querySelector('[data-andamento]');
    if (!linha) return;
    linha.querySelector('span').textContent = ANDAMENTO[estado.uau].fim;
    linha.classList.add('andamento--pronto');
  }

  function narrar() {
    const texto = palco.querySelector('[data-andamento] span');
    if (!texto) return;
    ANDAMENTO[estado.uau].falas.forEach(([s, fala]) => depoisDe(s, () => { texto.textContent = fala; }));
  }

  function esperarOCartao() {
    if (estado.passo !== PASSO_DO_CARTAO) return;
    if (!estado.animar) {
      darPorPronto();
      return;
    }
    narrar();
    depoisDe(MONTAGEM.pronto, darPorPronto);
    depoisDe(MONTAGEM.pronto + 0.5, trazerParaAVista);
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

  // ── cada tela tem endereço: #a-cartao (variante e passo) ─────────
  const endereco = () => `${estado.variante.toLowerCase()}-${estado.passo}`;
  let enderecoRecusado = false;

  function gravarOEndereco() {
    if (enderecoRecusado) return;
    try {
      history.replaceState(null, '', `#${endereco()}`);
    } catch {
      enderecoRecusado = true;
    }
  }

  // ── andar pelas telas ────────────────────────────────────────────
  function mostrar({ animar = true } = {}) {
    relogios.forEach(clearTimeout);
    relogios = [];
    estado.animar = animar;
    palco.innerHTML = TELAS[estado.passo]();
    palco.classList.toggle('sem-animar', !animar);
    palco.dataset.variante = estado.variante;
    esperarOCartao();
    deixarOAnkiAndar();
    acompanhar();
    Moldura.atualizar();
    gravarOEndereco();
  }

  const CARTAO_NOVO = { lado: 'frente', nota: null, erros: 0, resposta: null, cartaoPronto: false };
  const AO_ENTRAR = { cartao: CARTAO_NOVO, anki: { fase: 'convite' } };

  function ir(passo) {
    Object.assign(estado, { passo }, AO_ENTRAR[passo]);
    mostrar();
  }

  function irPeloMenu(passo) {
    Moldura.fechar();
    Object.assign(estado, AO_ENTRAR.cartao, AO_ENTRAR.anki);
    ir(passo);
  }

  const recomecar = () => irPeloMenu('ia');

  function ligarOAnki() {
    Object.assign(estado, { passo: PASSO_DO_ANKI, fase: 'permissao' });
    mostrar();
  }

  // Mudar o que é simulado (a espera, o computador, ter ou não o Anki) recomeça a tela em que se está.
  function ajustar(mudanca) {
    Object.assign(estado, mudanca, AO_ENTRAR[estado.passo]);
    mostrar();
  }

  // ── as variantes: A, B e C, na mesma tela, para comparar ─────────
  function usarAVariante(id) {
    Object.assign(estado, { variante: id }, VARIANTES[id], AO_ENTRAR.cartao, AO_ENTRAR.anki);
  }

  function trocarAVariante(delta) {
    const ids = Object.keys(VARIANTES);
    usarAVariante(ids[(ids.indexOf(estado.variante) + delta + ids.length) % ids.length]);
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

  function avisar(texto) {
    document.querySelector('.aviso-proto')?.remove();
    const aviso = document.createElement('div');
    aviso.className = 'aviso-proto';
    aviso.setAttribute('role', 'status');
    aviso.textContent = texto;
    document.body.append(aviso);
    setTimeout(() => aviso.remove(), 7000);
  }

  // A voz é a do próprio navegador. Onde ele não deixa (a página emoldurada, por exemplo), fica o aviso.
  const O_QUE_SE_OUVE = { frase: CARTAO.frase.join(''), termo: CARTAO.termo };

  function falar(texto) {
    const fala = new raiz.SpeechSynthesisUtterance(texto);
    fala.lang = 'en-US';
    raiz.speechSynthesis.cancel();
    raiz.speechSynthesis.speak(fala);
  }

  function ouvir(oQue) {
    try {
      falar(O_QUE_SE_OUVE[oQue]);
    } catch {
      avisar('Aqui tocaria a voz do cartão.');
    }
  }

  const ACOES = {
    delta: (d) => trocarAVariante(Number(d.delta)),
    menu: () => Moldura.abrirOuFechar(),
    recomecar: () => recomecar(),
    passo: (d) => irPeloMenu(d.passo),
    ritmo: (d) => ajustar({ rapido: d.ritmo === 'rapido' }),
    so: (d) => ajustar({ so: d.so }),
    temAnki: (d) => ajustar({ temAnki: d.temAnki }),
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

  // ── as teclas: Alt + S no vídeo, Espaço e 1 a 4 no Cartão, as setas trocam de variante ──
  const ehOAtalhoDeFabrica = (evento) => evento.altKey && evento.code === 'KeyS';

  const TECLAS = {
    ' ': { vale: esperaVirar, faz: virar },
    ArrowRight: { vale: () => true, faz: () => trocarAVariante(1) },
    ArrowLeft: { vale: () => true, faz: () => trocarAVariante(-1) },
    Escape: { vale: () => true, faz: () => Moldura.fechar() },
  };
  Object.keys(REVISAO).forEach((qual) => {
    TECLAS[REVISAO[qual].tecla] = { vale: esperaNota, faz: () => darNota(qual) };
  });
  const TECLA_SEM_EFEITO = { vale: () => false };

  function teclaDoPrototipo(evento) {
    const tecla = TECLAS[evento.key] || TECLA_SEM_EFEITO;
    if (!tecla.vale()) return;
    evento.preventDefault();
    tecla.faz();
  }

  function atalhoNoVideo(evento) {
    if (estado.passo !== PASSO_DO_VIDEO) return false;
    if (!ehOAtalhoDeFabrica(evento)) return false;
    evento.preventDefault();
    ir(PASSO_DO_CARTAO);
    return true;
  }

  document.addEventListener('keydown', (evento) => {
    if (evento.target.closest('input, textarea, [contenteditable]')) return;
    if (!atalhoNoVideo(evento)) teclaDoPrototipo(evento);
  });

  // ── ler o endereço: #a-cartao, ?variant=B e os endereços da versão de 11/12 (#antes.aba.monta.cartao) ──
  const opcoesDa = (id) => Object.values(VARIANTES[id]).join('.');

  function pedidoAntigo(endereco) {
    const partes = endereco.split('.');
    const passo = partes.pop();
    return { variante: Object.keys(VARIANTES).find((id) => opcoesDa(id) === partes.join('.')), passo };
  }

  function pedidoNovo(endereco) {
    const [letra, passo] = endereco.split('-');
    return { variante: letra.toUpperCase(), passo };
  }

  function lerOEndereco() {
    const escrito = location.hash.slice(1);
    const { variante, passo } = escrito.includes('.') ? pedidoAntigo(escrito) : pedidoNovo(escrito);
    if (!Object.hasOwn(VARIANTES, variante || '')) return false;
    if (!Object.hasOwn(PASSOS, passo || '')) return false;
    usarAVariante(variante);
    estado.passo = passo;
    return true;
  }

  function lerAVarianteDoEndereco() {
    const id = (new URLSearchParams(location.search).get('variant') || '').toUpperCase();
    if (Object.hasOwn(VARIANTES, id)) usarAVariante(id);
  }

  raiz.addEventListener('hashchange', () => {
    if (location.hash.slice(1) === endereco()) return;
    if (lerOEndereco()) mostrar();
  });

  lerAVarianteDoEndereco();
  lerOEndereco();
  mostrar();
})(globalThis);
