# Como a Ponte se atualiza sozinha sem o Anki abrir

Pesquisa do ticket [Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124), do [Mapa: a Ponte, a Conexão com o Anki fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1118). Só pesquisa: nada foi implementado. "Ponte" é o nome provisório do mapa.

Tudo foi lido em **2026-12-15**. As versões lidas foram estas:

- o repo: `origin/main` no commit `210573a0`;
- o Anki **26.11**: tag `26.11`, commit `3bd44804`, de 2026-12-09, a última tag no dia da leitura;
- o CPython **3.9.25** e **3.13.18** (tags `v3.9.25` e `v3.13.18`), as duas versões de Python do complemento;
- o Chromium: `main`, commit `4008c126`, de 2026-12-15;
- as páginas do AnkiWeb, do GitHub, da Chrome Web Store, da Microsoft, da Apple e do Python, e os RFCs, na [lista de fontes](ponte-atualizacao/fontes.md).

Os experimentos rodaram na VPS (Linux), com Python 3.9.25 e 3.13.18 e uma "Ponte" falsa que só responde `/health`. Nenhum dado do dono foi usado. O Mac e o PC com Windows não foram usados. O que só eles provam está marcado **não provado**, e o Windows tem um [roteiro para o chief](ponte-atualizacao/7-nao-provado-e-roteiro-do-windows.md). Os experimentos estão no [apêndice](ponte-atualizacao/apendice-os-experimentos.md).

## Resposta curta

**A recomendação:** por padrão, a Ponte não baixa nada da internet. Ela recebe a versão nova por duas vias, e as duas terminam na mesma troca segura.

- **A extensão entrega a Ponte que ela mesma traz.** Esta é a via 4. Ela não estava no ticket; a leitura do repo a mostrou.
- **O complemento entrega a Ponte sempre que o Anki abre.** Esta é a via 1.

O lançamento no GitHub (via 3) funciona hoje. Ele fica de reserva para quando um conserto da Ponte não puder esperar a revisão da Chrome Web Store. O AnkiWeb fora do Anki (via 2) fica fora.

1. **Via 1, o complemento atualiza a Ponte quando o Anki abre: não chega a tempo sozinha.** O motivo está na [parte 1](ponte-atualizacao/1-pelo-complemento-quando-o-anki-abre.md).
   - A Conexão com o Anki só consulta o AnkiWeb 20 s depois de o Anki subir, e depois a cada 6 h.
   - A versão nova só vale na abertura seguinte.
   - A Ponte fecha o Anki logo depois de gravar. Com isso, o Anki aberto pela Ponte pode nunca chegar à consulta.
   - Se ele fechar no meio da instalação, a linha de execução que instala é cortada. O resultado pode ser um complemento instalado pela metade (lido, **não provado**).
   - **Uma Ponte velha pode ficar no ar sem limite**: até a pessoa abrir o Anki por tempo bastante.
   - Mesmo assim, a via 1 fica como segunda via. Ela é de graça, já que o complemento traz a Ponte para a primeira instalação. E a confiança é a mesma de hoje.
2. **Via 2, baixar o `.ankiaddon` do AnkiWeb fora do Anki: os termos não deixam.** O detalhe está na [parte 2](ponte-atualizacao/2-baixar-do-ankiweb-fora-do-anki.md).
   - Os termos do AnkiWeb liberam o acesso pelo navegador e pelos clientes aprovados (Anki, AnkiMobile, AnkiDroid e AnkiUniversal). Eles dizem que o AnkiWeb "does not currently allow access from browser extensions or other third-party clients". A Ponte é um cliente de terceiros.
   - O AnkiWeb não expõe hash nenhum do arquivo, e o Anki não confere nada além do zip e do `manifest.json`.
3. **Via 3, um lançamento no GitHub: funciona, mas pede código e uma chave de assinatura.** O detalhe está na [parte 3](ponte-atualizacao/3-um-lancamento-no-github.md).
   - A API dá o `sha256` de cada arquivo de um lançamento. A Ponte pode consultar de 6 em 6 h, bem abaixo do limite de 60 pedidos por hora por IP.
   - Uma Ponte velha fica no ar no máximo um intervalo de consulta depois do lançamento, com o computador ligado.
   - O `sha256` só prova que o arquivo chegou inteiro. Quem consegue criar um lançamento também cria o `sha256` dele.
   - Provar a origem pede uma assinatura nossa.
4. **Via 4, a extensão entrega à Ponte a Ponte que ela traz: as versões ficam casadas de nascença.** O detalhe está na [parte 4](ponte-atualizacao/4-a-extensao-entrega-a-ponte.md).
   - O pacote da extensão já leva `conexao/perpetualminer.ankiaddon`. O `perpetualminer-5.0.9.zip` leva a Conexão 0.4.58, a mesma da `main`.
   - O Chrome procura atualização da extensão de 5 em 5 h. A extensão nova sabe que foi atualizada (`runtime.onInstalled`, motivo `update`).
   - A extensão manda a Ponte pelo canal pareado, e a Ponte confere a assinatura antes de trocar.
   - A Ponte nunca fica atrás da extensão que fala com ela, e não abre um canal novo para a internet.
   - O custo: um conserto só da Ponte espera a revisão da loja, que leva "a few days" e pode levar "a few weeks".
5. **Conferir o que chegou: o `sha256` é o mínimo, e uma assinatura Ed25519 nossa é o recomendado.** O detalhe está na [parte 5](ponte-atualizacao/5-conferir-o-que-chegou.md).
   - Nem a biblioteca padrão do Python nem o Python do Anki 26.11 trazem assinatura de chave pública.
   - O código de referência do RFC 8032, em Python puro, conferiu o `.ankiaddon` de 194.351 bytes em 8 a 20 ms, em sete rodadas no Python 3.9 e sete no 3.13. Ele recusou o arquivo com um bit trocado.
   - O próprio RFC diz que esse código não é para produção. A função `verify` dele tem um `Exception(...)` sem `raise`, então teria de ser corrigida e provada com os vetores do RFC.
   - A Ponte também recusa:
     - versão mais velha que a dela;
     - versão já recusada;
     - zip com caminho para fora da pasta.
   - Onde fica a chave privada é decisão do dono.
6. **A troca e a volta (o `WinError 32`): nunca trocar os arquivos da versão que está rodando.** O detalhe está na [parte 6](ponte-atualizacao/6-trocar-os-arquivos-e-voltar.md).
   - **Uma pasta por versão.** Cada versão vai para uma pasta própria, e um ponteiro `atual.json` é gravado com `os.replace`.
   - **O que prende a pasta.** O Python fecha o `.py` depois de importar. Na VPS, um processo com o pacote importado não tinha nenhum arquivo aberto nem mapeado na pasta da versão. No Windows, a pasta fica presa por outras coisas:
     - a pasta de trabalho do processo, como no `WinError 32` da [ADR 0019](../adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md) e do #539;
     - os arquivos que a Ponte abre, como o log do #502.
   - **A regra.** A pasta de trabalho, o log e os dados moram fora das pastas de versão.
   - **Por que não sobrescrever.** Sobrescrever a pasta viva também é ruim fora do Windows. O complemento importa módulos seus no meio do caminho (`motor_do_envio.py:8`), e o processo velho carregaria código novo.
   - **Quem sobe a nova.** O item de login não reinicia um processo que sai. Então a Ponte velha lança a nova e sai.
   - **A volta.** A nova tem de responder `/health` com a versão dela em 5 s. Senão, o ponteiro volta, a versão fica marcada como recusada e a anterior sobe de novo. No experimento, a troca levou de 0,11 a 0,44 s, e a volta de 5,15 a 5,77 s.
   - **A porta 8766.** A porta passa da velha para a nova. No Linux, isso só é imediato com `SO_REUSEADDR` nas duas, como o servidor da Conexão já faz fora do Windows; sem ele, levou cerca de 1 min (63 e 64 s em duas rodadas). No Windows, o servidor não liga essa opção, e o tempo está **não provado**.

O que cada via pede de segurança e de código está na [tabela da parte 8](ponte-atualizacao/8-o-que-cada-via-pede.md).

## As partes

- [1. Via 1: o complemento atualiza a Ponte quando o Anki abre](ponte-atualizacao/1-pelo-complemento-quando-o-anki-abre.md)
- [2. Via 2: baixar o `.ankiaddon` do AnkiWeb fora do Anki](ponte-atualizacao/2-baixar-do-ankiweb-fora-do-anki.md)
- [3. Via 3: um lançamento no GitHub](ponte-atualizacao/3-um-lancamento-no-github.md)
- [4. Via 4: a extensão entrega a Ponte que ela traz](ponte-atualizacao/4-a-extensao-entrega-a-ponte.md)
- [5. Conferir o que chegou](ponte-atualizacao/5-conferir-o-que-chegou.md)
- [6. Trocar os arquivos de uma Ponte viva, e voltar se a nova não sobe](ponte-atualizacao/6-trocar-os-arquivos-e-voltar.md)
- [7. Não provado, e o roteiro do Windows (para o chief)](ponte-atualizacao/7-nao-provado-e-roteiro-do-windows.md)
- [8. O que cada via pede](ponte-atualizacao/8-o-que-cada-via-pede.md)
- [Fontes (todas lidas em 2026-12-15)](ponte-atualizacao/fontes.md)
- [Apêndice: os experimentos](ponte-atualizacao/apendice-os-experimentos.md)
