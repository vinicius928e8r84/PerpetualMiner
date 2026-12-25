import { diaDe } from './dia.mjs';

const HMAC = /^[0-9a-f]{64}$/;

const chaveDaConta = pessoa => `teste-da-conta:${pessoa}`;
const chaveDaInstalacao = instalacao => `teste-da-instalacao:${instalacao}`;

function exigirHmac(...resumos) {
  if (!resumos.every(resumo => HMAC.test(resumo))) throw new Error('o plano só guarda HMAC');
}

export class PlanosGuardados {
  constructor(kv, agora) {
    this.kv = kv;
    this.agora = agora;
  }

  comecarTeste({ pessoa, instalacao, dias }) {
    exigirHmac(pessoa, instalacao);
    const daConta = this.kv.get(chaveDaConta(pessoa));
    const daInstalacao = this.kv.get(chaveDaInstalacao(instalacao));
    if (!daConta && !daInstalacao) this.kv.put(chaveDaConta(pessoa), { ultimoDia: diaDe(this.agora()) + dias - 1 });
    const plano = this.lerPlano({ pessoa });
    if (plano === 'teste' && !daInstalacao) this.kv.put(chaveDaInstalacao(instalacao), { usada: true });
    return plano;
  }

  lerPlano({ pessoa }) {
    const daConta = this.kv.get(chaveDaConta(pessoa));
    return daConta && diaDe(this.agora()) <= daConta.ultimoDia ? 'teste' : 'gratuito';
  }
}
