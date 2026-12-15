# Cartão 1.000× mais barato: quanto precisa deixar de ser feito?

**Plano de pesquisa · 15/12/2026 · [#1035](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1035)**

## Em uma leitura

- **Ainda não dá para prometer 1.000×.** Para gastar até US$ 0,06 por mil Cartões, não basta comprar imagens mais baratas. A maioria das vezes precisamos já ter a imagem certa.
- Hoje medimos US$ 17,27 por mil com foto da internet. Com desenho feito direto pelo GPT, estimamos US$ 62,16 por mil. Já procurar foto, rejeitá-la, desenhar e comparar daria US$ 76,58 por mil. São três caminhos diferentes.
- O Jev pequeno parece rápido e barato. Mesmo assim, pedir que escolha uma foto para cada Cartão já custaria US$ 0,21 por mil, mais de três vezes o orçamento inteiro.
- Em 15 de 20 comparações, **as duas fotos ensinavam errado**. Primeiro precisamos procurar a cena certa e deixar o juiz dizer “nenhuma”. Não vale economizar aceitando a bicicleta quando se quer ensinar “consertar”.
- Minha primeira aposta: testar de graça quantas vezes uma ilustração já aprovada serve de novo **no mesmo sentido**. Se não chegar perto de 95%, testar a escolha no próprio aparelho antes de pagar por mais comparações.
- Com 95% de reuso e uma imagem barata que ainda precisa passar no voto, a conta chega a US$ 0,057 por mil. Sem reuso, com as mesmas peças, dá US$ 0,318. Nenhuma das duas combinações foi aprovada ainda.

**[Seis ideias do dono, com contas](cartao-1000x-astra-alavancas.md):** recomendo formato por código e resgate seletivo; lote só sem pressa. Testar o quadro do vídeo antes do áudio. Adiar aluguel.

## 1. De onde partir

US$ por Cartão, não por chamada. Base: motor em `210573a0`, com chave, não plano de assinatura. **M** = uso observado; **E** = projeção. O dinheiro é o custo marginal, não o preço de venda.

| Etapa | US$ | Evidência e limite |
|---|---:|---|
| Texto gpt-4o | 0,00446 + 0,00039 de repetições | M, total com mais casas 0,004854. Em sequência, 87% da entrada em cache; sem o desconto, cerca de 0,007. |
| Busca e voz | 0 + 0 | M, Openverse e Google; nenhuma voz paga de reserva. Não garante zero amanhã. |
| Escolher foto, gpt-4.1-mini | 0,012420 | M, 72% do total, mediana 24 fotos e cerca de 27,6 mil tokens de entrada. |
| Gerar, gpt-image-2.5-flare | 0 na rodada; 0,057309 por geração à parte | M em outro teste, OpenRouter, 18 imagens de referência, geralmente 0,0527; duas a 0,0937. E para OpenAI direta. |
| Comparar foto fraca com geração pronta | ~0,002 por comparação | E da auditoria, não observado nos 50. Não se aplica à geração direta. |

[Rodada #1036](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1036#issuecomment-7721864129): US$ 0,8637 / 50 entregues = **0,017274 M**, zero gerações. Uso devolvido × tarifa com cache, não fatura: 103 respostas, três chamadas sem resposta repetidas (até +0,0006/Cartão), painel indisponível. Não extrapolar 0/50 para a população. [#1044](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1044#issuecomment-7722890489) mediu outra amostra e outro fornecedor. A soma “0,0618” omitia repetições e não descreve a busca antes de gerar.

Em `engine/image_pipeline.py`, gerar direto pula os dois julgamentos: **0,004854 + 0,057309 = 0,062163 E**. Já `image_real_first.py` só compara se havia foto fraca e a geração funcionou. Sem candidata pode gerar sem comparar. Na hipótese de sempre julgar fotos e comparar toda geração, a conta da página *explica-bench-1512* é **0,017274 + fração gerada × 0,059309**: 66% → 0,056418 E; 100% → 0,076583 E. 66% é cenário, não frequência observada. O modo direto forçado não mede essa segunda pergunta.

**Alvo fixo: US$ 0,000060 por Cartão entregue**, arredondando para baixo o milésimo da geração direta estimada. É mais exigente que os US$ 0,0003 da #1035. Só chamar de 1.000× se também custar ≤ 1/1.000 do controle medido no mesmo público, mix e modo. Contra os 50 de foto, isso exige **0,000017274**; atingir 0,000060 só dá 288×. Publicar ambas as razões, não escolher a base mais cara depois.

Duas armadilhas antes de medir:

- **#1135:** `engine/precos.json` supõe 439 tokens × US$ 30/milhão = 0,01317, qualidade média; `generate_images.py` pede 1024² sem fixar qualidade. Diferença de 4,35× na média externa. Além disso, `_costs` olha a imagem vencedora: pode registrar zero de geração quando a foto vence **depois** de pagar. Contar pedidos cobrados, não arquivos finais; separar estimativa, uso, fatura e exposição não conciliada.
- **#1136:** `extract_prompts.py` ignora `Image: None` e pode cair na primeira busca, uma palavra. Em inglês, o juiz forte viu erro grave em 6/9 referências. Congelar o original e comparar com cena concreta sem letras, inclusive no modelo caro. Não creditar à troca de modelo o que veio da correção.

## 2. Árvore de custo e testes isolados

Por entrega: **texto + voz + operação + faltas no banco × (busca + juízes de foto + gerações × preço + comparações × preço)**. Dentro dos parênteses, médias por falta, incluindo zeros e tentativas extras. Um caminho direto não paga juiz de foto. Dividir todo o gasto, inclusive descartes, por entregues e publicar recusas e cobertura à parte. Um acerto no banco só conta se dispensar novo julgamento pago. Se exigir confirmação paga, somá-la fora dos parênteses.

Cada fator abaixo atua **só na sua parcela**. Valores de teste são previsões em US$ de chamadas adicionais para triagem, usando material salvo quando possível; julgamento final orçado na seção 4. Não somar variantes sobrepostas.

| Alavanca | Ganho na parcela | O que pode piorar; como testar | US$ para medir |
|---|---|---|---:|
| Texto menor | [#1045](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1045#issuecomment-7721626168): Qwen 3.7 enxuto 162× inglês, 100× russo contra 4o no mesmo teste | 3/36 ingleses sem Cartão. Reprocessar recusas, validar Termo, Frase e idioma; comparar com Luna e Qwen 3.8 | 0 para reler; <0,05 para 60 baratos e resgates com Luna |
| Instrução enxuta e cache de prefixo | Qwen 3.7 hoje→enxuta 1,38× inglês, 1,05× russo; cache do 4o ~1,44× no motor | Não cortar contexto nem validação. Alternar frio/quente, medir entrada, saída e repetições; não reaplicar desconto já medido | 0 salvo; ~0,25 para 2×20 com 4o |
| Lote assíncrono | 1–2× hipotético se houver tarifa de metade | Espera, cache perdido, falta de suporte. Comparar recibos de 50 iguais, só fila não urgente; agrupar pedidos por si só não dá desconto | 0 para checar tarifa; ≤0,02 no texto barato |
| Juiz e formato | [#1043](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1043#issuecomment-7722238768): 0,00721→0,00079, 9,1× com Qwen 3.8, miniatura e índice tipado; tipagem isolada ~1,33× em média | Conjunto de fotos menor que no motor. Sortear ordem, medir inválidas, erros e opção “nenhuma”; não multiplicar 9,1 por 1,33 | 0 para reler; ~0,04 por 50 Qwen |
| Jev e tokens visuais | Preliminar 0,00054→0,00021, 2,57× com lado menor de 280 px; ~34× contra 0,00721 | Detalhes somem. Confrontar tokens reais, saldo, tempo e voto por tamanho; bytes de JPEG não são tokens | ~0,04 para 50 de cada tamanho |
| Menos fotos com pré-filtro local por similaridade entre cena e foto (CLIP/SigLIP) | 24→8 sem filtro deu ~1,8× no juiz, falhou em russo; 24→4 até 6× na parte visual variável | Medir se ao menos uma boa sobrevive entre 4/8; ampliar para 24 na dúvida. Comparar gasto incluindo gerações extras | 0 local; ~0,04 para três listas × 50 Jev se não exceder preço cheio pequeno |
| Busca e decisão antes de pagar | Gerar em 5% em vez de 66% das faltas = 13,2× em geração, hipótese, não ganho sobre 0/50 | `image_queries.py` já cria variantes. Testar cena em inglês inclusive para russo, sinônimos, cotas por fonte e ação visível. Medir boas disponíveis, escolhidas e fotos ruins aceitas | 0 com cenas manuais; ~0,02 para 50 decisões Jev |
| Segunda pergunta depois de pagar | 0,002→0,00004 seria 50×, hipótese; pular só quando não houver disputa | Testar foto × gerada, duas ordens, contra voto. Não recupera o valor da geração | ~0,10 para 40 pares com imagens salvas e juiz atual, mais o barato |
| Modelo gerador, resolução e tokens de saída | 0,057309→0,00125 = 45,85× em preço; no Klein 4B da fal, 0,005→0,00125 a 512 px, 4× já incluído | Klein 512 só 33% em russo. Comparar 512/1024 com mesma cena, custo faturado, legibilidade no Anki e letras indevidas; preço fixo pode não cair | ~0,13 para 20×2 Klein; ~1,15 para 20 controles novos |
| Banco próprio e reuso entre usuários | 80%/95% de acertos = 5×/20× em todo o ramo visual, não no texto | Colisão de sentidos e direitos. Simular cronologicamente por Idioma, Termo normalizado, sentido, cena e versão; abster-se na dúvida, testar homônimos e expressões | 0 na simulação; medir armazenamento e transferência por entrega |
| Modelo no aparelho | 90% resolvido localmente = 10× nas chamadas evitadas de uma etapa | Medir CPU, memória, energia, tempo e falhas em máquina modesta; comparar texto ou seleção local com resgate remoto. Não embutir dependências pesadas no complemento | 0 de API com dados salvos; ~0,02 para 50 resgates baratos |

`google_images.py` busca com `license_type=all`, não licença para redistribuir. Banco só com ativos próprios com direito de reuso ou licença verificada, origem, atribuição e retirada; nada de compartilhar Frase, histórico, foto pessoal ou texto do usuário. Preferir catálogo de cenas genéricas com correspondência local. Incluir criação, revisão, atualização e distribuição amortizadas, inclusive itens nunca usados. Não contar banco pré-carregado como grátis nem reusar resposta de texto dependente da Frase.

## 3. Quando fecha a conta?

Em **milionésimos de dólar** por Cartão (meta 60), usando a proporção 60/40 inglês/russo do teste:

- Texto 36 = 0,6 × 34 + 0,4 × 39, observado por tentativa de Cartão com repetições, **não** por sucesso garantido. Reservar mais 7 para resgates, voz, banco e operação. Exemplo: resgatar 3/60 a 119 custa 5,95; sobra 1,05. Se o resgate custar 4.854, só ele soma 242,7. Medir, não presumir.
- Jev 210 por falta; comparação 40 por geração, por prudência em todas. Hipóteses: banco acerta 95%; das faltas, só 5% geram; existe gerador aprovado a 1.250. Isso dá uma geração a cada 400 Cartões. **Não são resultados de qualidade.**

| Cenário | Conta | Custo | Redução vs. direto estimado |
|---|---|---:|---:|
| Sem banco, nenhuma geração | 43 + 210 | 253 | 246× |
| Sem banco, 5% barato | 43 + 210 + 0,05 × (1.250 + 40) | 317,50 | 196× |
| Banco 95%, 5% ao preço atual | 43 + 0,05 × (210 + 0,05 × 57.349) | 196,87 | 316× |
| Banco 95%, 5% barato | 43 + 0,05 × (210 + 0,05 × 1.290) | **56,725** | **1.096×** |

Multiplicação verificável no último cenário: **(62.163 / 317,50) × (317,50 / 56,725) = 195,79 × 5,60 ≈ 1.096×**. No ramo de geração, a redução é 20 × 20 × 45,85, não no Cartão inteiro. Contra a foto medida são **305×**, não 1.000×. O próprio texto a 36 já excede 17,274; para essa base é preciso também texto local ou outra queda real de preço.

**Teste de abandono:** na combinação barata, acerto mínimo = 1 − (60 − 43)/274,5 = **93,81%**. Com 95% de acerto, sobram 130 por falta depois do juiz: ao preço atual só se pode gerar em **0,227%** das faltas, ou pagar até **0,00256** por imagem se gerar em 5%. Se as faltas forem justamente os sentidos difíceis, 5% pode ser otimista demais. A 66% e preço barato, o banco precisaria acertar 98,4%. Um ponto percentual extra de geração ao preço atual custa 573 por falta, mais que eliminar Jev inteiro. Otimizar primeiro a cena e o reuso, não só a fatura do juiz.

Sem banco e com uma chamada Jev por Cartão, **246× é o teto deste desenho**, mesmo com foto sempre boa. O patamar de trabalho é testar ~200×, não garanti-lo. Nem o gerador barato nem a busca atual venceram a régua. [Voto de foto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1043#issuecomment-7722623948): 18/20 empates ou vitórias dos baratos juntos, mas 15 erros graves dos dois lados. [Voto de imagem](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1044#issuecomment-7723295426): `low` perdeu 3/5 e teve erros graves; não repetir a extensão descartada. Não há hoje um máximo comprovado com qualidade aprovada.

## 4. Ordem dos experimentos

### Primeiro, aproveitar o que já roda

Retrato em 15/12, 05:13 UTC, sem relatório final nas cinco frentes. Prazos abaixo são estimativas de análise após dados/crédito disponíveis, não compromissos das outras equipes. Valores são limites das tarefas existentes, não dinheiro novo nem gasto confirmado.

| Ordem / frente | Evidência e decisão que falta | Limite em US$; prazo estimado |
|---|---|---|
| 1. `pm-custo-com-imagem` (#1036) | `c74f49a7`, gasto anotado zero em ensaios. Aguardar 20 forçados e rota normal; substituir estimativas, conferir se houve comparação de fato | 3 OpenAI; 1 dia |
| 2. `pm-bench-texto3` (#1045) | `e915f0b5` ainda rodada anterior. Luna enxuta, Qwen 3.7 e 3.8, controle, Grok e votos persistentes; exigir custo por entregue após resgate | 1,50 inicial; 1–2 dias |
| 3. `pm-pesq-busca-imagem` (#1043) | `210573a0`, sem resultado novo. Cenas, fontes, licença e pré-filtro. Separar ausência de foto boa de erro do juiz | 0; 1–2 dias |
| 4. `pm-bench-jev` (#1043) | [6d2afc52](https://github.com/vinicius928e8r84/PerpetualMiner/blob/6d2afc52/prototipos/benchmark-da-foto/resumo.md): `choice_noul` 280 px, 87%/88% vs. controle pelo forte nas repetições, só 26/50 boas e 3/50 sem foto na primeira. Uso × preço, não confirmação de saldo. Aguardar voto e decisão de gerar; não confundir com comparação pós-geração | 3 TypeSafe + 1,50 OpenRouter; 1 dia |
| 5. `pm-bench-imagem3` (#1044) | `712fd1ca` ainda rodada 2. Nano Banana 3 e demais baratos, cena corrigida × atual, controles repetidos, ≥15 por Idioma nos finalistas. Procurar aprovado ≤0,00256 ou recalcular | triagem 1 OpenRouter + 2 fal; 2–3 dias |

### Depois, só comprar a informação que falta

1. **Reconstruir o livro de custos e testar o banco, 1–2 dias, US$ 0 de API.** Reconciliar respostas, cache, tentativas, geração perdedora e fatura disponível. Simular banco vazio e aquecido em sequência consentida e anonimizada, separando usuários e tempo, sem usar o futuro. Medir por classe e Idioma em pelo menos 1.000 eventos; se não houver dados, declarar taxa desconhecida. Testar banco desligado e só local. Sem sinal de cobertura suficiente, testar seleção local e refazer a desigualdade antes de prosseguir.
2. **Busca → juiz → recusa, 1 dia, ~US$ 0,20 de candidatos + até US$ 2 de triagem forte.** Nos mesmos 50 v2 (30 inglês, 20 russo), congelar listas e marcar se há uma foto correta. Comparar 24 atuais, cena + 24, cena + melhores 4/8 locais com expansão. Variar o corte 55/70/85 onde há nota; para índice tipado usar “nenhuma” explícita. Medir falsos aceites, recusas desnecessárias, custo e tempo. O motor aceita a partir de 55, inclusive no atalho 88; na comparação usa margem 20 e pode escolher a gerada se a real continuar abaixo de 55. Não transportar esses números para uma escala nova sem calibração.
3. **Comparar caminhos completos, 1–2 dias, até ~US$ 10 de execução.** Mesmos 50: atual, gerar direto, misto vencedor (banco → busca → Jev → geração se necessário). Testar também 20 disputas forçadas com fotos e gerações salvas, nas duas ordens. Reaproveitar controles idênticos. Referência para o orçamento: 50 × (0,017274 + 0,062163 + 0,076583) ≈ US$ 7,80 antes de folga. Registrar geração paga, vencedora, descartada, nenhum Cartão, nenhuma imagem, latência mediana e p95. Parar se ultrapassar previsão ou perder cobertura.
4. **Régua final, 1 dia + ~20 min do dono, ~US$ 5–15 de juiz forte, voto grátis.** Descontar julgamentos já válidos; referência de custo por par por ordem: texto ~0,018, imagem ~0,012. Congelar um finalista por etapa e Idioma antes de revelar votos; testar salvamento, recarga e exportação. Não escolher o melhor em cima dos mesmos votos repetidos.
5. **Confirmar em sequência nova, 2–5 dias após obter amostra, US$ 0 em simulação; piloto condicionado a nova autorização.** Em 10 mil entregas, candidato na meta custa US$ 0,60; reservar controle direto de 100 (~US$ 6,22) e nova checagem forte (~US$ 5–15). Fazer piloto em blocos com parada por gasto e erro. Com geração rara, informar contagens e intervalo de 95% por usuário e Idioma, inclusive para custo e razão; se o limite superior de custo não fechar, reportar inconclusivo. Não usar os 50 para certificar 95% de reuso ou 0,25% de geração.

Estimativas, não autorização. **Nenhuma chamada paga neste plano.** Antes de cada rodada, verificar teto da #1042 e saldo compartilhado, pedir aprovação e travar antes de exceder. Não somar os tetos paralelos como crédito disponível.

### Quem decide

Aplicar a [decisão #1041](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1041#issuecomment-7599895884): modelo forte de outra família em todo o conjunto, posições trocadas, três Níveis misturados. Um erro de idioma identificado pelo forte veta o texto naquele Idioma. Ao dono, só finalistas às cegas, lados sorteados, melhor esquerda/iguais/melhor direita e erro grave por lado. **60 pares:** 10 textos por Idioma, 20 fotos, 10 gerações e 10 controles hoje × hoje; equilibrar os dois Idiomas nas imagens e incluir reusos e casos difíceis. Comparar a saída realmente mostrada, não esconder falhas. Reportar intervalos por Frase, sem contar a troca de lado como nova Frase.

Por etapa e Idioma, **≥80% de empates ou vitórias e nenhum erro grave do candidato**. Sentido errado, foto de outra coisa, letras ou absurdo na imagem reprovam mesmo no empate. O dono prevalece; variação dos controles não abaixa a régua. Se falhar, manter o mais barato aprovado naquela etapa e Idioma; se nenhum, seguir a #1041 (Luna como sucessor de texto/juiz, imagem atual), medir de novo e mostrar a perda. Não transformar ausência de imagem numa economia.

## 5. Tickets propostos, sem abrir

| Título | Pronto quando |
|---|---|
| Completar #1135 — cobrar por tentativa, não por vencedora | Testes cobrem cache, falha incerta, foto que vence depois da geração e qualidade explícita aprovada; uso reconciliado com registro por rota. |
| Completar #1136 — cena concreta no sentido da Frase | `None` reproduzido, cena sem letras em inglês e russo, sem regressão no texto; comparação cega com controle intacto. |
| #1045 — texto barato com resgate | Tabela por Idioma inclui recusas e custo final por entrega; vencedor e reserva passam na régua. |
| #1043 — busca por cena, Jev e direito de recusar | Listas iguais por juiz, pré-filtro comparado, duas decisões medidas separadamente e curva de erro × geração por classe. |
| #1044 — preço máximo de imagem aprovada | Recibos por resolução e prompt, votos e preço confrontados com limite recalculado; se ninguém passar, registrar custo da atual. |
| Banco de cenas por sentido, primeiro em simulação | Direitos e remoção demonstrados; colisões, cobertura fria/quente, custo amortizado e taxa de geração nas faltas medidos sem compartilhar Frases. |
| Seleção local se o banco não cobrir | Medição em aparelho modesto inclui consumo, tempo, resgates e voto; sem exigir instalação pesada no Anki. |
| #1035 — prova de custo por Cartão entregue | Livro reproduzível, controles comparáveis, voto e cobertura por Idioma; publicar fator e incerteza, mesmo que não alcance 1.000×. |
