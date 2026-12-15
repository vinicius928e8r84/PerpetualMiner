# Apêndice: os experimentos

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

## O ambiente

- **A máquina e as ferramentas:** a VPS (Linux 6.8, x86_64), Python **3.9.25** e **3.13.18**, e OpenSSL 3.0.13.
- **Os scripts ficaram fora do repo.** Os arquivos baixados também, cada um na sua pasta. Todo Python rodou com `-I`.
- **Os dados:** nenhum dado do dono. A "Ponte" é falsa: um servidor que só responde `GET /health` com `{"ok": true, "versao": …}`. A chave de assinatura foi criada só para o teste e não é usada em nada.
- **O único arquivo real** é o `conexao/perpetualminer.ankiaddon` do lançamento público `extensao/v5.0.9`:
  - o zip `perpetualminer-5.0.9.zip` tem 642.748 bytes, e o `sha256` dele confere com o `digest` da API do GitHub;
  - o `.ankiaddon` tem 194.351 bytes e `sha256` `c70d470576247b3c7c5e6288a88ed6b3b37c817b1b933a6e774e43332e4ebd4f`.

## Experimento 1: Ed25519 só com a biblioteca padrão

**Como foi feito:**

1. **O código.** As linhas da seção 6 do RFC 8032 foram copiadas sem mudança para um módulo.
2. **A chave e a assinatura.** A chave de teste veio de `openssl genpkey -algorithm ed25519`, e a assinatura do `.ankiaddon` de `openssl pkeyutl -sign -rawin`.
3. **A medição.** O script confere três coisas e mede o tempo de `verify` com `time.perf_counter`:
   - o vetor 1 da seção 7.1 (mensagem vazia);
   - o `.ankiaddon` com a assinatura;
   - o mesmo arquivo com o bit 0 do byte 1.000 trocado.

**O que deu:**

- **O vetor 1:** `True`.
- **O `.ankiaddon`:** `True`, com estes tempos em sete rodadas por Python:
  - 3.9.25: 9, 9, 10, 11, 13, 14 e 15 ms;
  - 3.13.18: 8, 9, 9, 9, 10, 11 e 20 ms.
- **O bit trocado:** `False`.
- **Os módulos disponíveis.** `pkgutil.iter_modules()` nos dois Pythons não acha nenhum módulo com `ed25519`, `nacl`, `crypto`, `rsa`, `ecdsa` ou `sign` no nome, fora o `signal`. `hashlib.algorithms_available` não tem `ed25519`.

## Experimento 2: o que um processo Python prende na pasta que importou

**Como foi feito:** uma pasta `versoes/1.0.0/ponte/` com dois módulos (`__init__.py` importa `rotas.py`). Um processo põe `versoes/1.0.0` no `sys.path`, importa `ponte` e espera. Com o processo vivo, conta-se:

- quantos itens de `/proc/<pid>/fd` apontam para `versoes/`;
- quantas linhas de `/proc/<pid>/maps` apontam para lá.

Isso rodou com a pasta de trabalho fora da versão (`neutra/`) e dentro dela.

**O que deu:**

- **Os arquivos e mapeamentos:** **0 arquivos abertos e 0 mapeamentos** nos quatro casos (dois Pythons × duas pastas de trabalho).
- **A pasta de trabalho:** com ela dentro, o `/proc/<pid>/cwd` aponta para a pasta da versão. É o que no Windows prende a pasta (W1b).
- **O `__pycache__`:** o Python gravou `ponte/__pycache__/*.cpython-39.pyc` e `*.cpython-313.pyc` **dentro da pasta da versão**. Ela tem de ser gravável pelo usuário, ou os `.pyc` simplesmente não são gravados.

## Experimento 3: conferir, desempacotar, subir e voltar

**Como foi feito:**

- **A pasta da Ponte de teste:**
  - `atual.json`, com `{"versao": "1.0.0", "recusadas": []}`;
  - `neutra/`, a pasta de trabalho;
  - `versoes/1.0.0/`, com a Ponte falsa.
- **Os pacotes.** São zips com a Ponte falsa e um arquivo `VERSAO`:
  - o `1.0.1` é bom;
  - o `1.0.2` traz um arquivo `RUIM`, que faz a Ponte falsa sair antes de ouvir a porta.
- **A assinatura.** Cada pacote foi assinado com a chave de teste.
- **O script de troca, em ordem:**
  1. confere o `sha256` esperado, e depois a assinatura com o código do Experimento 1;
  2. recusa a versão se ela está em `recusadas`;
  3. desempacota em `versoes/<v>.parcial/`, conferindo com `realpath` que cada caminho fica dentro da pasta, e faz `os.replace` para `versoes/<v>/`;
  4. grava `atual.json` com arquivo provisório e `os.replace`;
  5. sobe a candidata com a pasta de trabalho em `neutra/` e espera o `/health` com a versão dela por até 5 s;
  6. se ela não responde, encerra a candidata, põe a versão em `recusadas`, volta o `atual.json` e sobe a anterior.
- **O limite do protótipo.** A Ponte velha não está rodando durante a troca: o protótipo começa no ponto em que ela já saiu.

**O que deu,** em três rodadas. Duas delas foram uma no 3.9.25 e outra no 3.13.18:

| Caso | Resultado |
|---|---|
| 1. Pacote bom (`1.0.1`) | `TROCOU para 1.0.1` em 0,11 s, 0,24 s e 0,44 s; `atual.json` com `versao` 1.0.1 e `anterior` 1.0.0 |
| 2. Pacote que não sobe (`1.0.2`) | `VOLTOU para 1.0.1`; a anterior responde; total de 5,15 s, 5,27 s e 5,77 s; `recusadas: ["1.0.2"]` |
| 3. O mesmo pacote ruim de novo | `RECUSADO: versão já recusada antes` |
| 4. O pacote bom com um byte a mais, e o `sha256` recalculado sobre ele | `RECUSADO: assinatura não confere` |
| 5. O pacote bom com um `sha256` errado | `RECUSADO: sha256 não confere` |

**O que ficou:** a pasta `versoes/1.0.2/` da versão recusada continua no disco. No desenho da [parte 6](6-trocar-os-arquivos-e-voltar.md), ela sai na subida seguinte.

## Experimento 4: o roteiro do Windows rodado na VPS

O script é o do [roteiro W](7-nao-provado-e-roteiro-do-windows.md#o-roteiro-w-para-o-chief-no-windows), rodado na VPS com os dois Pythons. Nos dois, deu o mesmo:

- **W1a, W1b e W1c:** `renomear` e `apagar` dão `ok`, mesmo com a pasta de trabalho dentro da versão ou um log aberto lá. É o POSIX: o `unlink` só adia a remoção do conteúdo.
- **W1d:** sobrescrever o `rotas.py` já importado com `os.replace` dá `ok`.
- **W2:** a nova ouviu na porta **0,0 s** depois de a velha sair. As duas ligam `SO_REUSEADDR` fora do Windows, como `complemento/servidor.py:210`.
- **W3:** `true`. A neta, lançada com `start_new_session=True`, seguiu viva depois que a mãe saiu.
- **A limpeza:** `pasta temporária removida: true`.

**A variante sem `SO_REUSEADDR`.** É a mesma coisa sem a opção nas duas Pontes falsas, rodada duas vezes (a segunda no Python 3.13.18).

- A primeira tentativa deu `OSError: [Errno 98] Address already in use`.
- A porta só voltou depois de 63,2 s numa rodada e 64,0 s em outra, tentando a cada 1 s.
- A velha fecha a conexão primeiro, então quem fica com a conexão em espera é ela, na porta que a nova quer.
