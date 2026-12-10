# Práticas de privacidade da Chrome Web Store

As respostas da aba **Práticas de privacidade** do painel da loja, coerentes com a política inteira, na versão de 3 de dezembro de 2026 (`privacidade.html` e `privacy.html`, que entram em `docs/loja/` numa PR seguinte da #974; as seções citadas abaixo são as dessa versão). As justificativas por permissão e o campo "Host permission use" estão em [permissoes.md](permissoes.md). Texto nenhum daqui é publicado sozinho: quem cola é a pessoa que cuida da ficha da loja.

**Política de privacidade (campo de endereço):** `https://perpetualminer.com/privacidade/`. O texto no ar só muda quando `privacidade.html` e `privacy.html` forem para o site.

**Código remoto:** "Não, não uso código remoto". Todo o código está no pacote instalado (a política diz o mesmo na seção 6).

## Tipos de dado a marcar

A pergunta da loja é "Que dados do usuário o item coleta?". Marque só estes quatro; deixe os outros cinco desmarcados.

| Tipo da loja | Marcar | Por quê |
|---|---|---|
| Informações de identificação pessoal | Sim | Com a conta Google (opcional), a extensão recebe nome, e-mail e foto (seção 2 da política). |
| Informações de autenticação | Sim | A chave da API do Gemini e o resumo da chave da OpenAI ficam no navegador, e a chave da OpenAI vai a uma cópia na conta da pessoa, se ela entrou; a sessão da conta também (seções 1 e 2). |
| Conteúdo do site | Sim | A legenda e o texto selecionado (as Frases), a foto de Minerar de uma foto, que vai ao Gemini, e, no Reportar bug, a captura da tela, a legenda na tela e o endereço da página (seções 1, 4 e 12). |
| Atividade do usuário | Sim | O Reportar bug leva a trilha dos últimos passos na extensão (telas e ações, só por código) e o estado da Mineração automática e do Envio (seção 12). |
| Histórico da web | Não | O endereço e o título do vídeo ou da página entram como origem da Frase, e o endereço da página, no relato, mas a extensão não registra os sites que a pessoa visita (seções 1 e 6). |
| Localização | Não | O endereço IP nunca é guardado: o Worker do Reportar bug o usa só para calcular um resumo que não volta ao IP, que dura até 1 hora, pois um alarme do Worker o apaga no fim da hora, mesmo sem outro relato (seção 12). |
| Comunicações pessoais | Não | A descrição do relato é um aviso ao dono do projeto, não uma conversa entre pessoas; ela passa por um filtro e vai a uma issue. |
| Informações de saúde | Não | A extensão não toca nelas. |
| Informações financeiras e de pagamento | Não | A extensão não toca nelas. A chave da OpenAI é uma credencial (autenticação), não um dado de pagamento. |

## As três declarações

Marque as três; as três são verdadeiras para a política inteira.

1. **"Não vendo nem transfiro dados do usuário a terceiros, fora dos casos de uso aprovados."** Os dados só vão a serviços que fazem o recurso funcionar: o Firebase e o Firestore (conta e sync), o Gemini (foto), o Cloudflare e o GitHub (Reportar bug) e, pela Conexão com o Anki, a OpenAI, o Google Tradutor e o Openverse. A política os lista (seções 2 a 5 e 12), e o ranking só mostra nome e foto a quem marcou a caixa.
2. **"Não uso nem transfiro dados do usuário para fins sem relação com a finalidade única do item."** A finalidade única é minerar frases de legendas e textos para estudar idiomas. O Reportar bug serve a manter a extensão funcionando (confiabilidade), e só envia quando a pessoa clica em Enviar. A política diz que não há análise de uso, rastreadores nem anúncios (seção 6).
3. **"Não uso nem transfiro dados do usuário para avaliar crédito nem para empréstimo."** A política diz o mesmo na seção 6.

## Antes de colar

- Confira que a política nova (`privacidade.html`) está no ar em `/privacidade/` antes de enviar a versão com o Reportar bug à loja: a loja lê a política, e a aba precisa bater com ela.
- Se mudar uma linha da tabela acima, mude a política junto, e o contrário.
