# Apêndice: os experimentos

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

Todos rodaram na VPS Linux, em 2026-12-15, numa pasta temporária fora do repo. Nenhum usou o Mac, o PC com Windows, o Anki do dono ou os dados do dono. Os arquivos baixados foram tratados como não confiáveis: cada um numa pasta própria, e o Python que os leu rodou com `-I`, com os scripts em outra pasta.

As ferramentas:

- `7zz` (7-Zip para Linux), para abrir o DMG e o MSI;
- [`rcodesign`](https://github.com/indygreg/apple-platform-rs) 0.29.0, para ler assinaturas da Apple;
- as bibliotecas Python `pefile` (cabeçalho e recursos de arquivos PE), `asn1crypto` (o certificado do assinante) e `signify` (conferir a assinatura Authenticode inteira);
- PowerShell 7.7.1 para Linux, só para conferir que os blocos do [roteiro](7-nao-provado-e-roteiro-do-windows.md) não têm erro de sintaxe.

## Experimento 1: os downloads conferem

O DMG do Mac e o MSI do Windows foram baixados da [release 26.11 do Anki](https://github.com/ankitects/anki/releases/tag/26.11) (publicada em 2026-12-09). O Python embutível veio do [python.org](https://www.python.org/downloads/release/python-31317/). O PowerShell veio da [release v7.7.1](https://github.com/PowerShell/PowerShell/releases/tag/v7.7.1) (publicada em 2026-12-08).

```console
$ sha256sum anki-26.11-mac-apple.dmg anki-26.11-win-x64.msi embed.zip
961b20790f26f1f82bd33fb8250071dd9ed4b718bbf110a45c7163a2996cdda0  anki-26.11-mac-apple.dmg
198418d3356e232533d7bb80c3881fb1b82c20bffc1abe26afcadc17eb5f08d8  anki-26.11-win-x64.msi
9e35319bffedab8b36ad44d8f377cb4f1733bcec257a0b6d04d94f01486ddb38  embed.zip
$ gh release view 26.11 --repo ankitects/anki --json assets --jq '.assets[] | ... | .name+" "+.digest'
anki-26.11-mac-apple.dmg sha256:961b20790f26f1f82bd33fb8250071dd9ed4b718bbf110a45c7163a2996cdda0
anki-26.11-win-x64.msi sha256:198418d3356e232533d7bb80c3881fb1b82c20bffc1abe26afcadc17eb5f08d8
```

Os dois do Anki batem com o que o GitHub publica. O do Python bate com a coluna de checksum da página do 3.13.17 para `python-3.13.17-embed-amd64.zip`. O 3.13.18 ainda não tinha o pacote embutível no FTP (resposta 404), por isso a versão é a 3.13.17. O `pwsh.tar.gz` bateu com o `sha256:a65a8c81…` da release dele.

## Experimento 2: a assinatura do Python do Anki no Mac

O DMG foi aberto com `7zz x`. Dentro do `Anki.app`:

```console
$ rcodesign print-signature-info "Anki.app/Contents/MacOS/Anki"
          identifier: net.ankiweb.anki
          team_name: ZL66D3NMZM
          runtime_version: 26.5.0
          - subject: 'CN=Developer ID Application: Anki Software LLC (ZL66D3NMZM), OU=ZL66D3NMZM, O=Anki Software LLC, C=US'
$ rcodesign print-signature-info "Anki.app/Contents/Frameworks/Python.framework/Versions/3.13/bin/python3.13"
          identifier: python3
          team_name: ZL66D3NMZM
          runtime_version: 26.5.0
          - subject: 'CN=Developer ID Application: Anki Software LLC (ZL66D3NMZM), OU=ZL66D3NMZM, O=Anki Software LLC, C=US'
            signing_time: 2026-12-09T15:13:32Z
```

(Só as linhas que importam; a saída inteira é longa.)

O `python3.13` tem o mesmo time (Team ID) do `Anki.app`. É o que a Apple pede para o `AssociatedBundleIdentifiers` valer ([parte 1](1-mac-o-item-de-login-e-o-nome.md)). Os direitos (entitlements) do `python3.13`:

- `com.apple.security.cs.allow-unsigned-executable-memory`
- `com.apple.security.cs.disable-library-validation`
- `com.apple.security.device.camera`
- `com.apple.security.device.microphone`
- `com.apple.security.cs.allow-jit`
- `com.apple.security.cs.disable-executable-page-protection`
- `com.apple.security.cs.allow-dyld-environment-variables`
- `com.apple.security.device.audio-input`

O `Info.plist` do `Anki.app`, lido com `plistlib`: `CFBundleIdentifier` = `net.ankiweb.anki`, `CFBundleShortVersionString` = `26.11`, `LSMinimumSystemVersion` = `13.0`. Não há `LSFileQuarantineEnabled`, `NSAppSleepDisabled` nem `LSUIElement`.

O workflow de lançamento da tag 26.11 (`.github/workflows/release.yml`) passa `APPLE_NOTARY_KEY`, `APPLE_NOTARY_KEY_ID` e `APPLE_NOTARY_ISSUER_ID` nas linhas 178 a 180 e 234 a 236. Ou seja, o Anki do Mac é notarizado.

## Experimento 3: o MSI do Anki no Windows

O MSI foi aberto com `7zz x`: 4296 arquivos. Um script leu cada arquivo que começa com `MZ` com o `pefile`, tirou o assinante com o `asn1crypto` e conferiu a assinatura inteira com o `signify`.

```text
arquivos PE: 359
assinatura confere: {'OK': 359}
assinantes:
    217 The QT Company Oy
    102 Anki Software LLC
     26 Python Software Foundation
     12 Microsoft Windows Software Compatibility Publisher
      1 The Qt Company Oy
      1 Microsoft Corporation
executáveis (não DLL), com o subsistema:
    Anki.exe                 2 (janela)
    QtWebEngineProcess.exe   2 (janela)
    mpv.exe                  2 (janela)
    pythonservice.exe        3 (console)
    _APP ("MP3 Encoder.")    3 (console)
python.exe ou pythonw.exe: 0
```

Todos os 359 são assinados e as 359 assinaturas conferem. É o efeito do [PR #5854](https://github.com/ankitects/anki/pull/5854), que passou a assinar todo binário depois que o Controle Inteligente de Aplicativos barrou o Anki ([parte 5](5-windows-smartscreen-sac-e-defender.md)). Não há `python.exe` nem `pythonw.exe` no Anki 26.11 para Windows.

## Experimento 4: o Python embutível 3.13.17

O `embed.zip` do Experimento 1 foi aberto numa pasta própria.

```text
arquivos PE: 30
assinatura confere: {'OK': 30}
assinantes:
     28 Python Software Foundation
      2 Microsoft Windows Software Compatibility Publisher  (vcruntime140.dll, vcruntime140_1.dll)
subsistema:
    python.exe   3 (console)
    pythonw.exe  2 (janela)
pythonw.exe, recurso de versão:
    FileDescription "Python", CompanyName "Python Software Foundation", FileVersion 3.13.17
```

O subsistema 3 é *"Windows character subsystem"* e o 2 é *"Windows graphical user interface (GUI) subsystem"*, segundo a especificação PE da Microsoft ([parte 4](4-windows-pasta-inicializar-chave-run-e-tarefa.md)).

## Experimento 5: o certificado do `Anki.exe` vale três dias

O assinante do `Anki.exe` do MSI, lido com o `asn1crypto`, e o carimbo de tempo, lido com o `signify`:

```text
subject: Common Name: Anki Software LLC, Organization: Anki Software LLC, Locality: Flagstaff, State/Province: Arizona, Country: US
issuer: Common Name: Microsoft ID Verified CS AOC CA 04, Organization: Microsoft Corporation, Country: US
valid: 2026-12-07 22:13:44+00:00 -> 2026-12-10 22:13:44+00:00
countersigner: RFC3161SignedData 2026-12-09 15:23:06.890000+00:00
verificacao em 2026-12-15: OK
```

O workflow do Anki assina com `azure/artifact-signing-action` v2.0.0 (linhas 305 e 328 do `release.yml`), com carimbo de tempo de `http://timestamp.acs.microsoft.com` (linhas 312 e 336). O certificado vale só três dias. A assinatura foi carimbada dentro desse prazo, e o `signify` a dá como válida em 2026-12-15, cinco dias depois do fim do certificado. O que o Windows faz com ela não foi conferido no Windows. Segundo a página de reputação do SmartScreen, a reputação só passa de uma versão para a outra quando as duas são assinadas com a mesma identidade de editor ([parte 5](5-windows-smartscreen-sac-e-defender.md)). É o caminho que o Anki, uma empresa dos Estados Unidos, usa hoje. Para uma pessoa física no Brasil ele está fechado ([parte 6](6-assinaturas-e-precos.md)).

## Experimento 6: o Anki não marca o que instala

Na tag 26.11, busca em `qt/` e `pylib/` por qualquer forma de marcar arquivo baixado:

```console
$ timeout 120 git -c gc.auto=0 grep -n -i -E "quarantine|xattr|Zone.Identifier|ZoneTransfer|LSFileQuarantine" 3bd4480 -- qt pylib; echo "exit=$?"
exit=1
```

Nenhum resultado (o `git grep` sai com 1 quando não acha nada). O caminho de instalação de um complemento em `qt/aqt/addons.py`, na mesma tag:

- linha 1115: baixa com `client.get(...)`;
- linha 1224: põe a resposta num `io.BytesIO`;
- linha 456: abre com `ZipFile`;
- linha 524: grava cada arquivo com `zfile.extract`.

O arquivo na tag é igual, byte a byte, à cópia que as partes citam. O que o sistema operacional faz por conta própria com esses arquivos é **não provado**: no Mac fica para a [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132), e no Windows para o W4 do [roteiro](7-nao-provado-e-roteiro-do-windows.md).

## Experimento 7: ninguém chama o desligamento do App Nap

Em todos os arquivos `.py` e `.swift` do repo do Anki, na tag 26.11 (`3bd4480`, 2026-12-09) e no `main` de 2026-12-14 (`90581f5`). A saída é a mesma nos dois:

```console
$ timeout 200 git -c gc.auto=0 grep -n -i "appnap" 3bd4480 -- '*.py' '*.swift'
3bd4480:qt/mac/anki_mac_helper/__init__.py:36:    def disable_appnap(self) -> None:
3bd4480:qt/mac/anki_mac_helper/__init__.py:37:        self._dll.disable_appnap()
3bd4480:qt/mac/anki_mac_helper/__init__.py:39:    def enable_appnap(self) -> None:
3bd4480:qt/mac/anki_mac_helper/__init__.py:40:        self._dll.enable_appnap()
3bd4480:qt/mac/appnap.swift:8:@_cdecl("disable_appnap")
3bd4480:qt/mac/appnap.swift:9:public func disableAppNap() {
3bd4480:qt/mac/appnap.swift:15:        reason: "AppNap is disabled"
3bd4480:qt/mac/appnap.swift:19:@_cdecl("enable_appnap")
3bd4480:qt/mac/appnap.swift:20:public func enableAppNap() {
```

Só aparecem as definições: as funções Swift e o invólucro Python. Nenhum outro arquivo chama `disable_appnap`. O `Info.plist` do Anki 26.11 também não tem `NSAppSleepDisabled` (Experimento 2).
