# Fontes (todas lidas em 2026-12-15)

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md).

Quando a página traz uma data de publicação ou de atualização, ela vem entre parênteses. Quando o endereço redireciona, vale o endereço final, que é o que está aqui.

## Apple

- [Become a member, Apple Developer Program](https://developer.apple.com/programs/enroll/): pessoa física e empresa, nome legal, D-U-N-S, 99 USD, "Prices may vary by region".
- [Membership Details](https://developer.apple.com/programs/whats-included/): 99 USD por ano; "more than 220 countries or regions".
- [Program enrollment](https://developer.apple.com/help/account/membership/program-enrollment/) (antes `support/purchase-activation`): 99 USD em moeda local; cartão da própria pessoa.
- [About your developer account](https://developer.apple.com/help/account/basics/about-your-developer-account) (antes `support/compare-memberships`): a tabela que mostra a notarização só para membros.
- [Notarizing macOS software before distribution](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution): o ticket, o macOS 10.14.5 e 10.15, o `notarytool` desde 2023-11-01.
- [Resolving common notarization issues](https://developer.apple.com/documentation/security/resolving-common-notarization-issues).
- [Gatekeeper and runtime protection in macOS](https://support.apple.com/guide/security/gatekeeper-and-runtime-protection-sec5599b66df/web) (2024-12-19).
- [Safely open apps on your Mac](https://support.apple.com/en-us/102445) (2026-05-27): **Privacy & Security > Open Anyway**.
- [macOS Big Sur 11.0.1 Universal Apps Release Notes](https://developer.apple.com/documentation/macos-release-notes/macos-big-sur-11_0_1-universal-apps-release-notes): assinatura obrigatória no Apple silicon; ad hoc basta.
- [LSFileQuarantineEnabled](https://developer.apple.com/documentation/bundleresources/information-property-list/lsfilequarantineenabled).
- [Manage login items and background tasks on Mac](https://support.apple.com/guide/deployment/manage-login-items-background-tasks-mac-depdca572563/web) (2025-12-17): a transparência do macOS 13, a nota do macOS 26, `sfltool`, o subsistema de log.
- [Change Login Items & Extensions settings on Mac](https://support.apple.com/guide/mac-help/change-login-items-extensions-settings-mtusr003/mac): **Open at Login** e **App Background Activity**.
- [Updating helper executables from earlier versions of macOS](https://developer.apple.com/documentation/servicemanagement/updating-helper-executables-from-earlier-versions-of-macos): o interruptor, `AssociatedBundleIdentifiers`, as três regras do nome, `statusForLegacyPlist(at:)`.
- [SMAppService](https://developer.apple.com/documentation/servicemanagement/smappservice), [register()](https://developer.apple.com/documentation/servicemanagement/smappservice/register()) e [requiresApproval](https://developer.apple.com/documentation/servicemanagement/smappservice/status-swift.enum/requiresapproval).
- [TN3179: Understanding local network privacy](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy).
- [Energy Efficiency Guide for Mac Apps: Extend App Nap](https://developer.apple.com/library/archive/documentation/Performance/Conceptual/power_efficiency_guidelines_osx/AppNap.html) (2016-09-13).
- [launchd.plist(5), launchd-842.1.4](https://github.com/apple-oss-distributions/launchd/blob/launchd-842.1.4/man/launchd.plist.5): `ProcessType` (linhas 341 a 363), `KeepAlive` (linha 175), `RunAtLoad` (linha 210).
- Notas de lançamento do macOS 26 ao 27.3, de [macOS 26](https://developer.apple.com/documentation/macos-release-notes/macos-26-release-notes) a [macOS 27.3](https://developer.apple.com/documentation/macos-release-notes/macos-27_3-release-notes). Nada sobre itens de login, Gatekeeper ou App Nap que mude esta pesquisa.

## Microsoft: Windows

- [Configure Startup applications in Windows](https://support.microsoft.com/en-us/windows/experience/startup-boot/configure-startup-applications-in-windows): **Settings > Apps > Startup**, Gerenciador de Tarefas, os níveis de impacto.
- [Run and RunOnce Registry Keys](https://learn.microsoft.com/en-us/windows/win32/setupapi/run-and-runonce-registry-keys) (2026-02-21).
- [schtasks create](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/schtasks-create) (2023-10-10): as duas definições de `ONLOGON` (linhas 79 e 126 do texto salvo), `/ru`, `/it`, `/rl`.
- [Security Contexts for Tasks](https://learn.microsoft.com/en-us/windows/win32/taskschd/security-contexts-for-running-tasks) (2020-02-20).
- [LogonTrigger object](https://learn.microsoft.com/en-us/windows/win32/taskschd/logontrigger) (2020-12-11).
- [TaskSettings.DisallowStartIfOnBatteries](https://learn.microsoft.com/en-us/windows/win32/taskschd/tasksettings-disallowstartifonbatteries), [TaskSettings.StopIfGoingOnBatteries](https://learn.microsoft.com/en-us/windows/win32/taskschd/tasksettings-stopifgoingonbatteries) e [TaskSettings.ExecutionTimeLimit](https://learn.microsoft.com/en-us/windows/win32/taskschd/tasksettings-executiontimelimit) (as três de 2020-12-11).
- [Microsoft Defender SmartScreen](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/) (2026-11-17).
- [SmartScreen reputation for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation) (2026-05-06).
- [Code signing options for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options) (2026-11-10).
- [Smart App Control Frequently Asked Questions](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions).
- [Smart App Control, Windows apps](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview) (2026-10-06).
- [Sign your app for Smart App Control compliance](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control) (2026-09-28).
- [App Control for Business](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/appcontrol) (2026-11-17): `VerifiedAndReputablePolicyState`.
- [Understanding App Control event IDs](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/operations/event-id-explanations) (2026-11-17).
- [Understand App Control script enforcement](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/design/script-enforcement) (2026-11-02).
- [Example App Control for Business base policies](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/design/example-appcontrol-base-policies) (2025-03-10).
- [Configure block at first sight in Microsoft Defender Antivirus](https://learn.microsoft.com/en-us/defender-endpoint/configure-block-at-first-sight-microsoft-defender-antivirus) (2026-09-02).
- [Unblock-File](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/unblock-file?view=powershell-7.6): `Zone.Identifier` com zona 3.
- [IAttachmentExecute](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nn-shobjidl_core-iattachmentexecute) (2021-07-22).
- [Deprecated features in the Windows client](https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features) (2026-12-14) e [Resources for deprecated features](https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features-resources) (2026-09-23): VBScript.
- [PE Format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format) (2026-09-10): subsistema 2 é GUI, 3 é caractere (console).
- [Busca do blog do Windows Insider por "startup app notification"](https://blogs.windows.com/windows-insider/?s=startup+app+notification): 12 anúncios de 2023-08-02 a 2026-07-27, todos lidos, nenhum sobre notificação de app novo na inicialização.

## Microsoft: Artifact Signing (antes Trusted Signing)

- [What is Artifact Signing?](https://learn.microsoft.com/en-us/azure/artifact-signing/overview) (2026-05-12).
- [Artifact Signing FAQ](https://learn.microsoft.com/en-us/azure/artifact-signing/faq) (2026-11-20).
- [Quickstart: Set up Artifact Signing](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart) (2026-05-21): os países; "Individual developers must be located in the United States or Canada."
- [Artifact Signing pricing](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/): Basic 9,99 USD e Premium 99,99 USD por mês, lidos do JSON `data-amount` da página; "brazil-south" também a 9,99; o aviso do IOF.

## Certificados e preços

- [CA/Browser Forum, Code Signing Baseline Requirements](https://cabforum.org/working-groups/code-signing/requirements/), versão 3.11.0 (2026-06-16).
- Certum: [Code Signing](https://shop.certum.eu/code-signing.html), [Open Source Code Signing in the Cloud](https://shop.certum.eu/open-source-code-signing-on-simplysign.html), [Standard Code Signing in the Cloud](https://shop.certum.eu/standard-code-signing-in-the-cloud.html), [EV Code Signing in the Cloud](https://shop.certum.eu/ev-code-signing-in-the-cloud.html) e [Code Signing, required documents](https://support.certum.eu/en/code-signing-required-documents/).
- SSL.com: [Code Signing](https://www.ssl.com/products/software-integrity/code-signing/), [IV](https://www.ssl.com/products/software-integrity/code-signing/iv/), [OV](https://www.ssl.com/products/software-integrity/code-signing/ov/), [EV](https://www.ssl.com/products/software-integrity/code-signing/ev/), [EV Sole Proprietor](https://www.ssl.com/products/software-integrity/code-signing/ev-sole-proprietor/) e [eSigner](https://www.ssl.com/products/software-integrity/signing-service/).
- [Sectigo, Code Signing](https://www.sectigo.com/ssl-certificates-tls/code-signing).
- SignPath Foundation: [início](https://signpath.org/), [condições](https://signpath.org/terms) e [como pedir](https://signpath.org/apply).
- **Não lidas:** DigiCert e GlobalSign. As páginas de preço não abriram sem JavaScript.
- Banco Central, PTAX de 2026-12-14, boletim "Fechamento PTAX", cotação de venda: [dólar](https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaDia(moeda=@moeda,dataCotacao=@dataCotacao)?@moeda='USD'&@dataCotacao='12-14-2026'&$format=json) R$ 5,7686 e [euro](https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaDia(moeda=@moeda,dataCotacao=@dataCotacao)?@moeda='EUR'&@dataCotacao='12-14-2026'&$format=json) R$ 6,1961.

## MITRE ATT&CK

- [T1547.001, Registry Run Keys / Startup Folder](https://attack.mitre.org/techniques/T1547/001/) (versão 2.1, 2026-11-04).
- [T1053.005, Scheduled Task](https://attack.mitre.org/techniques/T1053/005/) (versão 1.8, 2026-05-12).
- [T1543.001, Launch Agent](https://attack.mitre.org/techniques/T1543/001/) (versão 1.5, 2026-11-04).

## Anki

- [Release 26.11](https://github.com/ankitects/anki/releases/tag/26.11) (publicada em 2026-12-09): `anki-26.11-mac-apple.dmg` e `anki-26.11-win-x64.msi`, com os sha256 da página conferidos ([apêndice](apendice-os-experimentos.md)).
- Código na tag 26.11 (commit `3bd4480`): [`qt/aqt/addons.py`](https://github.com/ankitects/anki/blob/26.11/qt/aqt/addons.py), [`qt/mac/appnap.swift`](https://github.com/ankitects/anki/blob/26.11/qt/mac/appnap.swift), [`qt/mac/anki_mac_helper/__init__.py`](https://github.com/ankitects/anki/blob/26.11/qt/mac/anki_mac_helper/__init__.py), [`.github/workflows/release.yml`](https://github.com/ankitects/anki/blob/26.11/.github/workflows/release.yml) (notarização nas linhas 178 a 180 e 234 a 236; `azure/artifact-signing-action` v2.0.0 nas linhas 305 e 328).
- Código no `main` de 2026-12-14 (commit `90581f5`): a mesma busca por `appnap`.
- [Issue #5831, "Windows Smart App Control blocking Anki for some users"](https://github.com/ankitects/anki/issues/5831) (fechada em 2026-11-05).
- [PR #5854, "fix: Sign all Windows binaries in release package"](https://github.com/ankitects/anki/pull/5854) (integrado em 2026-11-05).
- [PR #5859, "feat: Support spawning Python subprocesses"](https://github.com/ankitects/anki/pull/5859) (integrado em 2026-12-14) e [issue #5723](https://github.com/ankitects/anki/issues/5723).

## Python e PyInstaller

- [Python 3.13.17](https://www.python.org/downloads/release/python-31317/) (lançado em 2026-10-21): o sha256 publicado do `python-3.13.17-embed-amd64.zip`.
- [4. Using Python on Windows](https://docs.python.org/3.13/using/windows.html) (2026-12-10): o pacote embutível, `python.exe` e `pythonw.exe`.
- [PyInstaller, `antivirus.md`](https://github.com/pyinstaller/pyinstaller/blob/develop/.github/ISSUE_TEMPLATE/antivirus.md) (último commit `aa02c3134c`, 2026-01-09).

## Este repo

- `complemento/item_de_login.py`, no commit `210573a0`: o agente de login do Mac e o atalho do Windows de hoje.
- `bridge/install_autostart.py`, em `2f3cadc0^`: a tarefa, o vigia, a chave `Run`, a pasta Inicializar e o `.vbs` do `bridge/` antigo.
