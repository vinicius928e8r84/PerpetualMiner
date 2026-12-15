# 6. Assinaturas e preços

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

Os preços servem para a segunda metade da decisão 2 do dono, o instalador assinado, se ela voltar. Eles **não são necessários** para o caminho sem executável próprio ([parte 2](2-mac-gatekeeper-quarentena-e-notarizacao.md) e [parte 5](5-windows-smartscreen-sac-e-defender.md)).

## Como ler os valores em reais

Os reais foram calculados com a **PTAX de venda de fechamento de 2026-12-14**, do Banco Central: US$ 1 = R$ 5,7686 e € 1 = R$ 6,1961. A de 2026-12-15 ainda não tinha saído na hora da leitura. A página de preços da Azure lembra que a compra é uma transação internacional e que *"the final price is subject to exchange rates and the inclusion of IOF taxes"*. O valor final no cartão será maior que o da tabela.

## A regra que vale para todos os certificados de Windows

Os requisitos do CA/Browser Forum para assinatura de código (versão 3.11.0, de 2026-06-16) dizem duas coisas:

- **Chave em hardware.** Desde 2023-06-01, a chave privada fica num módulo de hardware (FIPS 140-2 nível 2 ou equivalente). Na prática, o certificado vem com um token USB ou fica num serviço na nuvem. Não existe mais o arquivo `.pfx` simples.
- **Validade máxima.** Um certificado emitido a partir de 2026-03-01 vale no máximo **460 dias**. A Certum aplica 459 dias desde 2026-02-27, e a Sectigo diz *"valid for up to 459 days"*.

Os planos de 2 a 5 anos vendem o período inteiro, com reemissões no meio.

## Mac

| Opção | Preço | Em reais por ano | Pessoa física no Brasil |
|---|---|---|---|
| Apple Developer Program (Developer ID e notarização) | 99 USD por ano | R$ 571,09 | sim, com conta Apple de dois fatores, maioridade e nome legal. A Apple fala em *"more than 220 countries or regions"*; a lista de países não foi lida |

Não há alternativa paga mais barata para notarizar. A notarização é só para membros ([parte 2](2-mac-gatekeeper-quarentena-e-notarizacao.md)).

## Windows

A tabela da Microsoft ("Code signing options for Windows app developers", 2026-11-10) resume assim:

| Opção | Custo | Disponível para | SmartScreen |
|---|---|---|---|
| Microsoft Store (MSIX) | grátis | mundo todo | sem avisos |
| Artifact Signing (antes Trusted Signing) | cerca de US$ 9,99 por mês | empresas nos EUA, Canadá, União Europeia e Reino Unido; pessoa física só nos EUA e no Canadá | a reputação se constrói; avisos no começo |
| OV | US$ 150 a 300 por ano | mundo todo | igual ao Artifact Signing |
| EV | a partir de US$ 400 por ano | mundo todo | *"Same as OV since 2024"* |
| Assinatura própria (*self-signed*) | grátis | — | bloqueia a instalação para o público |
| Sem assinatura | grátis | — | aviso forte; empresas podem bloquear de vez |

Os preços lidos nos próprios vendedores:

| Opção | Preço lido | Em reais por ano | Pessoa física no Brasil? | Observações |
|---|---|---|---|---|
| **Microsoft Artifact Signing**, Basic | US$ 9,99 por mês, com 5.000 assinaturas; US$ 0,005 por assinatura a mais. O preço da região "brazil-south" é o mesmo | R$ 691,54 (US$ 119,88) | **não**. *"Individual developers must be located in the United States or Canada."* Empresa brasileira também não: o Brasil não está na lista de países de empresas | É o que o Anki usa. O certificado do `Anki.exe` vale 3 dias (de 2026-12-07 a 2026-12-10; [apêndice, Experimento 5](apendice-os-experimentos.md)). O nome no certificado é o nome legal validado, sem nome livre |
| Microsoft Artifact Signing, Premium | US$ 99,99 por mês, com 100.000 assinaturas | R$ 6.921,63 | não | — |
| **Certum Open Source Code Signing in the Cloud** | € 49 ("€49.00 gross / €49.00 net") | R$ 303,61 por emissão | **sim, e só pessoa física** | Exige um projeto de código aberto público que mostre a ligação da pessoa com ele. O certificado leva "Open Source Developer" no nome e na organização. *"If Certum determines that the certificate is being used to sign software distributed commercially, the certificate will be revoked."* A validade não está na página. A chave fica na nuvem (SimplySign, com app de celular), com limite de 5.000 assinaturas por mês |
| **Certum Standard Code Signing in the Cloud** | € 209 (1 ano), € 319 (2 anos), € 419 (3 anos) | R$ 1.294,98 (1 ano); R$ 865,39 por ano no plano de 3 anos | sim: aceita *"natural person data"* | Documentos de pessoa física: verificação automática, em cartório ou por foto segurando o documento, mais uma conta de consumo no nome da pessoa |
| **SSL.com IV** (validação individual) | US$ 129 (1 ano), caindo até US$ 96,75 por ano no plano de 5 anos | R$ 744,15 (1 ano); R$ 558,11 por ano em 5 anos | provável: *"no business registration required"*, *"government-issued ID required"*. Se aceita quem mora no Brasil **não foi achado** na página | Precisa de lugar para a chave. O **eSigner** (nuvem) custa a partir de US$ 15 por mês (240 assinaturas), ou seja, US$ 180 por ano, e o plano anual economiza "mais de 25%". O **YubiKey** custa US$ 249 numa página e US$ 379 em outra. A validação padrão leva 3 a 5 dias e termina com uma ligação para um telefone listado; a de 2 dias úteis custa US$ 599 a mais |
| SSL.com IV + eSigner mensal | US$ 309 por ano | R$ 1.782,50 | idem | — |
| SSL.com IV + YubiKey | US$ 378 ou US$ 508 no primeiro ano | R$ 2.180,53 ou R$ 2.930,45 | idem | o token é comprado uma vez |
| SSL.com OV | os mesmos valores do IV | — | não: é para organização | — |
| **SSL.com EV Sole Proprietor** | US$ 359 (1 ano), caindo até US$ 201,04 por ano em 5 anos | R$ 2.070,93 (1 ano) | provável: *"no registered business entity required"*; o país não foi achado | Mesmo efeito no SmartScreen que o OV desde 2024 |
| SSL.com EV | US$ 349 (1 ano), caindo até US$ 149 por ano em 5 anos | R$ 2.013,24 (1 ano); R$ 859,52 por ano em 5 anos | não: organização | — |
| Certum EV Code Signing in the Cloud | € 379 (1 ano), € 599 (2 anos), € 825 (3 anos) | R$ 2.348,32 (1 ano) | não: *"Data in the certificate: organization data"* | — |
| Sectigo | *"starts at $536.25 per year when customers choose the five-year option"* | R$ 3.093,41 | não: *"Both OV and EV certificates verify your organization"* | Um token novo vai pelo correio todo ano |
| **SignPath Foundation** | grátis para código aberto | R$ 0 | não se aplica: o certificado é da fundação | O certificado é emitido para a SignPath Foundation, que vira **o editor que a pessoa vê** e pode revogá-lo. Exige licença aprovada pela OSI *"without commercial dual-licensing"*, nenhum componente proprietário, projeto mantido e já lançado, e que quem assina seja o time que desenvolve. Diz também que o software *"must not modify the user's system configuration without proper warnings"* e precisa oferecer desinstalação |

Não foram lidos os preços da DigiCert e da GlobalSign, porque as páginas não abriram sem JavaScript.

## O que cada caminho compra

- **No Mac:** os US$ 99 compram o fim do bloqueio da Gatekeeper para um programa nosso baixado, e o nome do nosso app no painel de itens de login. Não compram o fim da notificação de item em segundo plano nem do interruptor ([parte 1](1-mac-o-item-de-login-e-o-nome.md)).
- **No Windows:** qualquer certificado válido compra a passagem pelo Controle Inteligente de Aplicativos. Também troca o *"Windows protected your PC"* pelo aviso de "não reconhecido" com o nome do editor. Nenhum certificado compra reputação imediata no SmartScreen: *"several weeks and hundreds of clean installs"*. O EV não muda isso desde 2024.
- **O nome que aparece é o nome legal.** No IV e no EV Sole Proprietor da SSL.com, no Standard e no Open Source da Certum e no Developer ID de pessoa física da Apple, o certificado leva o nome verificado da pessoa. Para o dono, isso quer dizer **o nome legal do dono em todo instalador** e na tela de quem instala. A única opção sem o nome do dono é a SignPath Foundation, que põe o nome dela.

## Combinações para a decisão 2, por ano

| Combinação | Em reais |
|---|---|
| Mac (Apple) + Windows Certum Open Source, se aceito | R$ 571,09 + R$ 303,61 = **R$ 874,70** |
| Mac (Apple) + Windows Certum Standard, plano de 3 anos | R$ 571,09 + R$ 865,39 = **R$ 1.436,48** |
| Mac (Apple) + Windows Certum Standard, 1 ano | R$ 571,09 + R$ 1.294,98 = **R$ 1.866,07** |
| Mac (Apple) + Windows SSL.com IV + eSigner mensal | R$ 571,09 + R$ 1.782,50 = **R$ 2.353,59** |
| Mac (Apple) + Windows SignPath Foundation, se aceito | R$ 571,09 + R$ 0 = **R$ 571,09** |
| Só o caminho sem executável próprio | **R$ 0** |
