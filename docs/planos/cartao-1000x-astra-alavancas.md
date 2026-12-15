# Quatro ideias do dono para o [Cartão 1.000×](cartao-1000x-astra.md)

**Prioridade:** testar primeiro o resgate seletivo e o formato por código. Preservar o cache, cotar lote só para a fila sem pressa. Não alugar máquina agora. O melhor teste de texto abaixo ainda deixa menos de US$ 0,018 por mil para todo o resto.

Reanálise local, US$ 0, sem novas gerações. Fonte: `pi/bench-texto2`, `e915f0b5`, `prototipos/benchmark-texto/dados.js`. Usei os 60 itens de iniciante (36 inglês, 24 russo), `tirada=1`, ligando `cartoes.frase` a `frases.id`. Custos em **milionésimos de US$ por Frase enviada**, meta do Cartão inteiro 60. Os preços são observados; as combinações são simulações, não aprovações do dono.

## 1. Formato por código: sim, sem tirar o sentido do modelo

No Qwen 3.7 enxuto, contei **3.636 de 32.602 caracteres (11,2%)** em rótulos fixos. No 4o original, 5.676 de 42.921 (13,2%). Contei todas as respostas, inclusive recusadas, somando só `Front:`, `Back:`, `Pronunciation:`, `Literal:`, `Natural:`, `Gist:`, `Alignment:`, `Image:`, `Google Image Search Queries:` e `Source Context:` no início de linha. Isso não mede tokens nem economia líquida.

O motor já monta a nota. Testar um passo antes: pedir só valores em ordem definida pelo estilo, validar quantidade e tipos, montar títulos, separadores, numeração, fonte conhecida e Frase original quando obrigatória. Não mandar o modelo repetir a Frase se basta indicar um trecho inequívoco. Manter com ele a tradução, pronúncia, alinhamento, flexão ambígua, sentido, exemplo inventado e cena. Não remover a cena para economizar: a instrução enxuta não pede as buscas originais e pode encarecer a imagem. Cada 10 unidades extras no texto já derrubam o cenário de 56,725 do plano.

**Hipótese:** se saída for metade do custo e cair 10% em tokens líquidos, ganha 5% no texto (1,05×; 35,8 → 34,01), não 11% no Cartão. Estrutura de resposta, campos deslocados ou repetições podem anular tudo. Em meio dia, comparar as mesmas 60 com e sem montagem, incluindo custo da cena, tokens, recusas e campos trocados; testar os demais Níveis antes de adotar. Até US$ 0,02 de texto barato na primeira comparação; voto e juiz na rodada comum do plano.

## 2. Roteamento: vale resgatar falhas; não basta chamar concreto de fácil

Somei `pago_usd` das respostas escolhidas, inclusive tentativas internas, e dividi por 60. Modelos com instrução enxuta; “sem Cartão” é falha de validação, não avaliação pedagógica.

| Política simulada | Custo | Sem Cartão após a política |
|---|---:|---:|
| Luna sempre | 118,55 | 0 |
| Qwen 3.7 sempre | 35,80 | 3 |
| Qwen só em concretos, Luna no resto | 90,80 | 2 |
| Qwen e depois Luna nos três recusados | **42,55** | **0** |

A última linha soma 63 respostas já existentes, não supõe que o primeiro pedido seja gratuito. **2,79× contra Luna**, mas 19% acima de Qwen sozinho. Das 20 Frases por classe, o Qwen falhou em dois concretos, uma expressão e nenhum abstrato. Isso desaconselha roteamento apenas por classe. Não prova que o texto aceito esteja certo. A 42,55, somar os 13,725 visuais da aposta deixa **3,725** para voz, operação e erros não detectados. Não somar outra vez a reserva de resgate do plano.

**Teste, 1 dia:** selecionar o mais barato aprovado por Idioma e grupo; encaminhar de início os casos fora do grupo aprovado, sem pagar dois modelos. Usar sinais gratuitos como expressão descontínua, mais de uma ocorrência ou flexão ambígua. Depois, resgatar violações de Frase, Termo e campos. Comparar com sempre barato e sempre forte em Frases novas; auditar especialmente os fáceis aceitos que ensinam errado. Sem chamar uma IA paga só para rotear. US$ 0 para repetir a simulação, ~US$ 0,01 para 60 × dois textos nesses preços, mais juiz comum. Se o barato não passar na #1041, não usar nem nos fáceis sem prova separada.

## 3. Lote e cache: sim ao cache; lote depende da espera e do recibo

No 4o do motor, 86,4 mil tokens de entrada em cache × US$ 1,25 de desconto por milhão / 50 = **2.160** poupados por Cartão, de ~7.014 para 4.854 (1,45×). Esse ganho já entrou na base. Agrupar por Idioma, Nível e versão, pôr a instrução estável antes da Frase, sem inventar texto para atingir o mínimo do fornecedor. Não confundir com guardar respostas entre pessoas.

Se o fornecedor aceitar a tarifa de metade sobre o mesmo custo efetivo, **42,55 → 21,275** em lote integral; se metade do gasto puder esperar, **31,91**. Para 4o sem cache no lote, metade de 7.014 seria 3.507, apenas 1,38× contra o preço quente. Não transferir a tarifa da OpenAI ao Jev, Qwen ou gerador nem acumular descontos sem confirmação.

**Teste, meio dia + janela do fornecedor:** 50 pedidos idênticos por modalidade (frio, quente, lote), medir cobrança, acertos, atraso, falhas e duplicações. Até US$ 0,03 nos textos baratos; zero para verificar condições. Deixar o primeiro Cartão interativo de fora. Só adotar se a conta líquida cair e a fila tolerar o atraso.

## 4. Modelo aberto: testar no aparelho; máquina alugada não é custo zero

Um modelo com pesos disponíveis precisa de licença compatível e de passar no mesmo voto. Comparar **custo por entrega**, não preço por hora ativa. Exemplo de sensibilidade, não cotação: a US$ 0,30/h, custo = 300.000 / entregas por hora faturada, incluindo ociosidade e partida. Para empatar com o texto a 42,55, precisa de **7.051 Cartões/h**; para empatar com Jev a 210 por julgamento, **1.429 julgamentos/h**. Se só 5% pedem juiz, os 1.429 exigem ~28,6 mil Cartões/h de tráfego. A 20 Cartões/dia, manter essa máquina ligada custa US$ 0,36 por Cartão. Não vale reservar capacidade nesse volume.

Máquina própria também consome: a 50 W adicionais por 5 s e US$ 0,20/kWh, energia = **13,89** por inferência. Com 10% de resgate a 118,55, total de **25,75** antes de equipamento, distribuição e suporte (1,65× contra 42,55). A 30 s, só a energia seria 83,33. Não descontar energia do custo do usuário por ser invisível na API.

**Teste, 1–2 dias:** primeiro 60 textos ou 50 listas de fotos já salvas em equipamento existente, sem API nem aluguel. Medir potência incremental, tempo frio/quente, memória, tamanho do download, taxa de resgate e qualidade por Idioma. Se passar, estimar amortização e utilização com tráfego real; só então considerar teste pago autorizado. Reprovar se o ganho depender de máquina sempre cheia ou piorar o primeiro Cartão. A escolha local de fotos e o pré-filtro são apostas diferentes: se ainda chamar Jev, contar os dois custos.
