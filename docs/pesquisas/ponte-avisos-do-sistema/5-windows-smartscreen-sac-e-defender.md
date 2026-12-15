# 5. Windows: SmartScreen, Controle Inteligente de Aplicativos e Defender

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

São três guardas diferentes:

- o **SmartScreen** olha o que foi baixado;
- o **Controle Inteligente de Aplicativos** (*Smart App Control*) olha todo código que roda, baixado ou não;
- o **Defender** é o antivírus.

## Primeiro: o Anki 26.11 para Windows não traz `python.exe`

A pergunta do ticket compara "um script rodado por um Python instalado" com "um exe nosso sem assinatura". No Mac, o Anki traz um `python3.13` que pode rodar a Ponte ([parte 2](2-mac-gatekeeper-quarentena-e-notarizacao.md)). No Windows, não. O MSI oficial do Anki 26.11 tem 359 arquivos PE ([apêndice, Experimento 3](apendice-os-experimentos.md)). Só 5 deles são executáveis, e nenhum é `python.exe` nem `pythonw.exe`:

- `Anki.exe`;
- `QtWebEngineProcess.exe`;
- `mpv.exe`;
- `pythonservice.exe`;
- o codificador MP3 LAME.

O Python do Anki no Windows mora dentro do `Anki.exe`, que abre o Anki.

O [PR #5859 do Anki](https://github.com/ankitects/anki/pull/5859), "feat: Support spawning Python subprocesses", foi integrado em 2026-12-14, depois do 26.11. Ele liga `allow_subprocesses = true`, e a descrição, no roteiro de teste, pede para conferir que *"Python exectuables [sic] are now distributed on all platforms"*. Antes da mudança, ela diz que *"Python executables are not bundled."* Ou seja: **a próxima versão** do Anki deve trazer um Python executável no Windows. A 26.11 não traz.

Até lá, "um Python instalado" no Windows quer dizer um Python que não é do Anki. O candidato natural é o Python embutível da Python Software Foundation. No 3.13.17, ele tem 30 arquivos PE. Os 28 do Python, incluindo `python.exe` e `pythonw.exe`, são assinados pela "Python Software Foundation". Os outros 2 são o `vcruntime140.dll` e o `vcruntime140_1.dll`, assinados pela Microsoft. As 30 assinaturas conferem ([apêndice, Experimento 4](apendice-os-experimentos.md)). Escolher esse Python é assunto da [Pesquisa: com que Python a Ponte roda fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1120).

## SmartScreen: só o que veio baixado

A página do SmartScreen diz que ele *"determines whether a downloaded app or app installer is potentially malicious"*. Para isso, ele compara os arquivos baixados com uma lista de programas maliciosos e com uma lista de arquivos conhecidos e muito baixados. A marca de "baixado" é o fluxo alternativo `Zone.Identifier` com zona 3. A página do `Unblock-File` diz que o comando *"removes the Zone.Identifier alternate data stream, which has a value of 3 to indicate that it was downloaded from the internet"*. A interface `IAttachmentExecute` é o caminho documentado para um programa gravar um anexo com essa marca.

Disso se infere que os arquivos que **o nosso código** grava, como o complemento instalado pelo Anki, a Ponte entregue pela extensão ou um `.zip` aberto pelo `zipfile` do Python, não ganham a marca e **não passam pelo SmartScreen**. É **não provado**. O [roteiro](7-nao-provado-e-roteiro-do-windows.md) W4 confere se aparece um `Zone.Identifier` num arquivo extraído pelo `zipfile` de um `.zip` marcado.

Quando o arquivo **é** baixado, a página "SmartScreen reputation" (2026-05-06) descreve o que a pessoa vê:

| O arquivo | O que aparece |
|---|---|
| sem assinatura, ou com assinatura própria (*self-signed*) | *"Windows protected your PC"*. A pessoa precisa escolher *"Run anyway"*. Uma política de empresa pode impedir de vez. |
| assinado, ainda sem reputação | um aviso de app não reconhecido, com o nome do editor verificado |
| da Microsoft Store | nada: *"Users will never see a SmartScreen warning for a Store-installed app."* |

Sobre a reputação, a mesma página diz:

- ela é do hash do arquivo e do certificado do editor;
- *"Even when signed, a newly created binary could still show a SmartScreen warning until its hash or publisher certificate accumulates sufficient evidence of positive reputation."*
- sem assinatura, a reputação recomeça do zero a cada versão: *"Reputation cannot transfer from previous versions unless both were signed using the same publisher identity."*
- quanto tempo leva: *"There is no exact threshold, but it can take several weeks and hundreds of clean installs from a wide audience."*
- *"EV certificates no longer bypass SmartScreen."* A página diz que pagar a mais pelo EV só para evitar o SmartScreen *"is no longer justified"*.

**Resposta à pergunta do ticket: sim, a reputação ainda leva tempo**, e o EV não encurta.

## Controle Inteligente de Aplicativos: tudo o que roda

O que o FAQ da Microsoft diz:

- **Quando ele deixa rodar.** Ele pergunta à nuvem do Defender se o app é seguro. Se a nuvem não sabe, ele olha a assinatura: *"If the app is unsigned, or the signature is invalid, Smart App Control will consider it untrusted and block it for your protection."*
- **Exceção por app:** *"There is currently no way to bypass Smart App Control protection for individual apps."* A pessoa só pode desligar o Controle inteiro.
- **Ele se desliga sozinho para alguns perfis.** *"If we detect that you're one of those users, we'll automatically turn Smart App Control off"*, para desenvolvedores, usuários corporativos e outros.
- **Ligar de novo.** Atualizações recentes deixam ligar sem reinstalar o Windows.

A página de desenvolvedor acrescenta:

- **Começa em avaliação.** A pessoa recebe uma notificação quando ele passa para o modo que bloqueia.
- **No modo que bloqueia,** ele barra o que a nuvem marca como inseguro, *"unless those files are code signed with a certificate issued by a certificate authority (CA) within the Trusted Root Program"*.

A mesma página da reputação diz que, no Windows 11, o Controle pode passar na frente do SmartScreen, e que *"Smart App Control signature checks apply to all executable files, not just those downloaded from the Internet."*

A página "App Control and Smart App Control" diz que o Controle Inteligente é feito sobre o App Control for Business. O estado fica no valor `VerifiedAndReputablePolicyState`, em `HKLM\SYSTEM\CurrentControlSet\Control\CI\Policy`: 0 é desligado, 1 é bloqueando e 2 é avaliação. A página sobre scripts do App Control diz:

> *"App Control doesn't control scripts run through an unenlightened script host, such as many 3rd-party Java or Python engines. If your App Control policy allows an unenlightened script host to run, then you implicitly allow all scripts run through that host."*

Para a Ponte, isso dá duas situações:

- **`.py` rodado pelo `pythonw.exe` da Python Software Foundation.** O `pythonw.exe`, as DLLs e os `.pyd` da biblioteca padrão têm assinatura válida, então devem rodar. O `.py` não é olhado. Daí se espera **nenhum bloqueio**. É inferência da documentação, **não provada** num Windows com o Controle ligado.
- **Um `.exe` nosso sem assinatura e desconhecido:** **bloqueado**, sem exceção por app.

O Anki já passou por isso. Na [issue #5831](https://github.com/ankitects/anki/issues/5831), "Windows Smart App Control blocking Anki for some users", o Controle bloqueou o Anki porque só o `.msi` e o `Anki.exe` eram assinados. As `.dll` e os `.pyd` não eram. O [PR #5854](https://github.com/ankitects/anki/pull/5854) passou a assinar cerca de 100 arquivos a mais e entrou no 26.11. No MSI do 26.11, as 359 assinaturas conferem. A lição para a Ponte: **todo binário que ela carregar precisa ter assinatura válida**, não só o executável. Um `.pyd` de um pacote do PyPI sem assinatura seria bloqueado com o Controle ligado. Isso é inferência a partir do caso do Anki, **não provada** com a Ponte.

Quando o Controle bloqueia, o Windows registra eventos. No log `Microsoft-Windows-CodeIntegrity/Operational`, o 3077 é o bloqueio e o 3076 é o que seria bloqueado em modo de auditoria. Scripts e MSI vão para o log `AppLocker/MSI and Script`, com os eventos 8028, 8029, 8036 e 8037. Os números são da página "Understanding App Control event IDs" (2026-11-17). O [roteiro](7-nao-provado-e-roteiro-do-windows.md) do chief lê esses logs (W3).

## Defender

- **Bloqueio à primeira vista** (*Block at first sight*, página de 2026-09-02): o Defender confere na nuvem, pelo hash, executáveis e *"nonportable executable files (such as JS, VBS, or macros)"* que vieram da internet. É mais um motivo para não usar `.vbs` ([parte 4](4-windows-pasta-inicializar-chave-run-e-tarefa.md)). A página não cita `.py`.
- **Executáveis do PyInstaller.** A página do próprio PyInstaller sobre falsos positivos (`.github/ISSUE_TEMPLATE/antivirus.md`, commit de 2026-01-09) diz que antivírus baseados em aprendizado de máquina respondem *"by blocking anything PyInstaller"*. Diz também que não existe opção *"`--i-am-not-malware`"*. E conta que *"it's not until a few days after a new release that antiviruses suddenly decide that our bootloaders are malicious"*. É o depoimento do projeto, e não da Microsoft, mas é a fonte primária sobre o PyInstaller.
- **Um `.py` comum** rodado pelo Python assinado não tem regra própria nas páginas lidas. Se o Defender o analisa e como, **não foi lido**.

## Resumo para o Windows

| Caminho | SmartScreen | Controle Inteligente ligado | Defender |
|---|---|---|---|
| `.py` pelo `pythonw.exe` da Python Software Foundation, arquivos gravados pelo nosso código | não age, se não há marca de baixado (inferência, W4 do roteiro) | roda: `pythonw.exe` assinado, `.py` não olhado (inferência) | nada específico lido |
| `.exe` nosso sem assinatura, baixado | *"Windows protected your PC"* e *"Run anyway"*, a cada versão nova | **bloqueado**, sem exceção | PyInstaller: risco de falso positivo, segundo o próprio projeto |
| `.exe` nosso sem assinatura, gravado pelo nosso código | não age (inferência) | **bloqueado** | idem |
| `.exe` nosso assinado (OV, individual ou EV) | aviso de "não reconhecido" com o nome do editor, até a reputação vir: "várias semanas e centenas de instalações" | roda | idem; a assinatura não está documentada como isenção |
| app da Microsoft Store (MSIX) | nada | roda (a Loja assina com certificado da Microsoft) | — |
