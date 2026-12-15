# O serviço do PerpetualMiner paga os modelos do Cartão, com teto por pessoa e por dia

**Estado: rascunho (#1141), esperando o aceite do dono.** As perguntas que são do dono estão marcadas com **[dono]** e têm a recomendação ao lado; o resto foi decidido no grilling como escolha técnica. Nada aqui está implementado. Câmbio: US$ 1 = R$ 5,71.

O dono decidiu em 15/12 (comentário no mapa #1035): na versão paga, quem paga a IA dos cartões é ele, pela assinatura, por um serviço nosso no meio (o caminho B). A pilha barata é o **gpt-6-luna** com a instrução enxuta no texto e o **Jev** (TypeSafe) no juiz da foto (#1138). O Jev não é da OpenAI, e a chave dele não pode ir na máquina de cada pessoa; o banco de imagens também precisa de um lugar que não é o computador. Este ADR diz que chaves esse serviço guarda, quanto ele deixa cada um gastar, o que acontece no teto e o que muda nos ADRs 0002, 0012, 0013, 0047 e 0059.

"O serviço do PerpetualMiner" é o nome provisório, em minúsculas e sem ser termo do glossário, até o dono escolher um (#1052).

## Decisão

### 1. O que é o serviço

Um Cloudflare Worker nosso, separado do Worker do relato e no mesmo esquema dele (#1046, `relato/worker/`): os segredos do Worker guardam as chaves, um Durable Object guarda só contadores, a observabilidade fica desligada e a publicação sai de um commit verde da `main`.

**Ele só faz as operações do Cartão, nunca repassa um pedido qualquer.** Cada operação tem um esquema fechado, como o do relato:

| Operação | O que entra | Quem responde hoje |
|---|---|---|
| texto do Cartão | Frase, Termo, Idioma, Nível, Estilo | `gpt-6-luna`, instrução enxuta |
| juiz da foto | Termo, Frase, até 24 endereços de foto | Jev, um pedido por foto, 280 px |
| a foto serve? | Termo, Frase, um endereço de foto | Jev |
| imagem gerada | Termo, Frase, Idioma | o vencedor do benchmark de imagem (#1044); até lá, a imagem de hoje |

- **A instrução de cada operação mora no serviço**, publicada do mesmo commit que o motor. O motor manda os dados do Cartão, nunca o texto da instrução. Assim o serviço não vira um modelo de graça para qualquer pedido, e o ciclo de ajuste do Jev (#1138) troca a instrução sem publicar o complemento.
- **O motor pede pelo papel, não pelo modelo.** Quem escolhe o modelo e a versão de cada operação é o serviço; o pedido não pode escolher um modelo caro.
- **Fotos só de hosts conhecidos.** O serviço busca e reduz a foto pelo endereço, e só de uma lista fechada de hosts (Openverse e Wikimedia hoje). Um endereço fora da lista é recusado.
- **Limites de tamanho** em cada campo (a Frase com o tamanho que o motor já aceita, no máximo 24 fotos), recusados antes de qualquer gasto.

### 2. As chaves que o serviço guarda

| Fornecedor | Para quê | Quando entra |
|---|---|---|
| OpenAI | o texto (`gpt-6-luna`), o juiz de reserva (`gpt-6-luna` com visão, se o Jev cair) e a imagem gerada de hoje (`gpt-image-2.5-flare`) | desde o começo |
| TypeSafe | o Jev, nas duas perguntas | desde o começo, **depois** de conferir os termos de uso (abaixo) |
| o fornecedor da imagem barata | a imagem gerada | só se o vencedor do benchmark de imagem não for da OpenAI |

- **Duas chaves no começo, não mais.** O texto, a reserva do juiz e a imagem de hoje cabem na mesma conta da OpenAI; um fornecedor novo só entra com uma chave nova quando um benchmark o escolhe.
- **[dono] Por qual conta passa o texto:** a OpenAI direto, num projeto só do serviço, ou o OpenRouter, onde o texto foi medido. A recomendação é a OpenAI direto (ver a página das perguntas).
- **Voz: nenhuma chave.** O áudio continua saindo da máquina da pessoa, pela voz grátis do Google (US$ 0 em 100 de 100 falas, #1036). Cada pessoa usa a própria rede, o que espalha o limite. A voz paga ou no serviço só entra depois da pesquisa do áudio em escala (#1142).
- **Banco de imagens: nenhuma chave de fornecedor.** Quando existir (#1139, #1146), ele é armazenamento do próprio Cloudflare, ligado ao Worker, sem segredo de fora.
- **O agente** (a IA do PerpetualMiner que conversa) roda no mesmo serviço, pelo Workers AI (#1046), e não precisa de chave de fora. Os contadores dele somam no mesmo teto por pessoa; a forma fica para a spec do agente.
- **Onde as chaves nunca estão:** na extensão, na Conexão com o Anki, no motor, na Nuvem, no repositório, num log ou numa resposta. Um erro de fornecedor vira um código, como no ADR 0047.
- **O freio real é a conta do fornecedor.** Cada conta tem crédito pré-pago sem recarga automática, ou limite de gasto no projeto (#1042 já faz assim nos benchmarks). O teto global do serviço (seção 3) pode errar; o crédito que acaba não erra.
- **Condição do Jev.** O Jev está em acesso antecipado, e a documentação dele diz que a leitura de imagem ainda não tem qualidade de produção (#1043). Antes de ligar, alguém lê e anota aqui os termos da TypeSafe: se usa o conteúdo para treinar, quanto tempo guarda, onde processa. Sem isso, a tela de aceite e a política de privacidade não podem citá-la (#1046). Se o Jev não responde, o juiz passa ao `gpt-6-luna` na mesma operação e o Cartão não para; o que fazer com cada queda é requisito da spec do Cartão barato (#1057).

### 3. O teto

**O teto é em dólares, não em Cartões.** O custo de um Cartão varia 80 vezes conforme gera ou não imagem, e muda a cada modelo trocado; um teto em dólares não precisa de revisão a cada troca. A tela traduz em Cartões ("dá uns 40 Cartões por dia").

**O custo de um Cartão hoje, pelos números medidos:**

| Peça | Por Cartão | De onde vem |
|---|---:|---|
| Texto, `gpt-6-luna` enxuta | US$ 0,00011 (en) a 0,00013 (ru) | medido no OpenRouter, 60 Frases (#1045, texto3) |
| Juiz da foto, Jev, um pedido por foto, 280 px | US$ 0,00051 | medido, 50 Cartões (#1138) |
| A foto serve?, Jev | US$ 0,00004 | medido (#1043) |
| Voz | US$ 0 | medido (#1036) |
| **Cartão com foto** | **cerca de US$ 0,0007 (R$ 0,004)** | soma; até US$ 0,0008 sem o cache do texto |
| Imagem gerada de hoje | + US$ 0,0573 (R$ 0,33) | medido, 18 imagens (#1044) |
| **Cartão com imagem gerada** | **cerca de US$ 0,058 (R$ 0,33)** | soma |

Um dia de uso cheio da Mineração automática são 20 Cartões por Idioma (`lib/mineracao-do-dia.js`); com dois Idiomas, 40 Cartões, cerca de US$ 0,03 (R$ 0,17) só com foto. **Uma imagem gerada custa o mesmo que 80 Cartões com foto**, por isso ela tem um limite próprio.

**Os níveis de teto:**

| Nível | Quem é | Valor |
|---|---|---|
| Por pessoa, por dia | a Conta (o uid do Google) | **[dono]** recomendado US$ 0,10 (R$ 0,57): uns 40 Cartões com foto e 1 imagem gerada |
| Imagens geradas por pessoa, por dia | a Conta | **[dono]** recomendado 1 |
| Por instalação, sem Conta | o identificador aleatório da instalação | só o primeiro Cartão (decisão do dono, #1052) |
| Por rede, por dia | o IP, só como HMAC com segredo, como no relato | 10 vezes o teto por pessoa: uma casa ou uma escola cabe, uma fábrica de Contas não |
| Global, por dia | o serviço inteiro | **[dono]** recomendado US$ 5 (R$ 29) por dia, mais o crédito pré-pago de cada fornecedor |

- **"Pessoa" é a Conta.** Sem Conta não há como contar uma pessoa: um identificador de instalação se refaz reinstalando. Se o teste de 7 dias pede ou não a Conta é pergunta do dono (a página das perguntas).
- **O dia vira à meia-noite de Brasília (UTC−3), para todo mundo.** Um fuso escolhido pela pessoa dá dois dias a quem o troca; o produto fala português. Se houver gente fora do Brasil, isto se revê.
- **Contar antes, acertar depois.** Antes de chamar o fornecedor, o serviço reserva o custo máximo da operação no contador (o pior caso de tokens pelo preço da tabela); quando o fornecedor responde, acerta pelo `usage` real. Dois pedidos ao mesmo tempo não passam juntos do teto. Uma falha devolve a reserva.
- **A tabela de preços mora no serviço**, uma por modelo, e o custo gravado é o `usage` que o fornecedor devolveu vezes ela. Não repete o erro do motor de hoje, que anota a imagem 4,3 vezes mais barata (#1135).
- **Os valores são variáveis do Worker**, não código: mudar o teto não publica nada.

**O que muda quando o caminho inteiro barato for medido (#1148).** O teto continua em dólares; muda a conta de quantos Cartões cabem nele. Se o Cartão entregue sair mais de 2 vezes o estimado aqui (US$ 0,0007 com foto), o valor por pessoa volta ao dono. A parte que gera imagem, que ninguém mediu no uso real, é o que mais pode mudar a conta; o limite de imagens por dia segura o gasto enquanto ela não for conhecida.

### 4. O que acontece no teto

**[dono]** Recomendado: **o Envio espera o dia virar**, como já espera o limite do plano do ChatGPT (ADR 0055). O Envio fica parado com um motivo próprio, a tela diz a hora em que volta ("volta à meia-noite"), e quem tem a chave ou o plano pode escolher "Usar a minha chave" para aquele Envio. O Envio nunca passa sozinho do serviço para a chave ou o plano (ADR 0013).

- **No limite de imagens**, o Cartão que precisaria de imagem gerada espera junto com o Envio, como no teto em dólares; ele não sai com uma foto que o Jev disse que não serve.
- **No teto por rede e no global**, o mesmo: espera, com a hora em que volta. O teto global é o único que diz "o serviço está cheio hoje" em vez de "o seu dia acabou".
- **O primeiro Cartão sem Conta** que bate no teto por instalação recebe o convite para entrar com a Conta, não uma espera.

### 5. Quem chama o serviço

**A Conexão com o Anki, que é onde o Envio roda.** A extensão nunca chama os modelos do Cartão.

- **Uma credencial do serviço por computador**, guardada no cofre da Conexão (`user_files/chaves/`, 0600), como o login do ChatGPT (ADR 0013): é a Conexão que a tem, porque o Envio roda com o Painel fechado.
- **Como ela nasce:** a extensão tem a sessão do Firebase (a Conta); ela troca o token da Conta, no serviço, por uma credencial ligada ao uid, e a entrega à Conexão pelo Pareamento (ADR 0011). O serviço confere o token pelas chaves públicas do Google. Sem Conta, a credencial nasce só com a instalação e vale o primeiro Cartão.
- **Ela não sobe para a Nuvem.** É deste computador, como o login do ChatGPT; outro computador da mesma Conta pede a sua. O teto é da Conta, então dois computadores somam no mesmo contador (ao contrário do teto do mês, ADR 0059).
- **Revogar é no serviço**: sair da Conta, Apagar tudo ou um abuso desligam a credencial lá; apagar o arquivo não basta, como na chave da OpenAI (ADR 0012).

### 6. O que o serviço guarda

Só contadores: gasto do dia por pessoa, por instalação, por rede e global, imagens do dia, e o estado da credencial. A chave de cada contador é um HMAC com segredo (do uid, da instalação, do IP), nunca o valor. A Frase, o Termo, o Contexto e as fotos passam pelo serviço para chegar ao fornecedor e não são gravados, nem em log. É o que o dono decidiu para o agente (#1052, decisão 2), valendo também para os Cartões.

## O que muda nos outros ADRs

| ADR | Hoje | Com este |
|---|---|---|
| 0002, só Frases sobem para a Nuvem | só `frases` sai do computador, para a Nuvem | **continua** para a Nuvem. Acrescenta: a Frase, o Termo e o Contexto de um Cartão passam pelo serviço e pelos fornecedores dele, sem ficar guardados; o serviço guarda só contadores. A tela de aceite antes do primeiro envio e a política de privacidade listam o Cloudflare, a OpenAI e a TypeSafe (#1046). |
| 0012, a chave da OpenAI tem um dono só | a chave da pessoa mora na Conexão e a Nuvem a replica | **continua** para a chave da pessoa. Acrescenta: as chaves do serviço são do dono do produto e nunca chegam ao computador de ninguém; a credencial do serviço segue as regras do cofre (nunca numa resposta, num log ou no pacote de diagnóstico), mas não sobe para a Nuvem. |
| 0013, quem paga a IA dos cartões | o plano do ChatGPT, a chave, ou parado | **um quarto pagador: o serviço**, pela assinatura ou pelo teste. A tabela `complemento/ia_dos_cartoes.py` ganha a linha do serviço, que paga também a imagem gerada (hoje só a chave paga). A regra fica igual e vale nos dois sentidos: o Envio nunca passa sozinho entre o serviço, o plano e a chave. Quem já usa a chave ou o plano continua com ela; o serviço é o pagador de fábrica só para quem não tem nenhum dos dois. O glossário (IA dos cartões) ganha a terceira forma quando o nome do serviço sair. |
| 0047, o motor nunca vê credencial | o motor pede por um `pedir` do chamador; o endereço de cada fornecedor vem do código | **continua inteiro.** O serviço entra como mais um adaptador em `engine/provedores.py`, com o endereço no código; a credencial fica na Conexão, que monta o `pedir`. O que muda é o pedido: pelo serviço, o motor manda o papel e os dados, não o modelo nem a instrução. |
| 0059, o teto do mês é por computador | conta o que a chave gasta | **continua**, e conta só a chave. Os Cartões pagos pelo serviço contam 0 nele, como os do plano; o teto do serviço é outro, por Conta e por dia. Custos mostra os dois sem misturar. |

## Opções descartadas

- **A chave do Jev no complemento**, cifrada ou escondida: qualquer pessoa a tira do pacote, e ela paga a conta do dono. Foi o que levou ao caminho B.
- **O serviço como repasse aberto** (o motor manda a instrução e o modelo): o endereço está no pacote, e qualquer um usaria o crédito do dono para outra coisa, só travado pelo teto.
- **Teto em Cartões**: um Cartão com imagem custa 80 com foto; o teto ou seria frouxo demais com imagem ou apertado demais sem ela.
- **Teto por mês em vez de por dia**: quem descobre o limite no dia 3 fica 27 dias sem Cartão. O dia é o que a Mineração automática já usa.
- **Contar só pelo preço de tabela, sem o `usage`**: a tabela já errou 4,3 vezes na imagem (#1135).
- **A extensão chamar o serviço**: o Envio roda na Conexão, com o Painel fechado.
- **Firebase App Check para barrar abuso**: não tem caminho para extensão (#1046).

## Riscos aceitos

- **O Jev em acesso antecipado.** Pode mudar de preço, de qualidade ou sair do ar; a reserva no `gpt-6-luna` custa uns 2 vezes mais no juiz (#1038) e não passou pela régua do dono.
- **Abuso com muitas Contas Google.** O teto por rede e o global seguram; o global faz todo mundo esperar num dia de ataque.
- **O dia em UTC−3** vira no meio da tarde para quem está na Ásia.
- **A parte que gera imagem não foi medida no uso real** (0 de 70 no motor de hoje, que aceita foto com nota 55; com o Jev decidindo, mais Cartões vão gerar). Até a medição, o limite de 1 imagem por dia pode deixar Cartões esperando.
- **Os números do texto foram medidos no OpenRouter.** Se o texto for pela OpenAI direto, o cache e o preço podem mudar um pouco; a tabela de preços do serviço acompanha.

## O que fica para depois

- O preço e os planos da assinatura (fora do mapa #1035).
- O nome do serviço, na tela de aceite (#1052).
- A forma do adaptador no motor e as operações exatas: na spec do Cartão barato.
- A voz no serviço, depois do #1142; o banco de imagens, depois do #1139 e do #1146.
- **O issue "Contas de IA por pessoa + provedores alternativos" (#11) fica separado.** Ele é a pessoa usar a própria conta de outro fornecedor (a versão aberta, sem planos, que o dono quer para os amigos). Os fornecedores do serviço são este ADR; o #11 continua valendo, sem data, para a chave da pessoa.
