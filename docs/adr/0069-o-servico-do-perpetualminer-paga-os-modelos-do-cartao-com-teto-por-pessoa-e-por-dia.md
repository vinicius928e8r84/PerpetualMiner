# O serviço do PerpetualMiner paga os modelos do Cartão, com teto por pessoa e por dia

**Estado: aceito pelo dono em 15/12 (#1141).** Câmbio: US$ 1 = R$ 5,71. Construído até agora: só a operação "texto do Cartão", em `servico/worker/`, sem chave e sem publicação; nada na extensão, na Conexão ou no motor a chama.

O lançamento global é grátis, com a IA da própria pessoa (#1235). Este serviço não o segura, e os planos e os preços abaixo continuam provisórios.

O dono decidiu em 15/12 (comentário no mapa #1035): na versão paga, quem paga a IA dos cartões é ele, pela assinatura, por um serviço nosso no meio (o caminho B). A pilha barata é o **gpt-6-luna** com a instrução enxuta no texto e o **Jev** (TypeSafe) no juiz da foto (#1138). A chave do Jev não pode ir na máquina de cada pessoa. Este ADR diz que chaves esse serviço guarda, quanto ele deixa cada um gastar, o que acontece no teto e o que muda nos ADRs 0002, 0012, 0013, 0047 e 0059.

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
- **Limites de tamanho** em cada campo (a Frase até 500 caracteres, porque o motor não tem um limite a copiar; no máximo 24 fotos), recusados antes de qualquer gasto.

### 2. As chaves que o serviço guarda

| Fornecedor | Para quê | Quando entra |
|---|---|---|
| OpenAI | o texto (`gpt-6-luna`) e a imagem gerada de hoje (`gpt-image-2.5-flare`) | desde o começo |
| TypeSafe | o Jev, nas duas perguntas | desde o começo, **depois** de conferir os termos de uso (abaixo) |
| OpenRouter | o juiz de reserva (`qwen3.8-flash`, da Alibaba, com a miniatura e a resposta tipada), só quando o Jev cai | desde o começo, com o fornecedor fixado na Alibaba e `data_collection: "deny"` |
| o fornecedor da imagem barata | a imagem gerada | só se o vencedor do benchmark de imagem não for da OpenAI |

- **Três chaves no começo, não mais.** A reserva do juiz precisa estar pronta antes de o Jev cair, por isso a chave do OpenRouter entra já, com pouco crédito. Um fornecedor novo só entra quando um benchmark o escolhe.
- **O texto vai pela OpenAI direto, num projeto só do serviço** (decisão do dono), com limite de gasto próprio, separado do dos benchmarks (#1042).
- **O juiz de reserva é o `qwen3.8-flash`, não o `gpt-6-luna`** (decisão do dono: "se o Jev cair, o gpt-6-luna fica um juiz bem mais caro; o nosso segundo barato foi o outro lá"). No benchmark da foto (#1043), nos mesmos 50 Cartões, contando a imagem gerada dos Cartões sem foto:

  | Juiz | US$ por 1.000 Cartões, com a imagem gerada | en: empata ou ganha da foto de hoje | ru | Passa na régua |
  |---|---:|---:|---:|---|
  | Jev, um pedido por foto, 280 px | 0,51 | 80% | 88% | en e ru |
  | **`qwen3.8-flash`, miniatura, resposta tipada** | **1,05** | **97%** | **90%** | **en e ru**; no voto do dono, 18 de 20 pares |
  | `gpt-6-luna`, resposta tipada | 0,76 | 93% | 75% | **só en** |
  | `gpt-4.1-mini`, o de hoje | 7,47 | – | – | – |

  É o segundo mais barato que passou nos dois Idiomas, pelo critério do benchmark (custo com a imagem gerada, duas repetições). O `gpt-6-luna` não sai mais caro (US$ 0,76), mas não passou em ru em nenhum formato: a troca é pela régua. Em "a foto serve?", a reserva é mais fraca que o Jev (ficou com 12 fotos ruins em 33 casos difíceis; o Jev com 3), por isso ela só entra com o Jev fora do ar.
- **Pelo OpenRouter, onde ele foi medido**, fixado na Alibaba, que não treina com os dados e guarda até 30 dias (#1038). A Alibaba direto (Model Studio) também serve, trocando a chave e o endereço.
- **Voz: nenhuma chave.** O áudio continua saindo da máquina da pessoa, pela voz grátis do Google (US$ 0 em 100 de 100 falas, #1036). Cada pessoa usa a própria rede, o que espalha o limite. A voz paga ou no serviço só entra depois da pesquisa do áudio em escala (#1142).
- **Banco de imagens: nenhuma chave de fornecedor.** Quando existir (#1139, #1146), ele é armazenamento do próprio Cloudflare, ligado ao Worker, sem segredo de fora.
- **O agente** (a IA do PerpetualMiner que conversa) roda no mesmo serviço, pelo Workers AI (#1046), e não precisa de chave de fora. Os contadores dele somam no mesmo teto por pessoa; a forma fica para a spec do agente.
- **Onde as chaves nunca estão:** na extensão, na Conexão com o Anki, no motor, na Nuvem, no repositório, num log ou numa resposta. Um erro de fornecedor vira um código, como no ADR 0047.
- **O freio real é a conta do fornecedor**: crédito pré-pago sem recarga automática, ou limite de gasto no projeto (como na #1042). O teto global pode errar; o crédito que acaba não erra.
- **Condição do Jev.** O Jev está em acesso antecipado, e a documentação dele diz que a leitura de imagem ainda não tem qualidade de produção (#1043). Antes de ligar, alguém lê e anota aqui os termos da TypeSafe: se usa o conteúdo para treinar, quanto tempo guarda, onde processa. Sem isso, a tela de aceite e a política de privacidade não podem citá-la (#1046). Se o Jev não responde, o juiz passa ao `qwen3.8-flash` (pelo OpenRouter) na mesma operação e o Cartão não para; o que fazer com cada queda é requisito da spec do Cartão barato (#1057).

### 3. O teto

**O teto da pessoa é do plano, contado em Cartões por dia** (decisão do dono). Os valores de agora são provisórios ("algo do tipo", nas palavras do dono):

| Plano | Cartões por dia |
|---|---:|
| Teste grátis, até o 7º dia | 5 |
| Plano pago mais barato | 15 |
| Plano pago mais caro | 30 |

- **A tabela de planos é uma variável do Worker**: mudar um número ou acrescentar um plano não publica nada.
- **Um Cartão conta quando o serviço começa a fazê-lo**, e volta se ele falha. Com imagem gerada, conta como um.
- **Por dentro, o serviço conta em dólares**: o teto por rede, o global e o crédito do fornecedor são em dinheiro.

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

**Uma imagem gerada custa o mesmo que 80 Cartões com foto**, por isso o serviço conta em dólares por dentro e guarda o mecanismo de um limite de imagens.

**Os níveis de teto:**

| Nível | Quem é | Valor |
|---|---|---|
| Por pessoa, por dia | a Conta (o uid do Google) | o teto do plano dela, em Cartões (tabela acima) |
| Imagens geradas por pessoa, por dia | a Conta | o mecanismo fica; no começo, sem limite próprio além do teto do plano, até o caminho inteiro barato (#1148) medir quantos Cartões geram imagem |
| Por instalação, sem Conta | o identificador aleatório da instalação | só o primeiro Cartão (decisão do dono, #1052) |
| Por rede, por dia | o IP, só como HMAC com segredo, como no relato | 10 vezes o maior teto de plano, em dólares: uma casa ou uma escola cabe, uma fábrica de Contas não |
| Global, por dia | o serviço inteiro | em dólares, pela lista de clientes (abaixo), mais o crédito pré-pago de cada fornecedor |

- **"Pessoa" é a Conta**: um identificador de instalação se refaz reinstalando.
- **O teste de 7 dias pede a Conta Google e um cartão de crédito** (decisão do dono). O primeiro Cartão continua sem nada (#1052). Para os 7 dias, a pessoa entra com o Google e cadastra o cartão no Stripe; a cobrança é automática no 8º dia, e quem cancela antes não paga. O serviço lê o plano de cada Conta do registro da assinatura; como ele chega lá fica para o esforço dos planos.
- **O teto global sai da lista de clientes** (decisão do dono: "depende da minha lista de clientes"). O valor inicial é o gasto se todo mundo usar o plano inteiro: a soma, em cada plano, de pessoas × Cartões por dia, vezes o custo médio de um Cartão; acima disso só há abuso ou conta errada. O custo médio começa em US$ 0,003 (o caminho barato estimado na #1138, corte 0,60 do Jev com a imagem `low`, mais o texto, arredondado para cima). Exemplo: 100 pessoas no plano de 15 e 20 no teste dão (1.500 + 100) × US$ 0,003 = US$ 4,80 (R$ 27) por dia. O dono ajusta com a base real.
- **O dia vira à meia-noite de Brasília (UTC−3), para todo mundo**: um fuso escolhido pela pessoa dá dois dias a quem o troca.
- **Contar antes, acertar depois.** Antes de chamar o fornecedor, o serviço reserva o custo máximo da operação no contador (o pior caso de tokens pelo preço da tabela); quando o fornecedor responde, acerta pelo `usage` real. Dois pedidos ao mesmo tempo não passam juntos do teto. O Cartão repetido e o que volta em cada falha estão na [ADR 0070](0070-o-cartao-repetido-conta-um-so-e-o-dinheiro-incerto-fica-reservado.md).
- **A tabela de preços mora no serviço**, uma por modelo, e o custo gravado é o `usage` que o fornecedor devolveu vezes ela. Não repete o erro do motor de hoje, que anota a imagem 4,3 vezes mais barata (#1135).
- **Os valores são variáveis do Worker**, não código.

**O que muda quando o caminho inteiro barato for medido (#1148).** O teto da pessoa continua em Cartões; muda o custo médio do Cartão, e com ele o teto global e o por rede. Se o Cartão entregue sair mais de 2 vezes o estimado aqui (US$ 0,003 em média), os números dos planos voltam ao dono. A parte que gera imagem, que ninguém mediu no uso real, é o que mais pode mudar a conta; se ela estourar o global, o limite de imagens por dia ganha um valor.

### 4. O que acontece no teto

**O Envio espera o dia virar e a tela recomenda o plano de cima** (decisão do dono). Ele espera como no limite do plano do ChatGPT (ADR 0055), com um motivo próprio e a hora em que volta ("volta à meia-noite"). Quando há um plano com mais Cartões por dia, a tela o mostra ("no plano de cima são 30 Cartões por dia"); no teste, é o pago mais barato; no mais caro, só a hora. Quem tem a chave ou o plano do ChatGPT pode escolher "Usar a minha chave" para aquele Envio. O Envio nunca passa sozinho do serviço para a chave ou o plano (ADR 0013).

- **No limite de imagens**, quando ele tiver um valor, o Cartão que precisaria de imagem gerada espera junto com o Envio, como no teto do plano; ele não sai com uma foto que o Jev disse que não serve.
- **No teto por rede e no global**, o mesmo: espera, com a hora em que volta, sem recomendar plano, porque outro plano não muda nada ali. O teto global é o único que diz "o serviço está cheio hoje" em vez de "o seu dia acabou".
- **O primeiro Cartão sem Conta** que bate no teto por instalação recebe o convite para entrar com a Conta.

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
| 0002, só Frases sobem para a Nuvem | só `frases` sai do computador, para a Nuvem | **continua** para a Nuvem. Acrescenta: a Frase, o Termo e o Contexto de um Cartão passam pelo serviço e pelos fornecedores dele, sem ficar guardados; o serviço guarda só contadores. A tela de aceite antes do primeiro envio e a política de privacidade listam o Cloudflare, a OpenAI, a TypeSafe e o OpenRouter com a Alibaba, que vê as fotos só quando o juiz de reserva roda (#1046). |
| 0012, a chave da OpenAI tem um dono só | a chave da pessoa mora na Conexão e a Nuvem a replica | **continua** para a chave da pessoa. Acrescenta: as chaves do serviço são do dono do produto e nunca chegam ao computador de ninguém; a credencial do serviço segue as regras do cofre (nunca numa resposta, num log ou no pacote de diagnóstico), mas não sobe para a Nuvem. |
| 0013, quem paga a IA dos cartões | o plano do ChatGPT, a chave, ou parado | **um quarto pagador: o serviço**, pela assinatura ou pelo teste. A tabela `complemento/ia_dos_cartoes.py` ganha a linha do serviço, que paga também a imagem gerada. A regra fica igual e vale nos dois sentidos: o Envio nunca passa sozinho entre o serviço, o plano e a chave. Quem já usa a chave ou o plano continua com ela; o serviço é o pagador de fábrica só para quem não tem nenhum dos dois. O glossário (IA dos cartões) ganha a terceira forma quando o nome do serviço sair. |
| 0047, o motor nunca vê credencial | o motor pede por um `pedir` do chamador; o endereço de cada fornecedor vem do código | **continua inteiro.** O serviço entra como mais um adaptador em `engine/provedores.py`, com o endereço no código; a credencial fica na Conexão, que monta o `pedir`. O que muda é o pedido: pelo serviço, o motor manda o papel e os dados, não o modelo nem a instrução. |
| 0059, o teto do mês é por computador | conta o que a chave gasta | **continua**, e conta só a chave. Os Cartões pagos pelo serviço contam 0 nele, como os do plano; o teto do serviço é outro, por Conta e por dia. Custos mostra os dois sem misturar. |

## Opções descartadas

- **A chave do Jev no complemento**, cifrada ou escondida: qualquer pessoa a tira do pacote. Foi o que levou ao caminho B.
- **O serviço como repasse aberto** (o motor manda a instrução e o modelo): qualquer um usaria o crédito do dono para outra coisa.
- **Teto da pessoa em dólares** (o rascunho: US$ 0,10 por dia): o dono quer o teto do plano em Cartões, o que a pessoa entende e o plano vende.
- **O `gpt-6-luna` como juiz de reserva** (o rascunho): não passou na régua em ru (#1043). Fica o `qwen3.8-flash`, o segundo mais barato que passou depois do Jev.
- **O OpenRouter para o texto**: a OpenAI direto tira um intermediário do caminho das Frases (decisão do dono).
- **Uma assinatura grande do ChatGPT ou do Codex pagando o texto de todos** (pergunta do dono): os termos não deixam. Os Termos de Uso da OpenAI (em vigor desde 1/1/2026, <https://openai.com/policies/row-terms-of-use/>, lidos em 15/12/2026) valem para os "services for individuals" e dizem "You may not share your account credentials or make your account available to anyone else"; proíbem "Automatically or programmatically extract data or Output"; e mandam o uso por empresas e pela API aos Business Terms. (O ADR 0013 continua: cada pessoa usa o próprio plano.) Os descontos oficiais da API (Batch, background, Flex, compromisso anual) demoram horas ou pedem volume, e com o texto a US$ 0,0001 por Cartão só valem a conversa com uma base grande.
- **Teto por mês em vez de por dia**: quem bate no limite no dia 3 fica 27 dias sem Cartão.
- **Contar só pelo preço de tabela, sem o `usage`**: a tabela já errou 4,3 vezes na imagem (#1135).
- **Firebase App Check para barrar abuso**: não tem caminho para extensão (#1046).

## Riscos aceitos

- **O Jev em acesso antecipado** pode mudar de preço, de qualidade ou sair do ar. A reserva custa 2 vezes o Jev (US$ 1,05 contra 0,51 por 1.000 Cartões) e erra mais em "a foto serve?": com o Jev fora, mais Cartões saem com foto ruim. Ela põe mais um fornecedor no caminho das fotos.
- **Abuso com muitas Contas Google.** O cartão de crédito no teste encarece a fábrica de Contas; o teto por rede e o global seguram o resto, e o global faz todo mundo esperar num dia de ataque.
- **O teto em Cartões não olha o custo de cada um.** No plano de 30, com toda imagem gerada pelo modelo de hoje, são cerca de US$ 1,74 (R$ 9,94) por dia; com a `low`, US$ 0,20. O global segura, até o limite de imagens ganhar um valor.
- **O teto global depende da lista de clientes em dia**: se a base cresce e ele não, todos esperam no fim do dia.
- **Os números dos planos (5, 15 e 30) são provisórios**, uma ordem de grandeza do dono.
- **O dia em UTC−3** vira no meio da tarde para quem está na Ásia.
- **A parte que gera imagem não foi medida no uso real** (0 de 70 no motor de hoje; com o Jev decidindo, mais Cartões vão gerar).
- **Os números do texto foram medidos no OpenRouter.** Pela OpenAI direto, o cache e o preço podem mudar um pouco; a tabela de preços do serviço acompanha.

## O que fica para depois

- O preço e os planos da assinatura, o Stripe e como o plano de cada Conta chega ao serviço (fora do mapa #1035). Daqui saem só os Cartões por dia de cada plano e o teste com cartão de crédito.
- A forma do adaptador no motor e as operações exatas: na spec do Cartão barato.
- A voz no serviço, depois do #1142; o banco de imagens, depois do #1139 e do #1146.
- **O #11 ("Contas de IA por pessoa + provedores alternativos") fica separado**: é a pessoa usar a própria conta de outro fornecedor (a versão aberta, para os amigos); continua valendo, sem data.
