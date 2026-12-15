# A voz grátis do Google: limite, termos e o que acontece quando chega

Parte da pesquisa [Áudio em escala (#1142)](../audio-em-escala.md); a meta é US$ 0,00006 por Cartão, e as fontes numeradas estão no fim do arquivo-índice.

**O que o produto usa.** `complemento/voz.py` chama o `batchexecute` do Google Tradutor (RPC `jQ1olc`), com texto de até 100 letras por pedido e 15 s de espera; `lib/voz-do-google.js` faz o mesmo da extensão. É a voz do botão de ouvir do site Tradutor, não um produto de API.

**Limite: não existe número publicado.**
- A Google Cloud publica cota por minuto para a API oficial (Standard, Neural2 e Polyglot 1.000 pedidos por minuto por projeto; Chirp 3 HD 200; Studio 500), mas isso é outro produto. O endpoint do Tradutor não tem página de cota nem de preço (fonte 1).
- O gTTS diz, no próprio README: "não é afiliado ao Google ou Google Cloud", "mudanças que quebram podem ocorrer sem aviso" e que usa a funcionalidade de fala **não documentada** do Tradutor, diferente do Google Cloud Text-to-Speech (fonte 2).
- A única evidência de limite é o relato de usuários: erro `429 Too Many Requests` com redirecionamento para `google.com/sorry/index?continue=…batchexecute…`, e o mantenedor do gTTS respondeu que é "o Google bloqueando você temporariamente por fazer pedidos demais; ele faz isso com qualquer URL do Google que você martele", e recomendou cache e espera entre pedidos (fonte 3, issue de 2021). Não há número de pedidos nem duração do bloqueio em lugar nenhum.

**Termos.**
- Os Termos de Serviço do Google (fonte 4) proíbem "contornar nossos sistemas ou medidas de proteção", "esconder ou falsear quem você é para violar os termos" e acessar por meios automáticos contra o `robots.txt`. O `robots.txt` do `translate.google.com` proíbe `/translate`, `/translate_a` e `/translate_t`, mas **não** lista o caminho `/_/TranslateWebserverUi/data/batchexecute` (fonte 5). Os termos específicos do Tradutor aparecem só como um link na página de termos por serviço (fonte 4b) e eu não achei um texto que fale de voz.
- Nada diz que se pode (ou não) guardar o MP3. **Isto não é parecer jurídico:** o endpoint não tem licença de uso comercial escrita, e o produto vai cobrar assinatura. `complemento/voz.py` manda um User-Agent de Chrome 47 falsificado; é a prática normal do gTTS, mas é a parte que mais se parece com "falsear quem você é" nos termos acima. Quem decide o risco é o dono (ver a Recomendação no arquivo-índice).

**O que acontece quando o limite chega, no código de hoje.**
- `complemento/voz.py:88-92` e `lib/voz-do-google.js:35`: HTTP 429 ou 5xx vira `tts_unreachable`; outro 4xx vira `tts_rejected`; rede caída também `tts_unreachable`; corpo sem áudio `tts_empty`. Não há nova tentativa nem espera.
- Aí entra a **reserva**: lista de provedores, e hoje só existe `openai` (`tts-1`), e só com a chave da própria pessoa (o plano do ChatGPT não cobre voz). Sem chave, ou se a reserva falha, **o Cartão falha** com o código do Google (`complemento/contrato/voz.md`; ADR 0014: falha de mídia não quebra o Envio, mas a de áudio sim).
- Na medição da #1036, 100 de 100 falas saíram do Google e a reserva não disparou nenhuma vez. Isso diz que, **com poucos pedidos por pessoa e cada pessoa na sua rede**, não aconteceu bloqueio; não diz nada sobre muitas pessoas atrás de um endereço só.

**A escala em que a voz grátis deixa de servir.** Não é calculável das fontes; o que se sabe é *quanto* seria pedido, se a voz fosse para o serviço (um Cartão = 2 pedidos; um dia cheio da Mineração automática = 20 Cartões por Idioma, 40 com dois Idiomas, `lib/mineracao-do-dia.js` pelo ADR 0067):

| pessoas (40 Cartões por dia) | Cartões por dia | pedidos por dia | pedidos por segundo (média do dia) | caracteres por dia |
|---:|---:|---:|---:|---:|
| 100 | 4.000 | 8.000 | 0,09 | 0,24 M |
| 1.000 | 40.000 | 80.000 | 0,93 | 2,4 M |
| 10.000 | 400.000 | 800.000 | 9,3 | 24 M |
| 100.000 | 4.000.000 | 8.000.000 | 92,6 | 242 M |

Pela voz de cada pessoa (como hoje) o pedido por endereço é o do uso dela (80 por dia). Pelo serviço, esses totais saem de **um** endereço (ou de poucos, os de saída do Cloudflare). Qual é o ponto em que o Google bloqueia, só uma rampa de teste, com permissão do dono para martelar o endpoint, responde (ver "O que esta pesquisa não fez" no arquivo-índice).

