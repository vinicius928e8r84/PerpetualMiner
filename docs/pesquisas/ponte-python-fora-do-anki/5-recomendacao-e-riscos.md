# 5. A recomendação e o risco de cada opção

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

## A recomendação

**A Ponte traz o próprio Python numa pasta dela, com os pacotes `anki` e Pillow abertos ao lado. Não há instalação, `venv` nem `pip`, e ela roda com `-I -S`:**

- **no Windows, o Python embutível do python.org.** É assinado pela Python Software Foundation e é a mesma base do Anki 26.11;
- **no Mac, a python-build-standalone (PBS),** aparada e com o executável renomeado para o nome da Ponte;
- **com o Python 3.14.**

Por quê:

1. **Ela não depende do Anki que a pessoa tem.** Funciona igual do 2.1.50 ao 26.11 e na próxima versão, no lançador ou no Briefcase ([parte 1](1-o-python-que-o-anki-traz.md)).
2. **O caminho é nosso.** O item de login aponta para ele uma vez, e nenhuma atualização do Anki o muda ou o prende ([parte 2](2-o-caminho-depois-de-atualizar-o-anki.md)).
3. **Ela foi montada e rodada aqui, sem máquina de cada sistema.** A prévia e a imagem rodaram no Linux com a mesma receita: uma pasta, `-I -S` e os pacotes abertos ([parte 3](3-a-biblioteca-anki-fora-do-anki.md)). Para o Mac e o Windows, só se abrem arquivos.
4. **No Windows, ela não traz um `.exe` nosso.** O executável é o `pythonw.exe` assinado pela Python Software Foundation, que a [Pesquisa: o que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1121) aponta como o caminho de R$ 0 no Windows.
5. **No Mac, ela não pede dinheiro para rodar.** A PBS é ad hoc, como o PyInstaller seria, e o nome no painel é o que escolhermos (inferência, [parte 4](4-as-tres-alternativas.md)). O Developer ID fica como escolha de nome, não como condição.

### O Python 3.14, e não o 3.13 nem o 3.15

| | 3.13 | **3.14** | 3.15 |
|---|---|---|---|
| fase, na página de versões do Python | `security` | `bugfix` | `bugfix` |
| fim do suporte | 2029-10 | 2030-10 | 2031-10 |
| instaladores e embutível do python.org | **acabaram**: o 3.13.17 (2026-10-21) saiu *"exceptionally with binary installers"*, e o 3.13.18 só em código-fonte (PEP 719) | sim, até dois anos depois de 2025-10-07 (inferência pela regra abaixo) | sim, até dois anos depois de 2026-10-09 (idem) |
| os 13 pacotes e o Pillow 13.0.0 para Windows x64 e Mac arm64 | sim | sim | sim (nomes conferidos no PyPI) |
| rodado aqui | sim (`venv`, PyInstaller) | **sim** (PBS, `-I -S`, mínimo de nativos, poda) | não |

- **A regra** está na página de versões do Python: na fase `security`, *"only security fixes are accepted and no more binaries are released"*. A fase começa *"after two years"* do lançamento (18 meses antes do 3.13).
- **O que muda com a idade da versão.**
  - No Windows, ficar no 3.13 é ficar no 3.13.17 para sempre.
  - Com o 3.14, os binários do python.org param por volta de 2027-10 (inferência pela regra).
  - Depois disso, a Ponte troca de versão do Python pelo mesmo caminho em que troca de versão ([Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124): uma pasta por versão e um ponteiro).
  - No Mac, a PBS tem o 3.13.18 ([parte 3](3-a-biblioteca-anki-fora-do-anki.md), tabela do SQLite), que o python.org só deu em código-fonte.
- **O 3.15 ganha um ano a mais de binários,** mas nada foi rodado com ele aqui. Se o dono preferir o 3.15, os experimentos da [parte 3](3-a-biblioteca-anki-fora-do-anki.md) precisam rodar de novo.
- **O 3.13 só faz sentido para casar com o Anki.** A Ponte não divide arquivos com o Anki, então casar não traz nada.

## O risco de cada opção

### A. Um Python nosso (a recomendada)

| Risco | Quanto pesa | O que fazer |
|---|---|---|
| **Windows: o Controle Inteligente de Aplicativos barra os `.pyd` sem assinatura** (13 com o Pillow; 9 com o mínimo de nativos) | a Ponte não sobe nas máquinas com o Controle ligado. **Não provado**; a pesquisa dos avisos tira a inferência do caso do próprio Anki ([parte 4](4-as-tres-alternativas.md)) | rodar o roteiro do Windows com o Controle ligado, se o PC do chief o tiver. Se o bloqueio se confirmar: (a) assinar os nossos `.pyd`, que pede o certificado da [parte 6 da pesquisa dos avisos](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/6-assinaturas-e-precos.md); (b) cortar os nativos ao mínimo; (c) copiar o `_rsbridge.pyd` assinado do Anki 26.11, que é frágil |
| **o peso** | 30,6 MB (Windows x64) e 32,5 MB (Mac arm64) por sistema, num zip. Perto de 120 MB se o pacote levar os quatro sistemas. Hoje a extensão tem 642.748 bytes | decidir entre levar tudo no pacote ou baixar só o do sistema na primeira instalação, com `sha256` fixo. Baixar contraria a recomendação da Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir ("por padrão, a Ponte não baixa nada da internet"). Fica para o dono |
| **as correções de segurança do Python, do SQLite e do Pillow passam a ser nossas** | uma falha nelas pede uma Ponte nova | usar o caminho de atualização da Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir. Trocar de 3.14 para 3.15 antes de 2027-10 |
| **Mac: quarentena** | se a PBS chegar por um download do navegador, ela fica bloqueada até **Open Anyway**: a "tela de susto" | nunca entregar a Ponte por download do navegador. Entregar só pelo complemento ou pela extensão, gravando pelo nosso código. **Não provado** que esses caminhos não põem quarentena (roteiro do Mac M5 e [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132)) |
| **o nome que aparece** | Mac: o nome do executável, que escolhemos (inferência). Windows: o atalho chama `pythonw.exe`, e a documentação do Python avisa que *"the application will appear to be Python"*. O que a lista de inicialização mostra é **não provado** | renomear o executável no Mac. No Windows, conferir na prova real ([Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133)) |
| **a biblioteca da Ponte e o Anki da pessoa em versões diferentes** | a prévia recria o tipo de nota numa coleção própria e usa o desenho da versão da Ponte, que pode diferir do Anki da pessoa em algum detalhe de modelo (inferência). O esquema é o mesmo, o 18 ([parte 3](3-a-biblioteca-anki-fora-do-anki.md)) | aceitar; a prévia já é uma aproximação, sem os filtros dos complementos da pessoa |
| **sistemas mais velhos** | os binários da PBS e dos pacotes dizem macOS 11.0, e o nome do pacote `anki`, macOS 12 ([parte 3](3-a-biblioteca-anki-fora-do-anki.md)); o Python 3.14 pede Windows 10 | pequeno: o Anki 25.02 e o 26.05 pedem macOS 12, e o 26.08 em diante, macOS 13 ([parte 1](1-o-python-que-o-anki-traz.md)). O `.msi` do 26.11 recusa instalar abaixo do *"Windows build 17763"* (tabela `LaunchCondition`, `tabelas_msi.py`). Quem tem um Anki da 2.1.50 à 24.11 num Mac 10.x ficaria sem Ponte; o mínimo dessas versões não foi lido |
| **Windows arm64 e Mac x86_64 não montados** | os arquivos existem (o embutível ARM64, a PBS e os pacotes), mas a soma e a prévia não foram feitas | montar junto com a primeira versão da Ponte |

### B. Um executável congelado (PyInstaller)

- **Windows: o Controle Inteligente bloqueia o nosso `.exe` sem assinatura, sem exceção por app.** Baixado, ele mostra *"Windows protected your PC"* a cada versão (pesquisa dos avisos). Com assinatura, o problema vira o mesmo da opção A, com um arquivo a mais para assinar.
- **O Defender e outros antivírus:** risco de falso positivo, segundo o próprio PyInstaller ([parte 4](4-as-tres-alternativas.md)).
- **Montagem:** uma máquina de cada sistema, a cada versão. Ele *"is not a cross-compiler"*.
- **A biblioteca dentro do congelado:** o PyInstaller não conseguiu coletar os submódulos de `anki.scheduler` (import circular). A prévia rodou, mas outro caminho da biblioteca pode quebrar só no executável (**não provado**).
- **O peso:** parecido com o da opção A. No Linux, 28.764.098 bytes num `.tgz`, sem Pillow.
- **O ganho:** o nome do processo. A opção A tem o mesmo ganho no Mac, renomeando o executável.

### C. O Python do sistema

- **Windows: não existe.** O comando `python` pode abrir a Microsoft Store ([parte 4](4-as-tres-alternativas.md)).
- **Mac: só existe com as ferramentas de desenvolvedor.** A versão é da Apple. O que acontece sem as ferramentas **não foi lido**.
- **Onde existe, a versão, os pacotes e a pasta são da pessoa.** O `anki` 26.11 pede o 3.10 ou mais novo.
- **Risco: a Ponte não sobe para a maioria das pessoas.** Não serve como caminho padrão.

### D. O Python do Anki (para comparação)

- **Mac, 26.09.4 a 26.11:** o `python3.13` assinado pela Anki Software LLC.
  - Pela pesquisa dos avisos, o painel mostraria "Anki Software LLC", ou "Anki" com `AssociatedBundleIdentifiers`. É o melhor nome possível sem pagar.
  - Os riscos:
    - não existe da 2.1.50 à 26.09.3;
    - o caminho que resiste à troca de versão do Python, `Versions/Current/bin/python3`, depende de o Briefcase manter esse formato ([parte 2](2-o-caminho-depois-de-atualizar-o-anki.md));
    - o app pode ser trocado com a Ponte rodando (efeito **não provado**);
    - o Anki pode tirar esse Python numa versão futura. O filtro que deixou o `bin/` passar já foi consertado no molde do Briefcase, e a `main` do Anki, ainda não lançada, liga o `allow_subprocesses` para mantê-lo de propósito ([parte 1](1-o-python-que-o-anki-traz.md), PR 5859 do Anki). Que a próxima versão o traga é inferência.
- **Windows:**
  - nenhuma versão lançada traz `python.exe`;
  - o lançador (25.07 a 25.09.4) tem um, mas a passagem para a 26.x o apaga;
  - a próxima versão deve trazer um, mas usá-lo prende arquivos na atualização do Anki ([parte 2](2-o-caminho-depois-de-atualizar-o-anki.md)).
- **Como reserva:** só no Mac, e só se o dono quiser o nome "Anki" no painel mais do que um caminho único. A Ponte teria dois caminhos de Python para manter.

## O que o dono decide

1. **A versão do Python:** 3.14 (recomendada, rodada aqui) ou 3.15 (um ano a mais de binários, a rodar de novo).
2. **O peso no pacote:** levar os quatro sistemas no pacote (perto de 120 MB) ou baixar só o do sistema na primeira instalação. Baixar abre uma exceção ao padrão de não baixar nada.
3. **Se o roteiro do Windows mostrar bloqueio pelo Controle Inteligente:** assinar os `.pyd` (custo na pesquisa dos avisos) ou reduzir e aceitar o risco.
4. **O nome no painel do Mac:** o executável renomeado (R$ 0), o Python do Anki onde existir (opção D), ou o Developer ID (R$ 571,09 por ano, nome legal do dono).
