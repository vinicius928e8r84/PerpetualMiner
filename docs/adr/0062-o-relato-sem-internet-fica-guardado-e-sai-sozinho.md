# O relato sem internet fica guardado e sai sozinho

Sem internet, com o intermediário fora do ar ou no limite, o relato ("Reportar bug", spec #970, decisão Q3) não pergunta nada: fica guardado e sai quando der.

**A regra.** Todo relato passa por `lib/relato-fila.js`, no service worker: entra em `pm_relatos_guardados` (até 20; o 21º tira o mais velho) e a fila tenta mandar na ordem em que foram feitos. Sai da fila o que o Worker aceitou (201, 200, 202) e o que ele recusou por formato (4xx que não é 429); o resto fica. Um 429 segura a fila inteira até o `tentarDepoisDe` (15 minutos se não vier, no máximo um dia), também para o "Tentar agora"; o aviso do relato que o encontrou não fala de internet: diz "Limite de relatos atingido. Este sai sozinho a partir das HH:MM.", com a hora em que a fila volta a tentar (o alarme pode atrasar até 15 minutos); quando essa hora não é de hoje no relógio da pessoa, diz "amanhã a partir das HH:MM", e se passa de amanhã, a data (o limite por dia faz a espera chegar a cerca de 21 horas). A fila guarda o corpo inteiro que iria ao Worker, já filtrado; ele só sai da máquina para o mesmo destino e com o mesmo consentimento de antes. Uma tranca (Web Lock) faz o envio da fila e a chegada de um relato novo andarem um de cada vez.

**Quando tenta de novo.** Quando o navegador volta a ficar online (o evento só chega na página do Painel, não no service worker, então quem pede é o Painel), por um alarme de 15 minutos que só existe enquanto há relato guardado, ao abrir o navegador e no "Tentar agora".

**Opções descartadas.** Perguntar se a pessoa quer guardar (a Q3 decidiu que não); guardar no Painel (o relato se perderia com o Painel fechado); alarme de 1 minuto (a fila vazia custaria bateria e o limite de relatos do Worker); apagar sem aviso o relato que o Worker recusa (a pessoa é avisada com "Não deu para enviar agora").

**Custo aceito.** O relato guardado pode demorar até 15 minutos para sair se o Painel estiver fechado. Um relato recusado por formato é perdido.
