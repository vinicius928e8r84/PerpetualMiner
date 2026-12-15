# 2. Mac: Gatekeeper, quarentena e notarização

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

## O que a Gatekeeper confere

Segundo o guia de segurança da Apple ("Gatekeeper and runtime protection in macOS", publicado em 2024-12-19), quando a pessoa baixa e abre *"an app, a plug-in, or an installer package from outside the App Store"*, a Gatekeeper confere três coisas:

- se o programa é de um desenvolvedor identificado;
- se foi notarizado pela Apple;
- se não foi alterado.

Ela também pede a aprovação da pessoa antes de abrir pela primeira vez um programa baixado. O mesmo guia diz ainda:

- *"all software in macOS is checked for known malicious content the first time it's opened, regardless of how it arrived on the Mac"*;
- a pessoa pode passar por cima da Gatekeeper, e ela pode ser desligada;
- quando preciso, a Gatekeeper abre o app de um lugar aleatório e só de leitura.

A página de suporte "Safely open apps on your Mac" (publicada em 2026-05-27) mostra o lado da pessoa:

- **App de desenvolvedor identificado, baixado fora da App Store:** a primeira abertura pergunta se ela tem certeza.
- **App que a Apple não conseguiu verificar ou de desenvolvedor não verificado:** a saída é ir a **System Settings > Privacy & Security**, rolar a tela e clicar em **Open Anyway**. É a "tela de susto" que o dono não quer.

Desde o Big Sur 11, nos Macs com Apple silicon, todo executável precisa de assinatura para rodar, mas *"a simple ad-hoc signature is sufficient"* (notas do Big Sur 11 sobre apps universais). A assinatura ad hoc deixa rodar. Ela não dá identidade e não passa pela Gatekeeper num arquivo baixado.

## A quarentena: quem marca o arquivo

A Gatekeeper age sobre o que chegou "baixado". A marca de baixado é o atributo de quarentena. Quem a põe é o programa que gravou o arquivo, conforme a chave `LSFileQuarantineEnabled` do `Info.plist` dele: *"whether the files this app creates are quarantined by default"*.

Para a Ponte, o que importa é como os arquivos dela chegam ao disco:

- **Pelo complemento, instalado pelo Anki.** O `Info.plist` do Anki 26.11 não tem `LSFileQuarantineEnabled`. O código de instalação de complementos (`qt/aqt/addons.py`, tag 26.11) faz o seguinte:
  - baixa com `client.get(...)` (linha 1115);
  - embrulha a resposta num `io.BytesIO` (linha 1224);
  - abre com `ZipFile` (linha 456);
  - grava com `zfile.extract` (linha 524).

  Não há menção a quarentena, `xattr` ou `Zone.Identifier` em `qt/` nem em `pylib/`. Os arquivos que o Anki grava **não recebem quarentena** pelo código do Anki ([apêndice, Experimento 6](apendice-os-experimentos.md)). Se o sistema marca por conta própria o que um app sem a chave grava, isso é **não provado** no Mac.
- **Pela extensão, pelo canal pareado.** A pesquisa [Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124) recomenda que a Ponte nova chegue pela extensão e pelo complemento, sem a Ponte baixar nada da internet. Nesse caminho, quem grava o arquivo é a Ponte ou a Conexão com o Anki. Vale a mesma conta: sem a chave, sem quarentena pelo código.
- **Por um download no navegador.** Um `.zip`, `.dmg` ou `.pkg` baixado no Safari ou no Chrome chega com quarentena. A Gatekeeper confere o que sair dele.

## Um `.py` rodado pelo Python do Anki, comparado com um binário nosso

**O `.py` rodado pelo `python3.13` do Anki.** O executável que o `launchd` roda é o `python3.13` de dentro do `Anki.app`. Ele foi lido no DMG oficial do Anki 26.11 ([apêndice, Experimento 2](apendice-os-experimentos.md)):

- é assinado por "Developer ID Application: Anki Software LLC (ZL66D3NMZM)", com runtime endurecido e carimbo de tempo da Apple de 2026-12-09;
- o workflow de lançamento do Anki notariza com os segredos `APPLE_NOTARY_*`;
- os direitos (entitlements) do `python3.13` incluem `disable-library-validation`.

O `.py` é um arquivo de dados para o Python. Não é *"an app, a plug-in, or an installer package"*, as três coisas que a Gatekeeper confere. Daí se espera **nenhum alerta da Gatekeeper** e **nenhum custo**. É inferência do texto da Apple; está **não provado** no Mac.

O preço desse caminho é a dependência:

- a Ponte depende do caminho do Anki (`/Applications/Anki.app/...`). Se a pessoa move, apaga ou atualiza o Anki, o caminho pode mudar;
- a versão do Python é a que o Anki traz. Isso é assunto da [Pesquisa: com que Python a Ponte roda fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1120).

**Um binário nosso** (um app feito com PyInstaller, Briefcase ou outra ferramenta):

- **Assinado com Developer ID e notarizado:** passa pela Gatekeeper. Se veio baixado, a pessoa vê só a pergunta da primeira abertura, com o nome do desenvolvedor.
- **Só com assinatura ad hoc, sem quarentena** (gravado pelo complemento ou pela extensão): pelo texto, a Gatekeeper não age. O painel de itens de login mostra o nome do executável ([parte 1](1-mac-o-item-de-login-e-o-nome.md)). É **não provado**.
- **Só com assinatura ad hoc, com quarentena** (baixado): é bloqueado. A pessoa só abre por **Privacy & Security > Open Anyway**.

## Notarização: preço e exigências

- **Só para membros.** A notarização está disponível só para membros do Apple Developer Program e do Enterprise Program. Uma conta gratuita não notariza (tabela "Compare memberships").
- **Preço.** O Apple Developer Program custa **99 USD por ano de assinatura**. Na conversão do dia, isso dá R$ 571,09 (PTAX de venda de 2026-12-14, R$ 5,7686). A Apple diz que os preços *"may vary by region and are listed in local currency during the enrollment process"*. **O preço em reais não foi lido**, porque só aparece durante a adesão.
- **Pessoa física.** Pede-se:
  - uma conta Apple com autenticação de dois fatores;
  - a maioridade;
  - o **nome legal** nos campos de nome. *"Your name will be displayed as the seller name of your apps on the App Store."*
  - pagar com o cartão de crédito da própria pessoa, se a adesão for como pessoa física.
- **Empresa.** Precisa ser pessoa jurídica, sem nome fantasia (*"We do not accept DBAs"*), e ter número D-U-N-S.
- **Requisitos técnicos.**
  - O programa é assinado com certificado **Developer ID** e com o runtime endurecido.
  - Desde 2023-11-01, o serviço só aceita o `notarytool` ou o Xcode 14 ou mais novo.
  - O serviço devolve um "ticket". Com ele, online ou grampeado (*stapled*) no `.dmg`, `.pkg` ou `.zip`, a Gatekeeper sabe que a Apple notarizou.
  - Desde o macOS 10.14.5, software com certificado Developer ID novo precisa ser notarizado para rodar.
- **Um `.py` solto não é notarizado.** A Apple notariza o que é assinado com Developer ID e embalado em `.dmg`, `.pkg` ou `.zip`. No caminho em que o `.py` roda pelo Python do Anki, quem já pagou e notarizou foi a Anki Software LLC.

## Resumo para o Mac

| Caminho | Gatekeeper | Nome no painel | Custo |
|---|---|---|---|
| `.py` pelo `python3.13` do Anki, chegando pelo complemento ou pela extensão | nenhum alerta (inferência) | "Anki Software LLC", ou "Anki" com `AssociatedBundleIdentifiers` (inferência) | R$ 0 |
| binário nosso, Developer ID e notarizado | pergunta da primeira abertura, se baixado | nosso app (com `SMAppService`) ou o nome no certificado | US$ 99 por ano |
| binário nosso, ad hoc, sem quarentena | nenhum (inferência) | nome do executável | R$ 0 |
| binário nosso, ad hoc, baixado | bloqueado até **Open Anyway** | nome do executável | R$ 0 |
