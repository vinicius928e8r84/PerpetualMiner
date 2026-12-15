# 4. As três alternativas: um Python nosso, um executável congelado ou o Python do sistema

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15. O que o sistema mostra é cruzado com a [Pesquisa: o que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1121), lida em [`research/ponte-1121`](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema.md). Daqui em diante, é "a pesquisa dos avisos".

## Por que é preciso uma alternativa

O Python do Anki não serve de base, pelas [parte 1](1-o-python-que-o-anki-traz.md) e [parte 2](2-o-caminho-depois-de-atualizar-o-anki.md):

- **Ele não existe na maior parte das versões.** Não há Python chamável:
  - em nenhuma versão lançada para Windows, fora o lançador;
  - no Mac, só existe da 26.09.4 à 26.11.
- **No Windows, usá-lo prende arquivos do Anki.** A atualização do Anki tropeça neles.

A pesquisa dos avisos recomenda o `python3.13` de dentro do `Anki.app` como o caminho de R$ 0 no Mac (Resposta curta, item 2). Pelo que se leu aqui, ele só existe nas três versões mais novas (26.09.4, 26.09.5 e 26.11). Ele fica como reserva na [parte 5](5-recomendacao-e-riscos.md), e não como base.

## Resumo

| | A. Um Python nosso numa pasta da Ponte | B. Um executável congelado (PyInstaller) | C. O Python do sistema |
|---|---|---|---|
| **Windows x64: peso** | **30.552.179 bytes** num zip; 71.525.482 bytes aberto (embutível 3.14.11, os 13 pacotes, Pillow) | não medido no Windows. No Linux, sem Pillow: 28.764.098 bytes num `.tgz`, 73.198.142 bytes aberto | 0 do Python. Os pacotes ainda vêm: 11.121.751 bytes |
| **Mac arm64: peso** | **32.459.957 bytes** num zip; 88.319.358 bytes aberto (PBS 3.14.11 aparada, os 13 pacotes, Pillow) | não medido no Mac | idem |
| **Windows: o executável** | `pythonw.exe` assinado pela Python Software Foundation | um `.exe` nosso, sem assinatura | não há Python do sistema |
| **Windows: os `.pyd` dos pacotes** | 13 sem assinatura | os mesmos 13, dentro da pasta | os mesmos |
| **Windows: Controle Inteligente de Aplicativos ligado** | `pythonw.exe` roda; os `.pyd` sem assinatura **podem ser barrados** (inferência) | o `.exe` **é barrado**; os `.pyd`, idem | — |
| **Windows: Defender** | nada específico lido | risco de falso positivo, segundo o próprio PyInstaller | — |
| **Mac: assinatura** | ad hoc (a PBS e os pacotes vêm assim) | ad hoc, refeita pelo PyInstaller | `/usr/bin/python3`, da Apple |
| **Mac: Gatekeeper** | não age sem quarentena (inferência da pesquisa dos avisos); com quarentena, **Open Anyway** | idem | só existe com as ferramentas de desenvolvedor |
| **Mac: nome no painel de itens de login** | o nome do executável, que podemos escolher (inferência) | o nome do executável | **não provado** |
| **Monta onde** | em qualquer máquina: só se abrem arquivos | uma máquina de cada sistema: o PyInstaller "is not a cross-compiler" | — |
| **Serve do Anki 2.1.50 ao 26.x?** | **sim**: não depende do Anki | sim | só onde a pessoa tem Python 3.10 ou mais novo |

## A. Um Python nosso, numa pasta da Ponte

### Windows: o Python embutível do python.org

**O que é.** O "embeddable package" é um zip com um Python mínimo. A [documentação do Python 3.14](https://docs.python.org/3/using/windows.html), em "The embeddable package", diz:

- é *"intended for acting as part of another application, rather than being directly accessed by end-users"*;
- depois de aberto, ele fica *"(almost) fully isolated from the user's system, including environment variables, system registry settings, and installed packages"*;
- os pacotes de terceiros *"should be treated as part of the application ("vendoring")"*;
- *"Python 3.14 supports Windows 10 and newer"*.

A mesma seção, na documentação do 3.13.18, diz que o embutível não traz o runtime C da Microsoft. A responsabilidade é do instalador, e o runtime *"can be detected by finding ucrtbase.dll in the system directory"*. O roteiro do Windows confere esse arquivo.

O **Anki 26.11 para Windows já usa esta mesma base**: o embutível 3.13.17, sem os `.exe` ([parte 1](1-o-python-que-o-anki-traz.md)).

**As assinaturas** (`assinatura_pe.py`, só lê os certificados):

- o zip 3.14.11 tem 33 arquivos PE;
- 31 trazem a assinatura da Python Software Foundation, entre eles o `python.exe`, o `pythonw.exe`, o `python314.dll`, o `python3.dll` e o `sqlite3.dll`;
- os outros 2 são o `vcruntime140.dll` e o `vcruntime140_1.dll`, da Microsoft.

A pesquisa dos avisos conferiu as assinaturas do 3.13.17 por inteiro (30 arquivos PE).

**O peso** (3.14.11, Windows x64):

| Peça | Compactado | Aberto |
|---|---|---|
| o embutível (`python-3.14.11-embed-amd64.zip`) | 12.663.205 bytes | 24.545.714 bytes |
| os 13 pacotes do `anki==26.11` (cp314) | 11.121.751 bytes | 32.112.911 bytes |
| Pillow 13.0.0 | 7.281.830 bytes | 14.866.857 bytes |
| **tudo, num zip só** (`medir_pacote.py`) | **30.552.179 bytes** | **71.525.482 bytes** |
| sem o Pillow | 23.428.175 bytes | 56.658.625 bytes |

- **Windows arm64:** a página do 3.14.11 dá 11,5 MB para o embutível ARM64. Os pacotes `win_arm64` somam 10.268.919 bytes, e o Pillow, 2.695.468 bytes. A soma aberta não foi medida.
- **O 3.13.17**, o último 3.13 com instaladores, tem 11.441.267 bytes ([parte 5](5-recomendacao-e-riscos.md) compara as versões).

**A PBS no Windows é pior.** Ela é a alternativa de "um Python nosso" com outro dono. O `python.exe` e o `pythonw.exe` da PBS para Windows não têm assinatura (lido). Com o Controle Inteligente ligado, eles cairiam na linha "`.exe` nosso sem assinatura" da pesquisa dos avisos: bloqueados. O roteiro do Windows roda os dois Pythons lado a lado (W3 e W4).

### Mac: a python-build-standalone (PBS)

**Por que não o python.org.** O python.org só tem um instalador `.pkg` para o Mac (70.800.910 bytes no 3.13.17):

- ele instala em `/Library/Frameworks/Python.framework`, e a [documentação do Python para o Mac](https://docs.python.org/3/using/mac.html) diz que *"A macOS user name with Administrator privilege is needed as the installed Python will be available to all users of the Mac"*;
- o `bin/python3.13` de dentro do `.pkg` carrega o Python pelo caminho absoluto `/Library/Frameworks/Python.framework/Versions/3.13/Python` (`dylibs_macho.py`). Numa pasta da Ponte, ele não acharia a própria biblioteca sem reescrever esse caminho, e reescrever quebra a assinatura da Python Software Foundation (inferência).

Instalar Python no sistema da pessoa, com senha de administrador, não é o que o dono pediu ("sem precisar saber que a Ponte existe").

**A PBS** é a mesma fonte do Python que o lançador do Anki (`uv`) baixava. É um `.tar.gz` que roda de qualquer pasta:

- **assinatura:** ad hoc (`flags=0x20002`, sem certificado, lido com `assinatura_macho.py`). Os `.so` do pacote `anki` e do Pillow para o Mac também são ad hoc;
- **macOS mínimo:** 11.0, no `python3.14` e no `libpython3.14.dylib` da PBS e no `_rsbridge.so` do pacote arm64 (`minos_macho.py`);
- **SQLite:** 3.55.0, que pede a colação `unicase` até para ler `fields` ([parte 3](3-a-biblioteca-anki-fora-do-anki.md));
- **aparar:** sem os cabeçalhos C, o pip, o IDLE, o Tk e o Tcl (`aparar_pbs.py`), a pasta do Mac arm64 passa de 65.193.232 para 45.065.091 bytes. A mesma poda no Linux rodou a prévia e o Pillow sem erro (provado no Linux; no Mac, **não provado**).

**O peso** (3.14.11, PBS 20261211):

| Peça | Mac arm64 | Mac x86_64 |
|---|---|---|
| a PBS (`install_only_stripped`), compactada | 24.114.347 bytes | 23.987.997 bytes |
| os 13 pacotes do `anki==26.11`, compactados | 11.146.241 bytes | 11.570.574 bytes |
| Pillow 13.0.0, compactado | 4.852.269 bytes | 5.572.253 bytes |
| **tudo, aparado, num zip só** | **32.459.957 bytes** (88.319.358 bytes aberto) | não medido |
| sem o Pillow | 27.610.568 bytes (76.352.464 bytes aberto) | não medido |

### Como o sistema e o antivírus tratam a alternativa A

**Windows**, cruzado com a [parte 5 da pesquisa dos avisos](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/5-windows-smartscreen-sac-e-defender.md):

- **SmartScreen:** não age nos arquivos que o nosso código grava, porque eles não ganham a marca `Zone.Identifier` de "baixado". É inferência da pesquisa dos avisos, a conferir no W4 do roteiro dela. A Ponte chega pela extensão ou pelo complemento ([Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124)), não por um download no navegador. O roteiro desta pesquisa anota o `Zone.Identifier` dos arquivos que baixa.
- **Controle Inteligente de Aplicativos:**
  - **O `pythonw.exe` e as DLLs do Python, assinados pela Python Software Foundation, rodam.** O `.py` não é olhado: a página do App Control diz que ele *"doesn't control scripts run through an unenlightened script host, such as many 3rd-party Java or Python engines"*.
  - **Os `.pyd` dos pacotes do PyPI não têm assinatura.** São 13: os 5 dos pacotes do `anki` (`anki/_rsbridge.pyd`, os 2 do charset_normalizer, o do protobuf e o do orjson) e os 8 do Pillow (`assinatura_pe.py`, [parte 3](3-a-biblioteca-anki-fora-do-anki.md)).
  - A página da reputação, citada pela pesquisa dos avisos, diz que *"Smart App Control signature checks apply to all executable files"*.
  - O Anki já passou por isso: a [issue #5831 do Anki](https://github.com/ankitects/anki/issues/5831) é o Controle bloqueando o Anki, porque as `.dll` e os `.pyd` não eram assinados. No 26.11, o Anki assina os `.pyd` que tira do PyPI: os 5 `.pyd` de `app_packages` trazem a assinatura da Anki Software LLC.
  - Daí: **com o Controle ligado, os `.pyd` da Ponte podem ser barrados.** É inferência, **não provada**. O roteiro do Windows lê o estado do Controle e os eventos 3076 e 3077 do log `CodeIntegrity` depois de rodar a prévia.
- **As três saídas para os `.pyd`:**
  - **(a) assinar os nossos `.pyd`.** Pede um certificado. Os preços estão na [parte 6 da pesquisa dos avisos](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/6-assinaturas-e-precos.md). Para pessoa física, vão de R$ 0 (SignPath Foundation, se aceita, que aparece como editora no lugar do dono) a R$ 303,61 por emissão (Certum Open Source, se aceito) e R$ 1.294,98 por ano (Certum Standard, 1 ano).
  - **(b) reduzir os nativos ao mínimo.** Com o protobuf e o charset_normalizer em Python puro e sem o `orjson`, sobra um `.pyd` do `anki`, o `_rsbridge.pyd`, e a prévia sai igual ([parte 3](3-a-biblioteca-anki-fora-do-anki.md)). Os 8 do Pillow continuam, se a Ponte converter imagens. Isso reduz o problema, mas não o resolve.
  - **(c) usar o `_rsbridge.pyd` assinado do próprio Anki.** O `_rsbridge.pyd` do Anki 26.11 (25.986.344 bytes) e o do PyPI (25.970.688 bytes) têm as mesmas 9 seções, com o mesmo sha256 (`seccoes_pe.py`). A diferença de tamanho, 15.656 bytes, é exatamente a assinatura. Ou seja, o do Anki é o do PyPI com a assinatura da Anki Software LLC no fim. O pacote é `abi3`, então serve ao Python 3.14 da Ponte.
    - Mas só o Anki 26.11 assina os `.pyd`, segundo a pesquisa dos avisos (PR #5854).
    - A cópia tem de casar com a versão dos `.py` do pacote `anki`.
    - A Ponte passaria a depender de que versão do Anki a pessoa tem.
    - **Inferência**, e frágil.
- **Defender:** para um `.py` rodado por um Python assinado, nada específico foi lido (pesquisa dos avisos).
- **O nome na lista de inicialização:** a pesquisa dos avisos deixou nome e editor **não provados**. A documentação do embutível avisa sobre o atalho que chama o `pythonw.exe`: *"the application will appear to be Python and not its actual name, and users may have trouble distinguishing it from other running Python processes or file associations"*.

**Mac**, cruzado com as partes [1](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/1-mac-o-item-de-login-e-o-nome.md) e [2](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/2-mac-gatekeeper-quarentena-e-notarizacao.md) da pesquisa dos avisos:

- **A assinatura ad hoc basta para rodar.** As notas do macOS Big Sur dizem que a assinatura é obrigatória no Apple Silicon e que *"a simple ad-hoc signature is sufficient"*. As mesmas notas dizem: *"binaries signed this way cannot pass through Gatekeeper"*.
- **A Gatekeeper só entra com quarentena.** A quarentena é posta pelo programa que grava o arquivo, conforme a chave `LSFileQuarantineEnabled` dele. O `Info.plist` do Anki 26.11 não tem essa chave (parte 2 da pesquisa dos avisos), e a Ponte não precisa tê-la. Então a PBS entregue pelo complemento, ou gravada pela Ponte, não deve ganhar quarentena e deve rodar sem pergunta. É inferência da pesquisa dos avisos, **não provada** no Mac. O roteiro do Mac M5 mostra o caso com quarentena.
- **O nome no painel de itens de login.** Para um executável sem assinatura de verdade, a Apple mostra *"the executable name from the `Program` or `ProgramArguments` key"* (regra 3, parte 1 da pesquisa dos avisos).
  - Uma cópia do `python3.14` com outro nome roda igual: ela achou o próprio `sys.prefix` e desenhou a prévia (provado no Linux; [parte 3](3-a-biblioteca-anki-fora-do-anki.md)).
  - Então a Ponte pode aparecer com o nome que escolhermos, e não "python3.14". Isso é inferência, **não provada** no Mac; o nome depende de [Grilling: o nome da Ponte e o lugar dela no glossário](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1131).
- **Com o Developer ID** (US$ 99 = R$ 571,09 por ano, pela pesquisa dos avisos):
  - a Ponte assinada mostra o nome legal do dono;
  - todos os binários da pasta teriam de ser assinados de novo com a nossa identidade.

## B. Um executável congelado (PyInstaller)

**O que foi medido** (PyInstaller 6.22.3, Linux, Python 3.13.18, `previa_sem_anki.py`, modo pasta `onedir`, `pyi-build/previa.spec`):

- a pasta `dist/previa` tem 73.198.142 bytes, e 28.764.098 bytes num `.tgz`. Não leva o Pillow;
- a compilação avisou *"Failed to collect submodules for 'anki.scheduler' because importing 'anki.scheduler' raised: ImportError: cannot import name 'SchedulerBase' from partially initialized module 'anki.scheduler.base' (most likely due to a circular import)"*. A prévia rodou mesmo assim, mas um caminho da biblioteca que use o agendador pode faltar no executável (**não provado**);
- o tempo e a memória ficaram iguais aos do Python solto (tabela da [parte 3](3-a-biblioteca-anki-fora-do-anki.md)).

**O que muda em relação à alternativa A:**

- **É preciso uma máquina de cada sistema para montar.** O PyInstaller diz que *"it is not a cross-compiler; to make a Windows app you run PyInstaller on Windows"*. A alternativa A só abre arquivos, e foi montada aqui na VPS para os dois sistemas.
- **No Windows, o executável é nosso.**
  - Sem assinatura, o Controle Inteligente o **bloqueia**, sem exceção por app. Baixado, ele mostra *"Windows protected your PC"* a cada versão nova (tabela da pesquisa dos avisos).
  - Os `.pyd` sem assinatura vêm juntos, na mesma pasta.
  - Na mesma tabela, a assinatura não está documentada como isenção do Defender.
- **O Defender e outros antivírus.**
  - A documentação do PyInstaller fala em *"anti-virus false positives that result from the wide-spread use of pre-compiled bootloaders"* e sugere compilar o próprio carregador (*bootloader*).
  - A pesquisa dos avisos cita o depoimento do projeto: antivírus respondem *"by blocking anything PyInstaller"*.
- **No Mac, ele refaz a assinatura ad hoc.** *"By default, PyInstaller ad-hoc (re)signs all collected binaries and the generated executable itself."* O nome no painel é o do nosso executável. Não há diferença de fundo em relação à PBS ad hoc.
- **Arquivo único (`onefile`) é pior.** Na parte dos apps do macOS, a documentação diz que um app em arquivo único é *"inefficient, because they require unpacking on each run (and the unpacked content might be scanned by the OS each time)"*. Se for o PyInstaller, é o modo pasta.
- **O Briefcase**, que o Anki usa desde o 26.05, é o outro "congelador" conhecido. Ele também põe um executável nosso na frente do Python (`Main.cpp` no Windows, [parte 1](1-o-python-que-o-anki-traz.md)), com o mesmo problema de assinatura no Windows. Não foi montado aqui.

**O que se ganha:** o nome do processo é o nosso, e a pasta tem só o que a Ponte importa. Nenhum dos dois ganhos depende do congelador: o nome sai renomeando o executável do Python (alternativa A, no Mac), e a poda também.

## C. O Python do sistema

- **Windows: não existe.**
  - A documentação do Python diz: *"Unlike most Unix systems and services, Windows does not include a system supported installation of Python."*
  - O comando `python` pode abrir a Microsoft Store: a tabela de problemas da mesma página traz *"python gives me a “command not found” error or opens the Store app when I type it in my terminal."* A página de Python da Microsoft sugere instalar pela Store (*"Install Python from the Microsoft Store"*).
  - Mesmo onde a pessoa instalou um, a versão, a pasta e os pacotes são dela.
  - O roteiro do Windows (W2) só lista o que o `Get-Command` acha.
- **Mac: só existe com as ferramentas de desenvolvedor.**
  - A [documentação do Python para o Mac](https://docs.python.org/3/using/mac.html) diz que o `/usr/bin/python3` liga a *"a usually older and incomplete version of Python provided by and for use by the Apple development tools, Xcode or the Command Line Tools for Xcode"*, e que *"You should never modify or attempt to delete this installation, as it is Apple-controlled"*.
  - O que o Mac faz quando a Ponte chama `/usr/bin/python3` sem as ferramentas **não foi lido**. O roteiro do Mac (M3) só o roda se `xcode-select -p` responde.
- **A versão não é nossa.** O `anki` 26.11 pede Python 3.10 ou mais novo. O charset_normalizer e o orjson têm um pacote por versão do Python (`cp314`, `cp313`…). Mesmo usando o Python do sistema, a Ponte ainda traria os pacotes, cerca de 11 MB.
- **Conclusão: não serve como caminho padrão** em nenhum dos dois sistemas.

## A entrega: o peso no pacote

A [Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124) entrega a Ponte de dois jeitos:

- **pela extensão** (via 4). O pacote da extensão já leva o `.ankiaddon`;
- **pelo complemento** (via 1).

Hoje, o `perpetualminer-5.0.9.zip` tem 642.748 bytes, e o `.ankiaddon`, 194.351 bytes (mesma pesquisa). Com um Python, a conta é esta:

| O pacote leva | Peso a mais, aproximado |
|---|---|
| só o sistema da pessoa | 30 a 33 MB |
| Windows x64 e Mac arm64 | 63 MB (30.552.179 + 32.459.957 bytes) |
| os quatro: Windows x64 e arm64, Mac arm64 e x86_64 | perto de 120 MB (estimativa: os dois medidos, vezes dois) |

Os limites conhecidos:

- **A Chrome Web Store** aceita pacotes de extensão até 2 GB: *"The maximum supported file size for an extension package is 2GB."*
- **O AnkiWeb:** nenhum limite de tamanho de complemento foi achado na documentação do Anki (`docs-site/addons/sharing.mdx`, tag 26.11). A página de envio pede login e **não foi lida**.
- **A documentação do Anki** lembra que módulos com extensões em C obrigam a *"bundle the different module versions for each platform"* (`docs-site/addons/python-modules.mdx`).

A escolha entre levar tudo e baixar só o do sistema fica para a [parte 5](5-recomendacao-e-riscos.md).
