import { diaDe } from './dia.mjs';

const INSTALACOES_POR_CONTA = 5;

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
    if (!this.kv.get(chaveDaInstalacao(instalacao))) this.usarOTeste({ pessoa, instalacao, dias });
    return this.lerPlano({ pessoa });
  }

  usarOTeste({ pessoa, instalacao, dias }) {
    const hoje = diaDe(this.agora());
    const daConta = this.kv.get(chaveDaConta(pessoa)) ?? { ultimoDia: hoje + dias - 1, instalacoes: 0 };
    if (hoje > daConta.ultimoDia || daConta.instalacoes >= INSTALACOES_POR_CONTA) return;
    this.kv.put(chaveDaConta(pessoa), { ...daConta, instalacoes: daConta.instalacoes + 1 });
    this.kv.put(chaveDaInstalacao(instalacao), { usada: true });
  }

  lerPlano({ pessoa }) {
    const daConta = this.kv.get(chaveDaConta(pessoa));
    return daConta && diaDe(this.agora()) <= daConta.ultimoDia ? 'teste' : 'gratuito';
  }
}
