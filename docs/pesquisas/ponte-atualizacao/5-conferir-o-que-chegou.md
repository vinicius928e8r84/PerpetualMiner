# 5. Conferir o que chegou

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

## Três níveis

1. **Inteiro.** O `sha256` do pacote confere com o esperado. Isso pega download truncado ou corrompido. Na via 3, o esperado é o `digest` da API do GitHub.
2. **Pelo canal certo.** O pacote veio de onde devia:
   - HTTPS só para os hosts da via ([parte 3](3-um-lancamento-no-github.md));
   - ou o canal pareado da extensão ([parte 4](4-a-extensao-entrega-a-ponte.md));
   - ou a pasta do complemento que o próprio Anki instalou ([parte 1](1-pelo-complemento-quando-o-anki-abre.md)).

   Esse é o nível de hoje: quem domina o canal (a senha do AnkiWeb no CI, uma credencial de escrita no GitHub, a conta da loja) entrega código a todos.
3. **Assinado por nós.** Uma assinatura Ed25519 sobre o pacote, conferida com a chave pública que a Ponte traz. Assim, dominar o canal não basta: é preciso também a chave privada. No Experimento 3, caso 4, um pacote alterado com o `sha256` recalculado passou no nível 1 e caiu no 3.

**Recomendado:** o nível 3 nas vias 3 e 4, que trazem código de fora para um processo que roda sempre. Na via 1, o nível 2 basta. O que está em `addons21/<id>/` já roda dentro do Anki com o mesmo poder.

## Ed25519 só com a biblioteca padrão

- **A biblioteca padrão não tem assinatura.**
  - O capítulo "Cryptographic Services" do Python lista só `hashlib`, `hmac` e `secrets` (docs.python.org/3, na versão 3.15.3).
  - No Python 3.9.25 e no 3.13.18, o único módulo com `ed25519`, `nacl`, `crypto`, `rsa`, `ecdsa` ou `sign` no nome é o `signal`, e o `hashlib` não tem `ed25519` (Experimento 1).
- **O Python do Anki também não.** As dependências do Anki 26.11 não trazem biblioteca de assinatura (`qt/pyproject.toml`, `pylib/pyproject.toml`; nenhum `cryptography`, `pynacl` ou `pyopenssl` no `uv.lock`). O complemento é "standard library only" (`AGENTS.md`; [ADR 0050](../../adr/0050-the-engine-runs-inside-anki-on-the-standard-library-only.md)).
- **O RFC 8032 traz uma implementação de referência em Python puro** (seção 6, "Ed25519 Python Illustration"). No Experimento 1:
  - ela conferiu o vetor 1 da seção 7.1;
  - conferiu o `.ankiaddon` de 194.351 bytes, assinado com o `openssl` 3.0.13, em **8 a 20 ms** (sete rodadas no Python 3.9.25 e sete no 3.13.18);
  - recusou o mesmo arquivo com um bit trocado.
- **Ela não pode entrar como está.**
  - O RFC avisa: "this code is not intended for production as it is not proven to be correct for all inputs, nor does it protect against side-channel attacks".
  - O canal lateral não pesa aqui, porque conferir não usa segredo.
  - A correção pesa. A função `verify` tem `Exception("Bad signature length")` sem `raise` (RFC 8032, p. 23), então uma assinatura de tamanho errado não é recusada ali.
  - O código entraria corrigido, com os vetores da seção 7.1 e casos de assinatura e chave malformadas nos testes.

## O que a Ponte recusa, além da assinatura

- **Versão igual ou mais velha que a dela.** Senão, alguém repete um pacote antigo, assinado e com defeito conhecido.
- **Versão que ela já recusou.** É a que não subiu na [troca](6-trocar-os-arquivos-e-voltar.md). Isso evita um laço de trocas.
- **Zip com um caminho para fora da pasta.** O Anki só pula esses arquivos e segue (`qt/aqt/addons.py:516-519`). A Ponte deve recusar o pacote inteiro. No Experimento 3, a extração conferiu cada caminho com `realpath`.
- **Pacote maior que um limite.** O `.ankiaddon` de hoje tem 194.351 bytes.
- **Um manifesto que pede outro Python ou outro Anki.** Isso depende de [#1120 (o Python da Ponte)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1120).

## Onde fica a chave privada: decisão do dono

A recomendação é a opção (a).

- **(a) Num segredo do ambiente `publicacao`**, onde já estão `ANKIWEB_USUARIO` e `ANKIWEB_SENHA` (`.github/workflows/publicar-no-ankiweb.yml:27,59-60`).
  - Pela doc do GitHub, "Secrets stored in an environment are only available to workflow jobs that reference the environment". Com revisores obrigatórios, só depois da aprovação.
  - A publicação segue automática.
  - Uma credencial de escrita no repo, sozinha, não assina.
  - O limite: a doc avisa que, em runners próprios, "Environment secrets should be treated with the same level of security as repository and organization secrets". O repo escolhe o runner por `vars.CI_RUNS_ON`.
- **(b) Fora do GitHub, com o dono.** Cada versão da Ponte é assinada à mão. É mais forte, mas tira a publicação automática.

Nenhuma das duas custa dinheiro. Ed25519 não é um certificado de assinatura de código do sistema, então não muda a decisão 2 do mapa ("nada para assinar, US$ 0"). Isso é leitura desta pesquisa; quem confirma é o dono.
