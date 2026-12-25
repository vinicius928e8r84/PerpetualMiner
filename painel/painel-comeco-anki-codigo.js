'use strict';

(function (raiz) {
  function montar(lugar, { aoConectar, aoFalhar, comecarJa = false }) {
    const { textoDaVoz, Veio, ConexaoAnki, PareamentoComOAnki } = raiz;
    const { elemento } = Veio;
    let vivo = true;
    let ocupado = false;

    function botao(rotulo, aoApertar) {
      const novo = elemento('button', 'veio-botao veio-botao--primario', textoDaVoz(rotulo));
      novo.type = 'button';
      novo.addEventListener('click', aoApertar);
      return novo;
    }

    const conectar = botao('BRG-52.botao', comecar);
    const pergunta = elemento('label', 'caa-codigo__pergunta', textoDaVoz('BRG-52.digite'));
    const campo = elemento('input', 'veio-campo caa-codigo__campo');
    Object.assign(campo, { id: 'caa-codigo-campo', type: 'text', autocomplete: 'off', spellcheck: false, maxLength: 16 });
    pergunta.htmlFor = campo.id;
    const confirmar = botao('BRG-52.confirmar', concluir);
    campo.addEventListener('keydown', evento => { if (evento.key === 'Enter') concluir(); });
    const doCodigo = elemento('div', 'caa-codigo__entrada', pergunta, elemento('div', 'caa-codigo__linha', campo, confirmar));
    doCodigo.hidden = true;
    const no = elemento('div', 'caa-codigo', conectar, doCodigo);
    lugar.append(no);

    function mostrarOCampo(sim) {
      conectar.hidden = sim;
      doCodigo.hidden = !sim;
      (sim ? campo : conectar).focus();
    }

    async function umPedidoDeCadaVez(pedir) {
      if (ocupado) return null;
      ocupado = true;
      const resposta = await pedir();
      ocupado = false;
      return vivo ? resposta : null;
    }

    async function comecar() {
      const resposta = await umPedidoDeCadaVez(() => PareamentoComOAnki.comecar(ConexaoAnki.ENDERECO));
      if (!resposta) return;
      if (!resposta.ok) {
        aoFalhar('sem-confirmacao');
        return;
      }
      aoFalhar(null);
      campo.value = '';
      mostrarOCampo(true);
    }

    async function concluir() {
      if (!campo.value.trim()) return;
      const resposta = await umPedidoDeCadaVez(() => PareamentoComOAnki.concluir(ConexaoAnki.ENDERECO, campo.value));
      if (!resposta) return;
      if (resposta.ok) {
        aoConectar();
      } else if (resposta.erro === 'errado') {
        aoFalhar('codigo-errado', { restam: resposta.restam });
        campo.focus();
      } else if (resposta.erro === 'venceu') {
        mostrarOCampo(false);
        aoFalhar('codigo-vencido');
      } else {
        aoFalhar('sem-confirmacao');
        campo.focus();
      }
    }

    if (comecarJa) comecar();

    return {
      desmontar() {
        vivo = false;
        no.remove();
      },
    };
  }

  raiz.PecaDoCodigo = Object.freeze({ montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
