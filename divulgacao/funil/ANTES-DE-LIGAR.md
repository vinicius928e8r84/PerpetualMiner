# Antes de ligar

Vale só para o **primeiro Cartão**. Ver os números que a loja já dá não muda nada na extensão nem na política.

A ordem importa. A política e o aviso vêm primeiro; o código, por último.

## O que a loja exige

- **Aviso e aceite dentro da extensão, antes de coletar.** O aviso diz o que é coletado e para quê, e a pessoa aceita com um clique. Só escrever na política de privacidade não basta ([perguntas sobre dados, item 10](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)).
- **Usar o dado só para a finalidade da extensão.** A regra aceita medir o desempenho e a confiabilidade dos recursos ([uso limitado](https://developer.chrome.com/docs/webstore/program-policies/limited-use)).

Aqui há um risco. "Quantos conseguem criar o primeiro Cartão" cabe em medir se o recurso funciona. "Qual propaganda trouxe mais gente" já é mais difícil de defender. Por isso, o melhor é ligar só o primeiro Cartão, com a origem `desconhecida`, e ver a origem pelos números da própria loja.

## O que mudar, em ordem

1. **Política de privacidade** (`https://perpetualminer.com/privacidade/`, em português e em inglês). Três trechos ficariam falsos:
   - No resumo: só o Reportar bug "fala com um servidor do PerpetualMiner".
   - No resumo: a extensão e a Conexão com o Anki "não têm anúncios, rastreadores nem análise de uso".
   - Na seção 6: "não tem análise de uso nem rastreadores".

   Falta também uma seção nova, com o que é contado, por quanto tempo e como desligar. Um texto para começar:

   > **Contagem do primeiro Cartão (opcional).** Se você aceitar, a extensão avisa uma vez que o primeiro Cartão foi criado. Vão a etapa, a origem e um número sorteado só para essa entrega, que evita contar duas vezes. Não vão a Frase, o endereço da página, o seu nome nem o seu e-mail. O servidor guarda a soma do dia e, por 7 dias, um resumo desse número. Você pode desligar quando quiser.

2. **`README.md`**. Diz que o PerpetualMiner "não tem servidor próprio nem análise de uso".
3. **`docs/loja/praticas-de-privacidade.md`** e a aba da loja, que é preenchida à mão:
   - "Atividade do usuário" já está marcada, mas só por causa do Reportar bug. Acrescentar a contagem.
   - "Localização" explica o IP só do Reportar bug. Dizer que a contagem não lê o IP.
   - A declaração 1 lista quem recebe dados. Acrescentar a contagem na Cloudflare.
   - A declaração 2 cita a frase da política sobre análise de uso. Trocar pelo texto novo.
4. **`docs/loja/permissoes.md`**. Dizer para que serve o endereço novo. Se ele entrar em `host_permissions`, a lista e o texto da loja mudam junto; `testes/test_empacotar.js` confere.
5. **O pedido de aceite na extensão.** Uma pergunta separada, desmarcada, com "Sim" e "Não" do mesmo tamanho, e um lugar em Configurações para mudar de ideia. Um texto para começar:

   > **Podemos contar o seu primeiro Cartão?** Só o número, uma vez. Sem o seu nome, sem as suas Frases e sem as páginas que você visita. Serve para saber se a extensão está funcionando para quem começa.

   A resposta vai para `pm_funil_aceite`. Só o valor `true` conta como sim. Sem resposta, nada sai.

A página `/sobre/` diz que não há rastreadores. Com esta contagem a frase continua verdadeira, mas vale reler.

## Depois disso, ligar

1. Publicar o receptor: copiar `receptor/wrangler.exemplo.toml`, dar um endereço, criar o segredo `CHAVE_DO_PAINEL` e pôr `FUNIL_LIGADO = "sim"`. O armazenamento usado [existe no plano grátis](https://developers.cloudflare.com/durable-objects/platform/pricing/).
2. Levar `extensao/primeiro-cartao.js` para uma pasta que entra no pacote, com o endereço de verdade e `LIGADO = true`.
3. Chamar as três funções:
   - `prepararNaInstalacao()` em `aoInstalar`, de `background.js`, quando o motivo é `install`.
   - `contar({ cartoesCriados })` quando um Envio termina. O número está em `DesfechoDoEnvio.de(envio, estado).cartoes.criados`, de `painel/painel-envio-estado.js`.
   - `tentarDeNovo()` quando a extensão acorda.
4. Provar com um teste e2e: aceitou, conta uma vez; não aceitou, nada sai.

**Para desligar:** `FUNIL_LIGADO = "nao"` no receptor. Ele passa a responder "não existe" na hora, sem esperar versão nova na loja.
