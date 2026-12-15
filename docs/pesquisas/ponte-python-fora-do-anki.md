# Com que Python a Ponte roda fora do Anki, no Mac e no Windows

Pesquisa do ticket [Pesquisa: com que Python a Ponte roda fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1120), do [Mapa: a Ponte, a Conexão com o Anki fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1118). Só pesquisa: nada foi implementado.

"Ponte" é um nome provisório: a opção C do ticket "Conexão com o Anki fechado", com o nome definitivo a sair do [Grilling: o nome da Ponte e o lugar dela no glossário](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1131).

Tudo foi lido em **2026-12-15**, e cada afirmação traz a fonte na parte onde aparece. A lista completa está em [fontes.md](ponte-python-fora-do-anki/fontes.md). As versões lidas foram estas:

- o repositório, `origin/main`, commit `210573a0`, de 2026-12-15;
- o Anki, nas tags 2.1.50 (`26d40c3a`), 2.1.64 (`581f82c5`), 25.02 (`038d85b1`), 25.07 (`2594dcb2`), 25.09 (`539054c3`), 25.09.4 (`d52ca669`), 26.05 (`e64c6b1a`), 26.08 (`666c2c64`), 26.09 (`e62e7739`), 26.09.4 (`c06370ff`), 26.09.5 (`c2d0ab09`) e **26.11** (`3bd44804`, de 2026-12-09), mais os instaladores de Mac e de Windows de várias delas;
- o Anki no `main` de 2026-12-14, commit `90581f54f`, por causa do PR 5859 do Anki, que muda o Python que o Anki traz;
- o Python **3.14.11** e o **3.13.17** do python.org (o embutível do Windows e o pacote do Mac), o **3.14.11** da python-build-standalone (release `20261211`) e o Python 3.12.3 da VPS;
- a biblioteca `anki` **26.11**, o Pillow **13.0.0** e o PyInstaller **6.22.3**;
- o SQLite 3.45.1, 3.50.4 e 3.55.0 (cada Python traz um).

Os experimentos rodaram na VPS (Linux): abriram e leram os instaladores do Anki sem rodar nada deles, e rodaram a biblioteca `anki`, o Pillow, os Pythons portáteis e o PyInstaller ([apêndice](ponte-python-fora-do-anki/apendice-os-experimentos.md)). Nenhum dado do dono foi usado. O Mac e o PC com Windows não foram usados. O que só eles provam está marcado **não provado**. O Mac fica para a [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132), e o Windows tem um [roteiro para o chief](ponte-python-fora-do-anki/6-nao-provado-e-roteiro-do-windows.md), com a [Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133) como o lugar da prova real.

## Resposta curta

1. **O Anki não traz um Python que a Ponte possa chamar em todas as versões.** Do 2.1.50 ao 25.02 (PyOxidizer), o Python mora dentro do executável do Anki e não existe à parte. O lançador (25.07 a 25.09.4) deixa um `.venv` em `AnkiProgramFiles`. O Briefcase (26.05 em diante) não traz `python.exe` no Windows; no Mac, traz um `python3.13` só da 26.09.4 à 26.11, por acidente. A próxima versão deve trazer um de propósito nos dois (inferência) ([parte 1](ponte-python-fora-do-anki/1-o-python-que-o-anki-traz.md)).
2. **O caminho muda a cada atualização do Anki, e no Windows rodar de dentro da pasta do Anki prende arquivos dela.** A passagem do lançador para o 26.x apaga o `AnkiProgramFiles` no Windows; no Mac, ele fica como sobra. Um Python da Ponte, numa pasta dela, tem um caminho que só nós mudamos, e o item de login o grava uma vez ([parte 2](ponte-python-fora-do-anki/2-o-caminho-depois-de-atualizar-o-anki.md)).
3. **A biblioteca `anki` roda fora do Anki, sem `aqt` nem PyQt.** Ela é `cp310-abi3`, abre uma coleção de rascunho própria da Ponte e desenha a prévia. O Pillow faz a imagem. Não precisa de `venv`: uma pasta com os pacotes abertos e `python -I -S` bastam (provado no Linux). A biblioteca **nunca abre a coleção da pessoa**; essa leitura segue a regra da [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122), pelo `sqlite3`, com a colação `unicase` registrada em toda conexão ([parte 3](ponte-python-fora-do-anki/3-a-biblioteca-anki-fora-do-anki.md)).
4. **Dos três substitutos, o Python do sistema não serve em nenhum dos dois sistemas** (o Windows não tem um, e o do Mac é da Apple e só existe com as ferramentas de desenvolvedor). **O executável congelado é a pior escolha no Windows**: o Controle Inteligente de Aplicativos o barra sem exceção por app, e a montagem pede uma máquina de cada sistema. **Um Python nosso, numa pasta, é o que sobra** ([parte 4](ponte-python-fora-do-anki/4-as-tres-alternativas.md)).
5. **A recomendação: a Ponte traz o próprio Python numa pasta dela, com os pacotes `anki` e Pillow abertos ao lado. Sem instalação, sem `venv`, sem `pip`, rodando com `-I -S`.** No Windows, o embutível do python.org, assinado pela Python Software Foundation (a mesma base do Anki 26.11). No Mac, a python-build-standalone aparada, com o executável renomeado para o nome da Ponte. Com o Python 3.14 ([parte 5](ponte-python-fora-do-anki/5-recomendacao-e-riscos.md)).
6. **O peso:** 30.552.179 bytes (Windows x64) e 32.459.957 bytes (Mac arm64) num zip, cada um com a biblioteca e o Pillow. Os dois juntos, 63 MB; os quatro sistemas, perto de 120 MB (estimativa). A [Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124) quer que, por padrão, a Ponte não baixe nada da internet; levar tudo no pacote cumpre isso, e baixar só o do sistema abre uma exceção ([parte 4](ponte-python-fora-do-anki/4-as-tres-alternativas.md#a-entrega-o-peso-no-pacote)).
7. **O risco maior é do Windows, e está não provado.** Os 13 `.pyd` que vêm do PyPI (9 com o mínimo de nativos) não têm assinatura, e o Controle Inteligente de Aplicativos pode barrá-los. O `pythonw.exe` é assinado, e o `.py` não é conferido, mas a pesquisa dos avisos (a [Pesquisa: o que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1121)) não prova que o `.pyd` passe. O roteiro do Windows mede isso ([parte 6](ponte-python-fora-do-anki/6-nao-provado-e-roteiro-do-windows.md)). Se bloquear: assinar, cortar os nativos ao mínimo, ou copiar o `_rsbridge.pyd` assinado do Anki 26.11 (frágil).

### O que o dono decide

1. **A versão do Python:** 3.14 (recomendada, rodada aqui) ou 3.15 (um ano a mais de binários, a rodar de novo).
2. **O peso no pacote:** levar os quatro sistemas (perto de 120 MB) ou baixar só o do sistema, com `sha256` fixo.
3. **Se o roteiro do Windows mostrar bloqueio pelo Controle Inteligente:** assinar os `.pyd` (custo na pesquisa dos avisos) ou cortar ao mínimo e aceitar o risco.
4. **O nome no painel do Mac:** o executável renomeado (R$ 0), o Python do Anki onde existir (reserva, só no Mac) ou o Developer ID (R$ 571,09 por ano, nome legal do dono).

### O risco de cada opção, em uma tabela

| Opção | Sobe do 2.1.50 ao 26.x? | Windows | Mac | Risco principal |
|---|---|---|---|---|
| **A. Um Python nosso** (recomendada) | sim | embutível assinado pela PSF; os `.pyd` do PyPI, sem assinatura | PBS ad hoc, aparada; o nome é o que escolhermos | o Controle Inteligente barrar os `.pyd` (não provado); a quarentena no Mac, se a Ponte chegar por download do navegador; o peso e a manutenção do Python passam a ser nossos |
| **B. Um executável congelado** | sim | `.exe` nosso sem assinatura: barrado pelo Controle Inteligente | ad hoc, refeito pelo PyInstaller | uma máquina de cada sistema a cada versão; falso positivo de antivírus; caminhos da biblioteca que só quebram no congelado |
| **C. O Python do sistema** | só onde a pessoa tem um 3.10 ou mais novo | não existe | só com as ferramentas de desenvolvedor; versão da Apple | a Ponte não sobe para a maioria |
| **D. O Python do Anki** (reserva) | não | nenhuma versão lançada traz `python.exe`; prende arquivos do Anki | só da 26.09.4 em diante | o caminho muda a cada versão; só serve como reserva no Mac, pelo nome "Anki" no painel |

## As partes

- [1. O Python que o Anki traz, versão a versão](ponte-python-fora-do-anki/1-o-python-que-o-anki-traz.md)
- [2. O caminho muda quando o Anki atualiza? E como a Ponte acha o Python no próximo login](ponte-python-fora-do-anki/2-o-caminho-depois-de-atualizar-o-anki.md)
- [3. A biblioteca `anki` e o PyQt fora do Anki: ler e desenhar a prévia](ponte-python-fora-do-anki/3-a-biblioteca-anki-fora-do-anki.md)
- [4. As três alternativas: um Python nosso, um executável congelado ou o Python do sistema](ponte-python-fora-do-anki/4-as-tres-alternativas.md)
- [5. A recomendação e o risco de cada opção](ponte-python-fora-do-anki/5-recomendacao-e-riscos.md)
- [6. Não provado, e o roteiro do Windows (para o chief)](ponte-python-fora-do-anki/6-nao-provado-e-roteiro-do-windows.md)
- [Apêndice: os experimentos](ponte-python-fora-do-anki/apendice-os-experimentos.md)
- [Fontes](ponte-python-fora-do-anki/fontes.md)
