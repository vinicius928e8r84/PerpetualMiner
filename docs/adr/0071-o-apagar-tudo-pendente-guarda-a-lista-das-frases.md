# O Apagar tudo pendente guarda a lista das Frases, não a hora

Sem rede, o Apagar tudo fica pendente em `pm_apagar_tudo` e termina quando a Nuvem responde. Ele guardava a hora do pedido e, na volta, apagava da Nuvem toda Frase de id até aquela hora. O id é a hora do relógio de quem minerou, e os relógios não batem: a Frase minerada depois, num computador de relógio atrasado, ou depois de uma Frase com id no futuro, sumia de todos os computadores (#1276).

**A regra.** O pedido guarda a lista: `{ uid, ids }`, em `lib/pedido-de-apagar-tudo.js`. Na volta só sai da Nuvem o que está nela. Um segundo Apagar tudo da mesma Conta soma a sua lista à primeira.

**A Frase que este computador não conhecia fica.** Sem rede, não dá para saber o que o outro computador já tinha posto na Nuvem. Ela não estava no número que a pessoa confirmou, e apagar não tem volta; se for demais, a pessoa apaga de novo. Com rede nada muda: a Nuvem é lida na hora da confirmação, e o que já estava lá entra na lista.

**O pedido no formato antigo** (`{ uid, ate }`) vira lista antes de a Nuvem ser lida: os ids são os de `pm_deleted_ids`, onde a versão antiga já anotava as Frases apagadas. Se essa lista já é de outra Conta, o pedido fica vazio e não apaga nada pela hora.

**Opção descartada.** Comparar horas com uma folga, ou só com a hora da confirmação: não cobre o relógio atrasado do outro computador.

**Custo aceito.** Com a rede fora, uma Frase do outro computador pode aparecer depois do Apagar tudo. Com rede, a que nasce num computador de relógio atrasado entre a confirmação e a leitura da Nuvem ainda é apagada. A lista de 5.000 Frases ocupa 80 KB no `chrome.storage.local`, que a extensão usa sem limite (`unlimitedStorage`); ela não vai para o Chrome Sync.
