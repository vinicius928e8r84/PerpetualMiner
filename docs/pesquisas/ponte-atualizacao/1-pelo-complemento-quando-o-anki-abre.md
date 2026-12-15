# 1. Via 1: o complemento atualiza a Ponte quando o Anki abre

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

## Como a Conexão com o Anki se atualiza hoje

- **A consulta.** A Conexão consulta o AnkiWeb numa linha de execução própria. Ela espera `ESPERA_INICIAL_S = 20` segundos depois de subir e repete a cada `INTERVALO_S = 6 * 60 * 60` (`complemento/atualizacao.py:5-6`).
  - A linha é criada com `daemon=True` (`complemento/atualizacao.py:150`).
  - A consulta vem ligada para todo mundo (`ATUALIZACAO_AUTOMATICA = True`, `complemento/configuracao.py:2`).
- **As funções do Anki.** A consulta e a instalação usam as funções do próprio Anki: `fetch_update_info`, `get_updated_addons` e `download_and_install_addon` (`complemento/atualizacao_do_anki.py:41-50`). O Anki então fala com o AnkiWeb como cliente aprovado.
- **Quando a versão nova vale.** O que é instalado só vale **na próxima vez que o Anki abrir**. É o que diz a [ADR 0018](../../adr/0018-ankiweb-com-atualizacao-automatica-ligada.md), e é o que o log da Conexão escreve (`complemento/atualizacao.py:124`).
- **A consulta do próprio Anki é outra.** Ela roda depois de o perfil abrir e da sincronização da abertura (`qt/aqt/main.py:526-535`), e só se passaram mais de 86.400 s desde a última ou se a versão do Anki mudou (`qt/aqt/main.py:1022-1035`, Anki 26.11). A da Conexão não depende dessa.
- **Como o Anki instala.** A instalação apaga a pasta do complemento e a recria (`_install`, `qt/aqt/addons.py:497-524`):
  1. guarda `user_files` com um `rename` (`backupUserFiles`, l. 748-752);
  2. manda a pasta para a lixeira (`deleteAddon`, l. 526-527, que cai em `shutil.rmtree` se a lixeira falhar, `qt/aqt/utils.py:1039-1051`);
  3. cria a pasta de novo;
  4. devolve `user_files`;
  5. extrai o zip arquivo por arquivo.

## O que muda com a Ponte

O mapa decidiu que a Ponte abre o Anki **só para gravar** e o fecha depois, se foi ela que o abriu (decisão 3 do mapa #1118). Com isso:

- **O Anki aberto pela Ponte pode nunca consultar o AnkiWeb.**
  - Se ele vive menos de 20 s, a consulta não acontece.
  - Se vive um pouco mais, a consulta corre ao mesmo tempo que o fechamento. No Anki 26.11, a consulta tem um prazo de até 60 s (`fetch_update_info` → `get_addon_info` → `rslib/src/backend/ankiweb.rs:31,45`), e o download também (`pylib/anki/httpclient.py:36`).
  - Quanto tempo o Anki fica aberto para gravar é a pergunta de [#1123 (abrir e fechar o Anki)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1123), ainda aberta.
- **Fechar o Anki no meio da instalação pode deixar o complemento pela metade.** A documentação do Python diz: "Daemon threads are abruptly stopped at shutdown. Their resources (such as open files, database transactions, etc.) may not be released properly." A instalação roda nessa linha. Se o Anki fecha depois do passo que apaga a pasta e antes do fim da extração, sobra uma pasta incompleta. É o mesmo tipo de estrago do #502 (Remover pela metade no Windows). Isto foi **lido no código, não provado**.
  - Para usar a via 1, a Ponte tem de perguntar à Conexão se há uma instalação em andamento antes de fechar o Anki.
  - Hoje a atualização só tem os estados `em_dia`, `instalada` e `falhou` (`complemento/atualizacao.py:60-66`), e o `/health` só mostra os dois últimos (`:126-128`). Falta um estado "instalando".
- **Uma Ponte velha pode ficar no ar sem limite.** A via 1 só anda quando o Anki abre por tempo bastante.
  - Para quem estuda no Anki do computador, isso acontece quando a pessoa abre o Anki.
  - Para quem estuda só no celular, sobra o Anki que a Ponte abre para gravar.
  - Não há dado de quantas pessoas são de cada tipo, e esta pesquisa não usou dado de ninguém (**não medido**).
- **A extensão chega antes.** O Chrome procura atualização das extensões de 5 em 5 h (`kDefaultUpdateFrequency = base::Hours(5)`, `extensions/common/constants.h:115`, Chromium `main` `4008c126`). Com só a via 1, uma extensão nova encontra uma Ponte velha por dias. É o risco "uma Ponte velha com uma extensão nova quebra o contrato" da tabela de riscos do mapa.

## O que a via 1 ainda dá de graça

- **O complemento já traz a Ponte.** É ele que instala a Ponte na primeira vez (decisão 2 do mapa). Então toda versão nova do complemento traz a Ponte da mesma versão.
- **Não precisa de uma segunda abertura.** Depois que o Anki instala a versão nova do complemento, os arquivos novos já estão na pasta `addons21/<id>/`. A Ponte, ou o complemento na abertura seguinte, pode copiá-los dali. Basta conferir que a pasta está inteira, por exemplo com uma lista de `sha256` por arquivo.
- **A confiança é a mesma de hoje.** O que está em `addons21/<id>/` veio do AnkiWeb pelo próprio Anki, e qualquer um que escreve ali já roda código dentro do Anki.

## O que a via 1 pede

- **De segurança:** nada além do que já existe (o AnkiWeb e o Anki).
- **De código:**
  - o complemento, ou a Ponte, compara a versão da Ponte que está em `addons21/<id>/` com a que roda, e entrega a nova à [troca](6-trocar-os-arquivos-e-voltar.md);
  - um estado "instalando" no `/health` da Conexão, que a Ponte respeita antes de fechar o Anki.
