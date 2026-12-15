# Plano: o Cartão 1000x mais barato

Plano do mapa #1035, escrito em 15/12/2026 às 05:30 UTC. É só planejamento: nada foi rodado nem gasto para escrevê-lo. Cada número leva um selo: **medido** (saiu de uma rodada real, pelo que o provedor devolveu ou cobrou) ou **estimado** (conta feita aqui com peças medidas ou com preço de tabela). Câmbio: US$ 1 = R$ 5,71.

## Resumo para o dono

1. **A meta que uso é US$ 0,00006 por Cartão**, ou seis centavos de dólar por mil Cartões. É 1000 vezes menos que o Cartão com imagem gerada de hoje (US$ 0,0618, medido).
2. **Dá para chegar a 1000x, mas não é fácil, e trocar modelos não basta.** Só fecha com um banco de imagens compartilhado entre as pessoas, e ele só rende com muita gente usando.
3. **O texto e o juiz já têm o corte medido.** O texto fica cerca de 120 vezes mais barato (qwen3.7-flash) e o juiz, 59 vezes (Jev). O custo está medido; a qualidade ainda espera o seu voto.
4. **O problema é a imagem gerada.** Uma imagem de hoje (US$ 0,0573) custa o mesmo que 955 Cartões inteiros na meta. Se 1 em cada 100 Cartões gerar imagem, só isso já custa dez vezes a meta.
5. **Sem o banco, o máximo realista é este:**
   - Cartão com foto da internet: 70 a 140 vezes mais barato que o Cartão com foto de hoje.
   - Cartão com imagem gerada em um terço dos casos: 3 a 35 vezes mais barato, conforme o preço da imagem.
6. **Com o banco, a imagem gerada é paga uma vez por sentido de cada Termo** e as outras pessoas a reaproveitam. Para dar 1000x, o banco precisa atender 99 de cada 100 Cartões e a imagem precisa ficar umas 11 vezes mais barata. Com a imagem de hoje, 999 de cada 1.000.
7. **O teto é o texto.** Mesmo com a imagem de graça, o Cartão não passa de umas 1.500 vezes mais barato, porque o texto de cada Frase é sempre novo.
8. **O plano pede uma decisão sua:** os modelos baratos e o banco precisam de um serviço nosso no meio. Hoje cada pessoa paga a OpenAI com a própria chave ou com o plano do ChatGPT.
9. **O que falta medir custa de US$ 24 a 31** e leva uns 11 dias de trabalho dos agentes, mais uma hora sua de votos.
10. **Das ideias que você mandou, a que mais pode render é o quadro da cena do vídeo como imagem.** Custa zero e evita gerar imagem, mas falta medir em quais sites a captura não sai preta. As seis estão na seção 6.

## 1. A conta de hoje

### Cartão com foto da internet: US$ 0,0173 (medido)

Rodada da #1036: 50 Cartões reais pelo Envio de verdade, pelos tokens que a OpenAI devolveu vezes o preço publicado.

| Etapa | Modelo | Por Cartão | Selo |
|---|---|---:|---|
| Texto | gpt-4o | US$ 0,00446 | medido |
| Novas tentativas do texto | gpt-4o | US$ 0,00039 | medido |
| Busca das fotos | Openverse | US$ 0 | medido |
| Juiz da foto (24 fotos, 27,6 mil tokens) | gpt-4.1-mini | US$ 0,01242 | medido |
| Imagem gerada (0 de 50 Cartões) | gpt-image-2.5-flare | US$ 0 | medido |
| Áudio | voz grátis do Google | US$ 0 | medido |
| **Total** | | **US$ 0,0173 (R$ 0,10)** | medido |

- 87% da entrada do texto veio do cache, porque os Cartões saíram em sequência. Sem cache, o total sobe para US$ 0,0196 (estimado).
- Na página de voto, o dono marcou erro grave em 15 de 20 fotos, na de hoje e na barata. Este Cartão é barato, mas a foto não serve para Termo abstrato nem para expressão.

### Cartão com imagem gerada: US$ 0,0618 (medido) ou cerca de US$ 0,077 (estimado)

| Etapa | Por Cartão | Selo |
|---|---:|---|
| Texto (gpt-4o, 20 Cartões da #1044) | US$ 0,0045 | medido |
| Imagem de hoje, sem `quality` (18 imagens pelo OpenRouter) | US$ 0,0573 | medido |
| **Soma das duas peças** | **US$ 0,0618 (R$ 0,35)** | medido |
| Juiz da foto, que no motor roda antes de gerar | US$ 0,0124 | medido em outra rodada |
| Segunda pergunta do juiz (a foto serve ou é melhor gerar) | US$ 0,002 | estimado |
| **Caminho inteiro do motor** | **US$ 0,0766 (R$ 0,44)** | estimado |

- O motor anota US$ 0,01317 por imagem, 4,3 vezes menos do que ela custa (#1135).
- O worker `pm-custo-com-imagem` está medindo o caminho inteiro direto na OpenAI. Até as 04:57 UTC ele não tinha gasto nada.

### A média de hoje depende de quantos Cartões geram imagem

- **Medido:** 0 de 50 na #1036 e 1 de 50 no teste da foto. Com isso, a média fica em US$ 0,0173 a 0,0185.
- **Estimado:** se o motor gerasse para todo Termo abstrato e toda expressão (2 em cada 3 Cartões do conjunto de teste), a média seria US$ 0,0564.
- O motor quase nunca gera porque aceita foto com nota 55. O voto do dono diz que essas fotos não servem.

### A meta

**Meta: US$ 0,00006 por Cartão (R$ 0,00034), na média de todos os Cartões que uma pessoa cria, com as novas tentativas dentro.**

- **Base:** US$ 0,0618 ÷ 1000 = US$ 0,0000618, arredondado para baixo.
- **Por que esta base:** é a soma de duas peças medidas, e é o Cartão com a imagem que o dono aprova: em 15/12 ficou decidido que a imagem fica na qualidade de hoje (#1044).
- **Por que não US$ 0,0766:** parte dele é estimada. Se a medição em curso confirmar, a mesma meta vale 1.280x, então ela é a mais apertada das duas.
- **Por que não US$ 0,0173:** é o Cartão com a foto em que o dono viu erro grave. Contra ele, a meta vale 288x. As tabelas abaixo mostram as duas comparações.

## 2. A árvore de custo

```
custo médio do Cartão =
    texto
  + (parte dos Cartões que o banco não atende) × [ juiz da foto + (parte que gera) × preço da imagem ]
  + custo fixo do banco ÷ número de Cartões
```

Hoje não há banco: todo Cartão paga o texto e o juiz, e a imagem quando gera.

| Ramo | Hoje | Melhor peça já medida | Corte | O que falta |
|---|---:|---:|---:|---|
| Texto | US$ 0,00485 | US$ 0,00004: qwen3.7-flash com a instrução enxuta, mais uma reserva para os Cartões que a validação recusa | 120x | juiz forte e voto do dono |
| Juiz da foto | US$ 0,01242 | US$ 0,00021: Jev, 24 fotos de 280 px, resposta tipada | 59x | relatório do worker e voto do dono |
| Juiz com 8 fotos pré-filtradas | | US$ 0,00008 | 150x | estimado; falta medir o pré-filtro |
| Preço da imagem | US$ 0,0573 | US$ 0,0050: FLUX.2 klein 4B, que não passou | 11x | nenhuma barata passou até agora |
| Parte que gera imagem | 0 a 1 em 50 | não se sabe | | medir no uso real |
| Banco entre as pessoas | não existe | não existe | até 1.000x na imagem | tudo: é aposta |

- **O custo do texto e do juiz é medido; a aprovação não.** Os 120x e os 59x são o que o provedor cobrou. Nenhum dos dois passou ainda pelo voto do dono.
- **O texto do qwen3.7-flash é a soma de duas contas:** US$ 0,000036 medidos, mais US$ 0,000005 estimados para refazer com outro modelo os 3 de 36 Cartões em inglês que ficaram sem resposta válida.
- **O texto manda no teto.** US$ 0,0618 ÷ US$ 0,00004 = 1.545. Sobra para a imagem US$ 0,00002 por Cartão. Montar o formato do Cartão por código baixaria o texto para US$ 0,00003 (estimado) e subiria o teto para perto de 2.000.
- **A imagem gerada manda em todo o resto.** Cada 1% de Cartões que gera imagem soma US$ 0,00057 com a imagem de hoje e US$ 0,00005 com uma de US$ 0,005.
- **Nem o Cartão só com foto fecha a meta.** Texto e juiz baratos somam US$ 0,00009 a 0,00025, ou seja, 250x a 690x.

As 22 alavancas, cada uma com o ganho, o risco de qualidade, como medir e quanto custa medir, estão no [anexo das alavancas](cartao-1000x-fable-alavancas.md).

## 3. 1000x é alcançável?

**Sim no papel, com uma aposta grande: o banco de imagens. Sem ele, não.**

### Sem o banco: o máximo realista

Texto a US$ 0,00004 e juiz a US$ 0,00008 (8 fotos), mais a imagem gerada na proporção da linha. Tudo estimado com peças medidas. Cada célula traz o custo por Cartão e quantas vezes ele é mais barato que US$ 0,0618.

| Cartões que geram imagem | Imagem de hoje (US$ 0,0573) | `quality: medium` (US$ 0,0133, tabela) | Imagem barata (US$ 0,0050) |
|---|---:|---:|---:|
| Nenhum, só foto | US$ 0,00012 · 498x | igual | igual |
| 1 em 100 | US$ 0,00070 · 89x | US$ 0,00026 · 240x | US$ 0,00017 · 355x |
| 5 em 100 | US$ 0,0030 · 21x | US$ 0,00079 · 78x | US$ 0,00037 · 165x |
| 1 em 3 | US$ 0,0192 · 3x | US$ 0,0046 · 14x | US$ 0,0018 · 35x |

- **A linha "só foto" compara coisas diferentes.** Os 498x são contra o Cartão com imagem gerada. Contra o Cartão com foto de hoje (US$ 0,0173), são 140x, ou 69x com as 24 fotos já medidas (US$ 0,00025).
- **Com a imagem na qualidade de hoje em um terço dos Cartões, o corte é de 3x.** A imagem vira 99% do custo.
- **Sem trocar de fornecedor, o corte é de 5x.** O gpt-6-luna com a instrução enxuta mais o gpt-4.1-mini com miniatura e resposta tipada dão US$ 0,0036 por Cartão com foto.

### Com o banco: a combinação que dá 1000x

O banco guarda, por Idioma, Termo e sentido, a imagem que já foi escolhida ou gerada e aprovada. Quem cria um Cartão de um sentido que já está lá não paga juiz nem imagem.

| Passo | Conta | Por Cartão | Selo |
|---|---|---:|---|
| Texto barato | US$ 0,00485 ÷ 120 | US$ 0,00004 | custo medido, voto pendente |
| Imagem de hoje | | US$ 0,0573 | medido |
| Só gera 1 em 3; os outros 2 ficam com foto | ÷ 3 | US$ 0,0191 | aposta |
| Imagem 11 vezes mais barata, mais o juiz de 8 fotos | ÷ 11 | US$ 0,00175 | aposta: nenhuma passou |
| Banco atende 989 de cada 1.000 Cartões | ÷ 88 | US$ 0,00002 | aposta grande |
| **Total** | 0,00004 + 0,00002 | **US$ 0,00006 · 1.030x** | |

A imagem cai 3 × 11 × 88 ≈ 2.900 vezes; o texto, 120.

Quanto o banco precisa atender, conforme o preço da imagem (gerando em 1 de cada 3 Cartões que ele não atende):

| Imagem | 90% | 99% | 99,9% | Para fechar 1000x |
|---|---:|---:|---:|---|
| De hoje (US$ 0,0573) | 32x | 267x | 1.044x | 99,9%: cada imagem paga serve a 960 Cartões |
| `quality: medium` (US$ 0,0133) | 126x | 726x | 1.388x | 99,6%: cada uma serve a 226 |
| Barata (US$ 0,0050) | 287x | 1.075x | 1.480x | 98,9%: cada uma serve a 88 |

### Por que o banco é aposta, e não conta fechada

- **Uma pessoa aprende cada Termo uma vez.** O reaproveitamento só vem de outras pessoas. Num grupo de 10 pessoas, uma imagem serve no máximo a 10 Cartões, e a conta pede de 88 a 960.
- **Dá para encher o banco antes, pagando nós.** A Mineração automática do Iniciante só aceita palavra solta das listas de 1.500 palavras frequentes por Idioma. Encher o banco para essas 3.000 palavras custaria de US$ 7 a 77 (estimado: 4.000 sentidos, um terço deles com imagem gerada).
- **Esse custo fixo se divide pelos Cartões.** US$ 77 em 100 mil Cartões são US$ 0,00077 por Cartão, 13 vezes a meta. Para caber na meta, precisa de quase 4 milhões de Cartões com a imagem de hoje, ou de 350 mil com a barata.
- **Ninguém mediu quanto do uso real cai no banco.** Não sei que parte dos Cartões é de palavra frequente, nem quanto os Termos se repetem entre as pessoas.
- **Achar o sentido certo no banco pode errar.** Uma imagem do sentido errado é erro grave pela régua. O Jev pode fazer essa escolha só com texto, por cerca de US$ 0,00001 (estimado), e isso precisa de teste.
- **O banco exige um serviço nosso.** Hoje só as Frases vão para a Nuvem (ADR 0002) e quem paga a IA é a pessoa (ADR 0013).

### O que está medido e o que é aposta

| Peça | Custo | Qualidade |
|---|---|---|
| Texto 120x | medido (60 Frases, US$ 0,79) | pendente: `pm-bench-texto3` e voto |
| Juiz 59x com o Jev | medido (50 Cartões, US$ 0,10) | passa pelo juiz forte só com a opção "nenhuma serve"; voto pendente |
| Juiz com 8 fotos | estimado pelos tokens | com 8 fotos sem pré-filtro, o qwen não passou em russo |
| Imagem 11x | medido | não passou; a `quality: low` foi recusada pelo dono |
| `quality: medium` 4,3x | tabela, e a tabela já errou | nunca testada |
| Gerar só 1 em 3 | suposição | depende da busca melhor |
| Banco | nada medido | nada medido |

**Máximo realista, por horizonte:**

1. **Com o que está medido, depois dos votos:** Cartão com foto a US$ 0,00025, 69x contra o Cartão com foto de hoje.
2. **Com as apostas pequenas** (pré-filtro, imagem mais barata, gerar pouco): de 80x a 350x contra o Cartão com imagem, se até 5 em 100 gerarem.
3. **Com o banco e milhares de pessoas:** de 1.000x a 1.500x. O teto é o texto.

## 4. Experimentos, em ordem

**Critério de aprovação em todos:** a régua da #1041. Um juiz forte de outra família corta o que perde. O dono vota às cegas só nos finalistas. Passa o que empata ou ganha em pelo menos 80% dos pares, sem erro grave na amostra do dono. O que não passa fica como hoje naquela etapa.

### O que já está rodando

| Trabalho | O que responde | O que não responde | Teto |
|---|---|---|---|
| `pm-custo-com-imagem` | o custo real do Cartão com imagem e quantos Cartões o motor gera de verdade; fecha a base | | US$ 3 |
| `pm-bench-texto3` | se o qwen3.7-flash, o qwen3.8-flash e o gpt-6-luna passam; fecha o ramo do texto | cache e reserva | US$ 1,50, depois pergunta |
| `pm-bench-jev` | o Jev como juiz (parte no commit `6d2afc52`) e como segunda pergunta | o Jev com menos fotos | US$ 4,50 |
| `pm-pesq-busca-imagem` | busca por cena, Commons, pré-filtro SigLIP, regra de quando gerar | o custo no motor | grátis |
| `pm-bench-imagem3` | se alguma imagem barata passa, e se um pedido melhor ajuda (#1136) | `quality: medium` | US$ 3, depois pergunta |

### O que falta

| # | Experimento | Responde | Voto do dono | Custo | Prazo |
|---|---|---|---|---|---|
| 1 | Uso real: contar, no Histórico e nos Envios do grupo, os Termos de lista frequente, os repetidos entre pessoas e a mistura de concreto, abstrato e expressão | quanto o banco atenderia e quantos Cartões pedem imagem gerada | nenhum | grátis | 1 dia |
| 2 | A imagem de hoje com `quality: medium` contra a de hoje, 15 pares por Idioma e controles | se o corte de 4,3x passa; decide o conserto da #1135 | 20 pares, 10 minutos | US$ 5 | 1 dia |
| 3 | O Jev com as 8 e as 4 melhores fotos do pré-filtro, nos mesmos 50 Cartões | se o juiz cai de US$ 0,00021 para 0,00008 sem perder | só se o juiz forte aprovar | US$ 1 | meio dia |
| 4 | O caminho inteiro barato nos 50 Cartões: texto, busca, pré-filtro, Jev, e imagem só quando o Jev diz que nenhuma foto serve | o custo real por Cartão e quantos geram; é o voto que vale | 20 pares do Cartão inteiro, mais controles, 15 minutos | US$ 10 | 2 dias |
| 5 | Protótipo do banco com 100 Termos frequentes: chave por sentido, escolha do sentido pelo Jev, 50 Frases novas | se o banco acha o sentido certo e se a imagem do banco empata com a feita na hora | 20 pares, 10 minutos | US$ 5 a 10 | 3 dias |
| 6 | O quadro da cena: uma tabela de onde a captura funciona, por site, e 40 Frases de vídeos do YouTube com o quadro entre as candidatas | em quais sites o quadro existe, e se ele ganha da foto e evita a imagem gerada | um roteiro de 10 minutos nos sites com assinatura; 20 pares, 10 minutos | US$ 2 a 3 | 2 dias |
| 7 | O formato do Cartão montado por código, com a saída curta do modelo, em 60 Frases | se o texto cai mais 1,3x sem perder campo nenhum | só se o juiz forte aprovar | US$ 1 a 2 | 1 dia |

- **A ordem.** O 1 é grátis e diz se o banco vale a pena. O 2 e o 3 fecham peças do 4. O 5 só vale se o 1 mostrar repetição. O 6 e o 7 não dependem de nenhum outro.
- **O 4 espera os vencedores** do texto, do juiz, da busca e da imagem.
- **Um buraco na régua:** em 15 de 20 pares, a foto de hoje também tinha erro grave. "Sem erro grave" reprova qualquer juiz de foto, até um perfeito. O teste da foto usou "não ter mais erros graves que a de hoje". O dono precisa dizer qual vale no experimento 4.

## 5. Tickets propostos

Nenhum foi criado. Os que já existem e entram no plano: #1135 (preço e `quality` da imagem) e #1136 ("Image: None").

| # | Título | Pronto quando |
|---|---|---|
| 1 | Medir no uso real o que se repete entre as pessoas e o que pede imagem gerada | Um relatório com a parte dos Cartões em lista frequente, a repetição de Termos entre pessoas e a mistura por classe e por Fonte. Nenhuma Frase sai para fora. |
| 2 | Benchmark: imagem de hoje com `quality: medium` contra a de hoje | Custo cobrado por imagem e voto do dono em 20 pares, comentados na #1044. |
| 3 | Benchmark: o Jev com 8 e com 4 fotos pré-filtradas | Tabela com custo cobrado e acerto contra o juiz forte, comentada na #1043. |
| 4 | Benchmark do Cartão inteiro barato contra o de hoje | Custo cobrado por Cartão e por etapa, a parte que gerou imagem, e o voto do dono em 20 pares, comentados na #1035. |
| 5 | Decisão: um serviço nosso guarda as chaves dos modelos baratos e paga a conta | Um ADR que diz quem paga, o teto de gasto por pessoa e por dia, e o que muda nos ADRs 0002, 0013 e 0047. |
| 6 | Juiz da foto: miniatura, resposta tipada e a opção "nenhuma foto serve" | O motor manda miniaturas, recebe só o índice, e o juiz dos 50 Cartões custa no máximo US$ 0,0003 por Cartão. Com teste. |
| 7 | Texto do Cartão pelo modelo aprovado, com reserva quando a validação recusa | Os 60 Cartões do conjunto saem pelo modelo aprovado, nenhum fica sem Cartão, e o custo medido fica em até US$ 0,00005 por Cartão. Com teste. |
| 8 | Gerar imagem só quando o juiz diz que nenhuma foto serve | A regra da nota 55 sai. Nos 50 Cartões, a parte que gera imagem e o custo são medidos e comentados. Com teste. |
| 9 | Busca melhor: consulta por cena e Commons por conceito | O que o `pm-pesq-busca-imagem` recomendar entra no motor. Nos 50 Cartões, o juiz forte dá menos erros graves que na busca de hoje. |
| 10 | Pré-filtro grátis: 8 fotos para o juiz em vez de 24 | O juiz recebe no máximo 8 fotos, e o acerto nos 50 Cartões não cai. Só se o experimento 3 passar. |
| 11 | Protótipo do banco de imagens por Termo e sentido | 100 Termos no banco, 50 Frases novas, o acerto do sentido medido e o voto do dono em 20 pares. Fora do produto. |
| 12 | Banco de imagens no produto, começando pelas palavras frequentes do Iniciante | Só depois do 1, do 5 e do 11. Um Cartão de Termo que está no banco não chama juiz nem gera imagem, e guarda o crédito da foto. |
| 13 | Protótipo: o quadro da cena do vídeo como candidata a imagem do Cartão | A tabela de captura por site está pronta, e o voto do dono em 20 pares está comentado na #1043. Fora do produto. |
| 14 | Benchmark: o formato do Cartão montado por código, com a saída curta do modelo | 60 Cartões, o custo cobrado e a comparação campo a campo pelo juiz forte, comentados na #1045. Inclui a instrução em russo acima do mínimo do cache. |

## 6. As ideias do dono, avaliadas

A conta de cada uma está no [anexo](cartao-1000x-fable-alavancas.md#as-seis-ideias-do-dono).

| Ideia | Vale? | Ganho |
|---|---|---|
| Código antes do modelo | sim | texto 1,3x a 1,4x (estimado); menos Cartões recusados pela validação |
| Roteamento por dificuldade | sim, como seguro | deixa usar o modelo mais barato; o de cima também precisa ser barato |
| Lote e cache | em parte | o cache já está na conta (86% a 97% medidos); o lote só serve para encher o banco |
| Modelo aberto em máquina própria | não para texto e juiz | só compensa com milhões de Cartões por mês; serve para encher o banco e para o pré-filtro |
| Quadro da cena do vídeo | sim, medir primeiro | imagem a custo zero e menos imagem gerada; falha onde o vídeo tem proteção de cópia |
| Áudio da cena | não para o custo | o áudio já custa US$ 0 (medido); é ganho de qualidade, fora deste plano |

## Limites

O que este plano não sabe está no [fim do anexo](cartao-1000x-fable-alavancas.md#limites-e-o-que-eu-não-sei). O principal: ninguém mediu o uso real, e o custo do caminho com imagem direto na OpenAI ainda está sendo medido.
