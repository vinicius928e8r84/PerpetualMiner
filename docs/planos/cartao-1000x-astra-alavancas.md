# Seis ideias do dono para o [Cartão 1.000×](cartao-1000x-astra.md)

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

## 5. Quadro da própria cena: testar como candidata, não como vencedora automática

**Vale priorizar a imagem.** Pode ser a única foto que mostra a ação no contexto certo. Mas um close de alguém dizendo “consertar”, uma cena escura ou a legenda com a resposta não ensinam a ação. Um quadro que substitui outra foto sem evitar uma chamada melhora o contexto, não a conta.

**O que existe.** [#985](https://github.com/vinicius928e8r84/PerpetualMiner/issues/985), [#1061](https://github.com/vinicius928e8r84/PerpetualMiner/pull/1061) e [ADR 0064](../adr/0064-a-captura-da-tela-pede-all-urls.md): ao reportar, `content.js` pausa o vídeo e pede a captura antes da caixinha. Em `lib/relato-captura.js`, o serviço da extensão verifica a aba ativa, chama `chrome.tabs.captureVisibleTab` (PNG da área visível **inteira**), reduz em canvas para JPEG até 1,5 MiB e guarda por aba em `chrome.storage.session`. Um quadro incorporado pode pedir, mas não recebe pixels. Falha de permissão, compressão ou captura segue sem imagem. O teste `node testes/test_relato_captura.js` passou; não testa DRM, sincronia nem qualidade de um Cartão.

**Reusar as proteções, não o canal de relato.** O manifesto já tem `<all_urls>`, mas a autorização e a [justificativa de loja](../loja/permissoes.md) são para Reportar. Nova finalidade exige escolha explícita, aviso de destino, revisão de loja e direitos do conteúdo. Começar só no clique de minerar legenda, desligado por padrão. Não capturar a cada leitura automática. Não pausar como o relato, nem esperar o envio ao Anki. Associar instante do vídeo, legenda, aba, documento e identificador da mineração antes da marca na tela; descartar se mudou a aba, a cena ou a Frase. Respeitar o [limite de duas capturas por segundo](https://developer.chrome.com/docs/extensions/reference/api/tabs#property-MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND).

Recortar só o vídeo antes de comprimir, em contexto confiável. Testar zoom, escala, tela cheia, barras, sobreposições e player em quadro de outra origem. Se não der para garantir o recorte, inclusive em janela flutuante, não guardar. Nunca entregar a tela ao site ou reutilizar a gaveta do relato. Descartar a tela completa imediatamente; expirar o recorte se falhar, duplicar ou cancelar. Como o Envio pode ocorrer depois de fechar a aba, testar uma fila local privada ligada à Frase, com limpeza e exclusão. Não pôr mídia no histórico sincronizado, relato nem banco compartilhado. Avisar que o Anki pode sincronizar mídia e que exportar o baralho pode redistribuí-la. Sem permissão específica e direitos para envio a terceiros, julgar a cena localmente ou não usá-la.

**Disputa proposta.** Se houver proteção de conteúdo, restrição de uso, tela preta (possível na Netflix), erro ou aba oculta, voltar à busca normal, sem tentar contornar bloqueios. Sucesso da API não garante vídeo visível. Rejeitar localmente quase preto, borrão, legenda que entrega o Termo e recorte com interface. Verificar se a ação, objeto ou sentido aparece, não só se é o mesmo episódio. Nas faltas do banco, comparar com a busca normal: substituir a pior das 24 candidatas pelo quadro, embaralhar e permitir “nenhuma”. Medir também 24 + quadro para detectar perda pela substituição. Sem autorização de envio, usar comparador local com as fotos. Só testar pular busca e juiz pago para cenas inequívocas depois de calibrar contra essa disputa.

**Quanto economiza?** Exemplo, não taxa observada: entre faltas do banco, 60% de vídeo × 75% capturáveis × 40% fortes = **18%** de cenas úteis. Supondo a mesma distribuição entre as que gerariam e que todas essas cenas evitem gerar, 5% → 4,1% de geração. Com as peças do plano:
- Mesmo juiz e mesmo custo: economia por falta = 0,009 × (1.250 + 40) = **11,61**; com 95% de reuso, 56,725 → **56,145** por Cartão, só ~1%. Um acréscimo médio de 11,61 no juiz por falta já zera esse ganho. Com gerador atual, seriam **516,14** por falta poupados. Em 0/50 gerações, poupar geração é impossível.
- Se seleção local segura também dispensar o juiz em 18% das faltas, poupa mais 0,18 × 210 = **37,8** por falta: 56,725 → **54,255** antes de custos locais. Não somar 18 pontos ao acerto do banco. Medir a sobreposição real, bytes, tempo e descarte.

**Prova, 1–2 dias.** Montar 60 eventos autorizados de vídeo, 30 por Idioma, três Níveis e classes misturados, com fala em close, ação, escuro, corte rápido e legenda; incluir testes separados de troca de aba, recorte incerto e preto simulado. Não assumir que os 50 textos v2 têm vídeo. Registrar funil por player: elegível → capturado → utilizável → escolhido → geração evitada, e cobranças novas. Mesma Frase com e sem cena, posições trocadas, julgamento de sentido e nenhum vazamento. Falha de captura não exclui o evento do denominador. US$ 0 de API com avaliação local e voto exploratório; em material licenciado para terceiros, 2 × 60 × 0,00021 ≈ US$ 0,025 de Jev, mais ~US$ 1,44 de juiz forte (120 × 0,012), sem novas gerações. Se precisar gerar, somar US$ 0,0573 por controle novo. Aplicar #1041 antes de adotar, incluindo cenas na cota de fotos. Parar se piorar sentido, privacidade ou custo líquido.

## 6. Áudio original: testar por aprendizagem, não por economia

**Ganho medido possível na rodada #1036: US$ 0.** As 100 falas em 50 Cartões já saíram grátis. `engine/generate_audio.py:voices` separa Termo e Frase; substituir só a Frase original, não o Termo isolado nem exemplo inventado, texto corrigido ou fala em outro idioma. Mesmo com 100% de sucesso, evitaria no máximo 50 dessas 100 requisições. Se a reserva paga da Frase custasse US$ 0,001 e fosse usada em 1% dos casos, cobrir metade desses casos pouparia apenas **5** milionésimos por Cartão. A justificativa é lembrar a entonação e a voz reais.

O print não contém som. `lib/legenda-da-pagina.js` devolve texto e elementos, não o intervalo; mesmo lendo `activeCues`, perde os tempos. Clicar depois de ouvir não recupera o passado. Primeiro testar arquivos próprios com tempos de legenda conhecidos. Para uma sessão futura autorizada, avaliar [tabCapture](https://developer.chrome.com/docs/extensions/reference/api/tabCapture) iniciado por gesto na extensão, não por captura silenciosa. O manifesto não pede essa permissão nem `offscreen`; o caminho do serviço para documento fora da tela requer Chrome 116+, acima do mínimo 110 do projeto. Validar reprodução para a pessoa enquanto captura. Não usar microfone. Capturar aba pode misturar outros sons; se não houver isolamento suficiente, desistir.

Somente com consentimento prévio, indicador e parada clara: janela curta em memória, descartar continuamente o que não foi minerado, cortar pelo início/fim da fala com margem testada. Sem tempo confiável, após busca no vídeo, velocidade alterada, silêncio, proteção, dublagem divergente, música alta, falas sobrepostas ou sílabas cortadas, usar voz atual. Não contornar DRM. Aplicar os mesmos limites de direitos, exclusão, sincronização e exportação da imagem. Medir tamanho e compatibilidade no Anki; 4 s a 64 kbit/s ≈ 32 kB por trecho, antes de descontar a voz substituída.

**Prova, 1–2 dias, US$ 0 de API.** Nos mesmos 60 eventos autorizados, anotar manualmente início/fim, idioma e texto realmente dito. Comparar trecho com voz de hoje em volume equivalente; medir desvio dos cortes, Frases completas, inteligibilidade do Termo, ruído, preferência, bytes e taxa de retorno à voz atual. Não pagar transcrição para economizar uma voz grátis. Voz está fora da #1041: propor ao dono 20 pares extras aleatórios (10 por Idioma, ~10 minutos), sem rótulo, ≥80% de empates ou vitórias por Idioma, nenhum trecho errado ou truncado aceito. Não avançar por economia; avançar só se o dono preferir a experiência e o uso for permitido.

**Tickets adicionais propostos:** “Quadro da cena contra busca” pronto com funil, custo líquido, voto, descarte seguro e retorno à busca; “Voz da Frase original” pronto com consentimento, corte avaliado, reprodução no Anki e retorno à voz atual sem perder a voz do Termo. Nenhum ticket aberto.
