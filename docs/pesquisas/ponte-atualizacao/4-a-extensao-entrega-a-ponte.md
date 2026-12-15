# 4. Via 4: a extensão entrega a Ponte que ela traz

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

Esta via não estava no ticket. Ela apareceu na leitura do repo: a extensão já carrega a Conexão com o Anki, e a Conexão é de onde sai a Ponte (decisão 2 do mapa #1118).

## O que já existe

- **A extensão já leva o `.ankiaddon`.** O pacote da extensão traz `conexao/perpetualminer.ankiaddon`, e o Painel o oferece para download na instalação (`painel/painel-ia.js:418-423`, `painel/painel-conexao-passos-pecas.js:4`).
  - No `perpetualminer-5.0.9.zip` do lançamento `extensao/v5.0.9`, esse arquivo tem 194.351 bytes e `VERSAO = "0.4.58"`. É a mesma versão de `complemento/configuracao.py:1` na `main` `210573a0`.
  - A extensão e a Conexão saem do mesmo commit verde ([ADR 0017](../../adr/0017-o-que-vai-para-a-loja-sai-de-um-commit-verde.md), [ADR 0056](../../adr/0056-the-add-on-package-is-reproducible-and-its-version-is-given-at-the-merge.md)).
- **O Chrome procura atualização da extensão de 5 em 5 h.** É o `kDefaultUpdateFrequency = base::Hours(5)` em `extensions/common/constants.h:115`, passado ao atualizador em `chrome/browser/extensions/extension_service.cc:275-281` (Chromium `main` `4008c126`).
- **A extensão sabe que foi atualizada.** O evento `runtime.onInstalled` é "Fired when the extension is first installed, when the extension is updated to a new version, and when Chrome is updated to a new version". O motivo vem como `"update"` (docs do Chrome, `chrome.runtime`).
- **A extensão já pede atualização à Conexão.** Hoje ela pede com `POST /atualizacao/agora` e `POST /atualizacao/reiniciar` (`lib/pedido-ao-anki.js:163-164`). O Painel já compara a versão da Conexão com uma mínima (`VERSAO_MINIMA`, `painel/painel-conexao-versao-estado.js:19`).
- **O canal entre a extensão e a Conexão já é autenticado.** É o Pareamento com HMAC ([ADR 0011](../../adr/0011-pareamento-com-codigo-no-anki-e-hmac.md)). Como ele funciona sem o Anki é a pergunta de [#1126](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1126).

## Como seria

1. A extensão sobe por um `onInstalled` com motivo `update`, ou pelo seu início normal. Ela lê a versão da Ponte no `/health`.
2. Se a Ponte é mais velha que a que a extensão traz, a extensão lê o pacote do próprio pacote dela, com `fetch(chrome.runtime.getURL(...))`, e o manda à Ponte pelo canal pareado.
3. A Ponte confere a assinatura ([parte 5](5-conferir-o-que-chegou.md)) e faz a [troca](6-trocar-os-arquivos-e-voltar.md).

## A que tempo chega

- **A Ponte nunca fica atrás da extensão que fala com ela.**
  - A extensão nova traz a Ponte nova. Entre o Chrome atualizar a extensão e a Ponte nova responder, passam o envio e a troca, que levou de 0,11 a 0,44 s no Experimento 3.
  - Enquanto a extensão é velha, a Ponte também é. As duas continuam casadas.
  - Isso ataca de frente o risco "uma Ponte velha com uma extensão nova quebra o contrato" da tabela do mapa, e simplifica [#1128 (as versões casadas)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1128).
- **Um conserto só da Ponte espera a loja.**
  - A revisão da Chrome Web Store leva "within a few days, but it can take up to a few weeks" (docs da Chrome Web Store, "Review process"). Hoje um conserto da Conexão sai pelo AnkiWeb logo depois do commit verde (`.github/workflows/publicar-no-ankiweb.yml:3-9`).
  - Se essa espera for inaceitável para a Ponte, a via 3 entra como reserva, com a mesma conferência e a mesma troca.
- **Sem o Chrome aberto, a Ponte não se atualiza.** Mas sem o Chrome ninguém chama a Ponte. Ela só precisa estar em dia com a extensão que a chama.

## A loja e o código remoto

Lido em 2026-12-15:

- **A extensão não roda o código da Ponte.** Ela só entrega um arquivo que já vem no pacote dela, revisado pela loja.
  - A regra do Manifest V3 sobre código remoto trata de "Execution of logic from a remote source" dentro da extensão.
  - As frases "Require a local executable, other than the Chrome runtime, to run" e "Download or execute scripts dynamically outside a sandboxed environment" ficam na seção de Chrome Apps. Ela diz: "The guidelines in this section apply only to Chrome Apps".
  - A leitura não achou regra contra entregar a um programa local um arquivo do próprio pacote. **Não é uma resposta da loja** (**não provado**).
- **A volta pela loja contradiz "nunca voltar de versão".** A loja tem "Rollback to a previous version". Uma extensão que volta traz uma Ponte mais velha, e a Ponte recusa voltar de versão ([parte 5](5-conferir-o-que-chegou.md)). Então a volta da loja não desfaz uma Ponte ruim. O conserto de uma Ponte ruim é uma versão nova, ou a volta local da [parte 6](6-trocar-os-arquivos-e-voltar.md).
- **A loja tem uma proteção a mais.** São os "Verified CRX Uploads": "all updates to your extension package must be signed with a key you provide. This can prevent malicious updates if your developer account is compromised" (docs da Chrome Web Store, "Update your Chrome Web Store item").

## O que a via 4 pede

- **De segurança:**
  - o canal pareado (HMAC), para que uma página da web ou outro programa não empurre um pacote;
  - a assinatura nossa, conferida pela Ponte ([parte 5](5-conferir-o-que-chegou.md)). Sem ela, quem toma a conta da loja ganha código rodando fora do navegador em todos os computadores.
- **De código:**
  - **na extensão:** a comparação de versões no início e no `onInstalled`, e o envio do pacote. O pacote já está lá;
  - **na Ponte:** uma rota que recebe o pacote, confere e troca;
  - **no CI:** a assinatura do pacote no passo que já gera o `.ankiaddon` no merge (`complemento/versao_no_merge.py`), para a extensão levar o pacote e a assinatura.
