# Anexo: as alavancas do Cartão 1000x

Anexo do [plano do Cartão 1000x](cartao-1000x-fable.md), de 15/12/2026. Lista cada alavanca da árvore de custo com o ganho, o risco de qualidade, como medir e quanto custa medir. No fim, avalia as seis ideias que o dono mandou durante o trabalho.

**Selos do ganho:** *medido* é o que o provedor cobrou numa rodada real; *tabela* é o preço publicado, que já errou duas vezes na imagem; *estimado* é conta feita aqui; *aposta* não tem medição nenhuma. Um ganho medido no custo não diz que a qualidade passou: isso está na coluna do risco.

## Texto (hoje US$ 0,00485 por Cartão, medido)

| # | Alavanca | Ganho | Risco de qualidade | Como medir | Custo para medir |
|---|---|---|---|---|---|
| 1 | Trocar o gpt-4o pelo qwen3.7-flash | 95x a 117x, medido | 2 de 36 Cartões em inglês ficaram sem resposta válida; o juiz forte ainda não julgou | `pm-bench-texto3`, depois o voto do dono | em curso, US$ 1,50 |
| 2 | Instrução enxuta | 1,2x a 1,4x no mesmo modelo, medido | ela tira do texto o pedido de imagem e as consultas de busca, que passam a vir de outro lugar; 3 de 36 sem resposta válida | o mesmo | o mesmo |
| 3 | Cache da instrução | já está nos números: de 86% a 97% da entrada veio do cache, medido. Sobra o russo enxuto, que ficou em 0% porque a instrução tem menos de 1.024 tokens: 1,6x nele, estimado | nenhum. Com Cartões espaçados o cache some, e o texto fica 1,4x mais caro | 24 Cartões em russo com uma instrução que passe do mínimo | menos de US$ 0,01 |
| 4 | Formato por código (ideia 1 do dono) | 1,3x a 1,4x, estimado | baixo no formato; médio se a pronúncia sair de dicionário | experimento 7 | US$ 1 a 2 |
| 5 | Reserva e roteamento por dificuldade (ideia 2) | 3x contra usar o gpt-6-luna em tudo, estimado | baixo: o Cartão difícil sobe de modelo | grátis, com os dados do `pm-bench-texto3` | grátis |
| 6 | Lote (ideia 3) | até 2x, tabela | nenhum no Cartão; o Cartão deixa de sair na hora | conferir quais provedores têm lote e se soma com o cache | grátis |
| 7 | Reuso do texto entre pessoas, para a mesma Frase e o mesmo Termo | não se sabe; aposta | baixo se a chave for a Frase inteira com o Nível | experimento 1 do plano | grátis |
| 8 | Modelo próprio numa máquina nossa (ideia 4) | nenhum nesta escala, estimado | alto: modelo pequeno, sem medição | não medir agora | |

## Juiz da foto (hoje US$ 0,01242 por Cartão, medido no motor)

No teste da foto, o juiz de hoje saiu a US$ 0,00721, porque o teste mostrou menos fotos que o motor. Os ganhos abaixo dizem contra qual dos dois foram contados.

| # | Alavanca | Ganho | Risco de qualidade | Como medir | Custo para medir |
|---|---|---|---|---|---|
| 9 | Modelo menor com resposta tipada (qwen3.8-flash, glm-5.3-flash) | 9x contra o teste, medido | no voto do dono, empatou ou ganhou em 18 de 20 pares | feito (#1043) | |
| 10 | Jev | 23x com a foto cheia e 59x com 280 px, contra o motor; medido | pelo juiz forte, passa nos dois Idiomas só com a opção "nenhuma foto serve"; 3 de 50 Cartões ficam sem foto | `pm-bench-jev`, depois o voto do dono | em curso, US$ 0,16 gastos |
| 11 | Foto menor, menos tokens por foto | 1,8x com 600 px no gpt-4.1-mini; 2,5x com 280 px no Jev; medido | no gpt-4.1-mini, um erro grave a mais em russo; no Jev, o mesmo acerto | feito | |
| 12 | Menos fotos por juiz | 24 para 8: 1,8x no qwen, medido; 2,5x no Jev, estimado. 24 para 4: 4x, estimado | sem pré-filtro, com 8 fotos o qwen passou no corte só em inglês, apesar dos 90% em russo; com 4, caiu para 80% e 75% | experimento 3 | US$ 1 |
| 13 | Pré-filtro grátis antes do juiz | é o que permite a 12; pular o juiz quando o filtro tem certeza daria até 2x a mais, aposta | a foto boa pode ficar de fora das 8 | `pm-pesq-busca-imagem` mede o SigLIP | grátis |
| 14 | Busca melhor (cena, Commons por conceito) | não corta custo; corta erro grave e a parte que gera imagem | é o ganho de qualidade que o voto do dono pediu | `pm-pesq-busca-imagem` | grátis |

- **Pré-filtro por embedding pago não vale.** Pela pesquisa de 10/12, custa de US$ 0,0024 a 0,0039 por 24 fotos, dez vezes mais que o próprio Jev. Só vale de graça: com os dados que o Openverse já devolve, ou com o SigLIP rodando num servidor nosso.
- **O motor não roda modelo.** O complemento do Anki só usa a biblioteca padrão do Python (ADR 0050). O pré-filtro com modelo fica no serviço nosso.
- **A busca melhor pode custar um pedido a mais.** Com a instrução enxuta, as consultas de busca saem do texto. Pedir a cena à parte custaria perto de US$ 0,00001 por Cartão (estimado), só para os Cartões que o banco não atende.

## Imagem gerada (hoje US$ 0,0573 por imagem, medido)

| # | Alavanca | Ganho | Risco de qualidade | Como medir | Custo para medir |
|---|---|---|---|---|---|
| 15 | Gerar menos vezes | cada 1% de Cartões que gera custa US$ 0,00057; de 1 em 3 para 1 em 100 são 33x, aposta | a foto não serve para Termo abstrato: o dono viu erro grave em 15 de 20 | experimentos 1 e 4 | grátis e US$ 10 |
| 16 | Modelo de imagem mais barato | até 11x (US$ 0,0050), medido | nenhum passou: o FLUX.2 klein 4B ficou em 56% em russo | `pm-bench-imagem3`, depois o voto do dono | em curso, US$ 3 |
| 17 | `quality: medium` explícito no modelo de hoje | 4,3x, tabela | nunca testado; a `low` (9,6x) foi recusada pelo dono | experimento 2 | US$ 5 |
| 18 | Imagem menor (512 px) | 4x no klein, medido | alto: 33% em russo | não repetir | |
| 19 | Pedido de imagem melhor (#1136) | não corta custo | corrige o texto escrito na imagem, erro grave em 6 de 9 Cartões em inglês; pode fazer um modelo barato passar | `pm-bench-imagem3` compara os dois pedidos | em curso |
| 20 | Banco de imagens por Termo e sentido, entre as pessoas | 88x a 960x na imagem, aposta | sentido errado é erro grave; uma imagem ruim se repete para todos, e uma aprovada também | experimentos 1 e 5 | grátis e US$ 5 a 10 |
| 21 | Encher o banco em lote, numa placa de vídeo alugada por hora (ideia 4) | 10x ou mais no custo fixo do banco, aposta | o mesmo do modelo aberto, que ainda não passou | só depois de um modelo aberto passar | US$ 2 a 5 |
| 22 | O quadro da cena do vídeo como candidata a imagem (ideia 5) | imagem a custo zero onde a captura funciona; cada 1% de Cartões que deixa de gerar poupa US$ 0,00057; aposta | cena fraca (rosto falando, tela escura), legenda dentro do quadro | experimento 6 | US$ 2 a 3 |

## O que não é alavanca, mas é condição

| # | Condição | Por quê |
|---|---|---|
| 23 | Um serviço nosso entre a pessoa e os modelos | O qwen, o Jev e a fal não são da OpenAI, e o motor nunca vê uma chave (ADR 0047). O banco também mora nele. A pesquisa da #1046 recomendou um Cloudflare Worker. Ele não corta custo: sem ele, as alavancas 1, 10, 13, 16 e 20 não entram no produto. |

## As seis ideias do dono

### 1. Código antes do modelo: vale

**O que medi de graça:** a divisão do texto de 60 Cartões reais do qwen3.7-flash com a instrução enxuta, em média 543 caracteres por Cartão.

| Parte do Cartão | Parte do texto | Quem pode escrever |
|---|---:|---|
| Cabeçalho e contexto | 4% | código: é cópia da entrada |
| Frente (a Frase com o Termo marcado) | 8% | código, quando o Termo aparece igual na Frase |
| Verso (Termo e pronúncia fonética) | 4% | dicionário, para palavra solta |
| Pronúncia aportuguesada | 10% | modelo; regra de código é arriscada |
| Literal, Natural e Gist | 39% | modelo: é o julgamento |
| Alinhamento | 28% | código, se o modelo marcar os cortes na Frase e na tradução literal |

- **Ganho:** a saída é 75% do custo do texto em inglês (medido). Tirar o alinhamento repetido, o cabeçalho e a Frente corta cerca de 35% da saída e uns 25% do texto: de US$ 0,00004 para US$ 0,00003 (estimado). O teto do plano sobe de 1.545x para cerca de 2.000x.
- **Ganho de qualidade:** o formato feito por código não erra o formato. Hoje a validação recusa a primeira resposta em 4 de 36 Cartões do gpt-4o, e 3 de 36 do qwen ficam sem resposta válida.
- **Risco:** baixo no cabeçalho, na Frente e no alinhamento. Médio na pronúncia por dicionário: expressão e palavra com duas pronúncias pedem o modelo.
- **Como medir (experimento 7 do plano):** 60 Cartões com a saída curta, montados por código, comparados campo a campo com os de hoje pelo juiz forte. Custa de US$ 1 a 2, quase tudo do juiz.
- **A instrução enxuta já fez parte disto:** ela tirou do texto o pedido de imagem e as consultas de busca, que eram 31% da saída na instrução de hoje.

### 2. Roteamento por dificuldade: vale como seguro, não como multiplicador

- **Onde ajuda:** deixa usar o modelo mais barato mesmo que ele falhe às vezes. O qwen3.7-flash deixou 3 de 36 Cartões em inglês sem resposta válida; mandar só esses ao gpt-6-luna soma US$ 0,000005 por Cartão (estimado). Contra usar o gpt-6-luna em tudo (US$ 0,00012), são 3x.
- **A regra que a conta impõe:** o degrau de cima também precisa ser barato. Cada 1% de Cartões mandado a um modelo do preço do gpt-4o soma US$ 0,000045, três quartos da meta. Com o gpt-6-luna, cada 10% soma US$ 0,000012.
- **No juiz:** o Jev devolve a confiança da escolha. Subir para um juiz maior só quando ela é baixa custa US$ 0,00008 a cada 10% de Cartões. Só vale se a confiança baixa prever o erro.
- **Na imagem:** é a alavanca 15. Termo concreto fica com foto, e só o difícil gera imagem.
- **Risco:** baixo. O perigo é o roteador achar fácil um Cartão difícil.
- **Como medir, de graça:** nos dados do `pm-bench-texto3`, ver se os erros do modelo barato se juntam numa classe (concreto, abstrato, expressão) ou num Idioma. Nos dados do `pm-bench-jev`, ver se a confiança baixa prevê a escolha errada.

### 3. Lote e cache: o cache já está na conta; o lote só serve para o banco

- **Cache, medido:** nas rodadas do texto, de 86% a 97% da entrada já veio do cache. O ganho não é novo: está dentro dos US$ 0,00004.
- **Cache, o que sobra:** em russo, a instrução enxuta tem menos de 1.024 tokens, o mínimo para o cache, e ficou em 0%. Por isso o russo saiu mais caro que o inglês (US$ 0,000039 contra 0,000034) com uma resposta menor. Com uma instrução que passe do mínimo, cairia para cerca de US$ 0,000025 (estimado). Medir custa menos de US$ 0,01.
- **Cache, o cuidado:** ele dura minutos. Cartões de um mesmo Envio pegam; Cartões espaçados não. Num serviço nosso, todas as pessoas dividem a mesma instrução, e o cache fica quente mais tempo.
- **Lote:** o desconto publicado é de metade, com resposta em até 24 horas. Não serve para o Envio que a pessoa espera na tela. Serve para encher o banco e para o que puder esperar. No melhor caso, tira US$ 0,00002 por Cartão.
- **Não conferi** quais provedores dos modelos baratos têm lote, nem se o desconto soma com o do cache.

### 4. Modelo aberto em máquina própria: não vale para o texto nem para o juiz; vale para encher o banco

- **Texto e juiz:** o preço por uso dos modelos baratos já é quase o preço da máquina, dividido entre muitos clientes. Uma placa de vídeo alugada o mês inteiro custa pelo menos uns US$ 200 (suposição de US$ 0,30 por hora, não conferida). Isso paga o texto de 5 milhões de Cartões a US$ 0,00004. Um grupo de 10 pessoas faz perto de 70 mil Cartões por ano.
- **Quando revisitar:** acima de alguns milhões de Cartões por mês, e só com um modelo aberto que tenha passado no benchmark. Dos candidatos do texto, dois estão marcados como abertos: o DeepSeek V4 Flash e o Gemma 4 26B.
- **No computador da pessoa:** não. O complemento não roda modelo (ADR 0050), e a pesquisa da #1046 descartou o modelo no navegador.
- **Onde vale, 1:** o pré-filtro das fotos (SigLIP) num servidor nosso, sem custo por Cartão. O `pm-pesq-busca-imagem` está medindo a qualidade.
- **Onde vale, 2:** encher o banco de imagens em lote. Uma placa alugada por algumas horas, ocupada o tempo todo com um modelo aberto de imagem, sairia por US$ 0,0001 a 0,0007 por imagem (suposição: de 1.000 a 3.000 imagens por hora). É de 80 a 500 vezes menos que a imagem de hoje. O banco de 4.000 sentidos custaria poucos dólares.
- **Risco:** o modelo aberto de imagem testado (FLUX.2 klein 4B) não passou. Sem um que passe, esta ideia não começa.

### 5. O quadro da cena como imagem do Cartão: é a aposta mais barata para gerar menos imagem, e falta medir a captura

- **Ganho:** o quadro custa zero. Como mais uma candidata na disputa, ele soma ao juiz cerca de 216 tokens no Jev de 280 px, ou US$ 0,000009 (estimado pelos tokens por foto medidos). O ganho grande é gerar menos: cada 1% de Cartões que deixa de gerar imagem poupa US$ 0,00057. A cena ajuda justo onde a foto da internet falha, no Termo abstrato e na expressão, porque é o contexto em que a pessoa ouviu o Termo.
- **Quanto do uso alcança:** não sei. Só vale para Frase minerada de vídeo, com a aba visível. Frase de web, PDF, livro, foto ou importada não tem quadro. O experimento 1 conta isso pela Fonte de cada Frase.
- **O que dá para reaproveitar do relato (#985, #1061):** `lib/relato-captura.js` já tira a captura da aba visível pelo service worker e a reduz para JPEG com teto de tamanho. O script de conteúdo nunca recebe a imagem (ADR 0064). As permissões `<all_urls>` e `unlimitedStorage` já estão no manifest.
- **O que o relato não tem:** recortar só o retângulo do vídeo, porque a captura é da aba inteira, com legenda, controles e o resto da página; capturar na hora da Frase, sem clique; guardar o quadro junto da Frase até o Envio; e entregar o quadro ao motor.
- **Onde a captura falha:**
  - **Vídeo com proteção de cópia:** a captura pode sair preta. Dos players que a extensão lê (Prime Video, YouTube, Netflix, Kinopoisk, Max), só do YouTube sei que não usa essa proteção. Não medi nenhum. Quando sai preta, o quadro não entra; a proteção não se contorna.
  - **Aba que não está visível:** a captura só vê a aba visível da janela.
  - **Mais de duas capturas por segundo:** o Chrome recusa (apareceu no teste da #1061).
  - **Outro computador:** o quadro fica no computador da captura, porque só as Frases vão para a Nuvem (ADR 0002).
  - **Legenda dentro do quadro:** texto na imagem é erro grave pela régua. A legenda precisa sair do quadro na hora da captura.
- **Cena fraca:** a tela preta ou escura o código detecta de graça, pelo brilho. O rosto falando quem julga é o juiz, na mesma pergunta das fotos.
- **Direitos e privacidade:** o quadro é de uma obra protegida. Ele fica só no baralho da pessoa e não pode entrar no banco entre pessoas nem na Nuvem. Mandar o quadro ao juiz é mandar a tela da pessoa a um provedor: pede aviso na política de privacidade, e a justificativa de `<all_urls>` na loja muda, porque hoje ela fala só do relato de bug.
- **Como medir (experimento 6 do plano):**
  1. **Captura, grátis:** uma tabela por site e por sistema, com os dois jeitos de capturar (a captura da aba e o desenho do vídeo num canvas), dizendo onde sai preto. O YouTube dá para medir no servidor. Os sites com assinatura dependem de um roteiro que o dono roda na conta dele, em uns 10 minutos.
  2. **Qualidade:** 40 Frases mineradas de vídeos do YouTube, cada uma com o quadro. O juiz escolhe com e sem o quadro entre as candidatas. O dono vota às cegas em 20 pares: o Cartão com o quadro contra o Cartão de hoje.
- **Custo para medir:** US$ 2 a 3 (o texto dos Cartões e o juiz forte) e 2 dias. A captura é um protótipo fora do produto.

### 6. O áudio da cena: não é alavanca de custo

- **Ganho de custo: zero.** O áudio já custa US$ 0. Nas 100 chamadas medidas, veio todo da voz grátis do Google, e a voz paga de reserva não disparou nenhuma vez.
- **Ganho de qualidade:** a voz de verdade, na velocidade de verdade, e menos dependência da voz grátis. Só troca o áudio da Frase; o do Termo sozinho continua sendo voz gerada.
- **Riscos:**
  - **Gravar:** quando a Frase é minerada, a fala já passou. Ou a extensão grava o som da aba o tempo todo e guarda os últimos segundos, ou volta o vídeo e toca a fala de novo. O segundo jeito interrompe quem assiste e não combina com a Mineração automática.
  - **Proteção de cópia:** não sei se o som dos sites protegidos pode ser gravado. Não medi.
  - **Qualidade:** música e ruído por cima, duas pessoas falando, e a hora da legenda que não bate com a fala.
  - **Direitos:** como o quadro, fica só no baralho da pessoa.
- **Como medir:** a mesma tabela por site, para o som, e o dono ouve 10 pares, o áudio da cena contra a voz de hoje. Não tem custo de API; são uns 2 dias de protótipo.
- **Recomendação:** fica fora deste plano. Se o dono quiser pela qualidade, é um ticket de produto à parte, depois do quadro, porque usa o mesmo estudo de captura.

## Limites e o que eu não sei

- **O custo real do caminho com imagem direto na OpenAI.** O US$ 0,0573 veio do OpenRouter; a medição direta está em curso.
- **Quanto custa guardar e servir o banco.** Deve ser pouco, mas não conferi preço nenhum.
- **Se as licenças deixam redistribuir as fotos do banco.** As do Openverse com licença livre pedem o crédito, que o motor hoje perde.
- **Há uma data.** O gpt-4o e o gpt-4.1-mini saem do ar em 14/01/2027. O texto e o juiz vão ter de trocar de modelo de qualquer jeito.
- **O painel de uso da OpenAI não foi conferido na #1036.** A chave não lê os custos da organização; a conta veio dos tokens devolvidos vezes o preço publicado.
- **A captura do vídeo e do som nos sites com proteção de cópia.** Nada foi medido; é o experimento 6.
