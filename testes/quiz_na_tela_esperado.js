'use strict';

module.exports = {
  perfil: {"cabecalho":["","","","",""],"tela":"b74849fed396fc9f"},
  primeira: {"cabecalho":["Pergunta 1 de 3","Sequência: 0","Pontos: 0","atual falta falta","0"],"tela":"ac181cefb9295cde","botoes":[["Eu liguei pa","","",""],["Eu teria lig","","",""],["Eu vou ligar","","",""],["Eu não ligue","","",""],["Não sei","","",""]],"feedback":""},
  acertou: {"cabecalho":["Pergunta 1 de 3","Sequência: 1","Pontos: 101","acertou falta falta","1"],"tela":"a4b0fa003dff0aef","botoes":[["Eu liguei pa","","desligado",""],["Eu teria lig","certa","desligado","true"],["Eu vou ligar","","desligado",""],["Eu não ligue","","desligado",""],["Não sei","","desligado",""]],"feedback":"Certo.","chamadas":[["festa.acertou","Eu teria ligado mais cedo, mas meu celular descarregou.",1],["som.acerto",11,1],["saltar","quiz__sequencia"],["saltar","quiz__placar"]],"atrasos":[1000]},
  escuta: {"cabecalho":["Pergunta 2 de 3","Sequência: 1","Pontos: 101","acertou atual falta","1"],"tela":"096d39fa5d60ced3","botoes":[["Ouvir de nov","","",""],["Você sabe a ","","",""],["Eu preciso c","","",""],["Você pode me","","",""],["A farmácia m","","",""],["Não sei","","",""]],"feedback":"","chamadas":[["Audio","data:audio/mpeg;base64,AAAA"],["play"]],"pedidos":[{"lang":"en","sotaque":"com","texto":"Could you tell me where the nearest pharmacy is?"}],"aviso":true},
  errou: {"cabecalho":["Pergunta 2 de 3","Sequência: 0","Pontos: 101","acertou errou falta","0"],"tela":"f17624dc20e11b51","botoes":[["Ouvir de nov","","",""],["Você sabe a ","","desligado",""],["Eu preciso c","","desligado",""],["Você pode me","certa","desligado","true"],["A farmácia m","errada","desligado",""],["Não sei","","desligado",""]],"feedback":"Não foi essa. A certa está marcada.","chamadas":[["pause"]],"atrasos":[1000]},
  terceira: {"cabecalho":["Pergunta 3 de 3","Sequência: 0","Pontos: 101","acertou errou atual","0"],"tela":"395948ec143e22da","botoes":[["Ela consegui","","",""],["Ela não quis","","",""],["Ela perdeu o","","",""],["Ela não cons","","",""],["Não sei","","",""]],"feedback":""},
  nao_sei: {"cabecalho":["Pergunta 3 de 3","Sequência: 0","Pontos: 101","acertou errou pulou","0"],"tela":"f377c6157efc2145","botoes":[["Ela consegui","","desligado",""],["Ela não quis","","desligado",""],["Ela perdeu o","","desligado",""],["Ela não cons","certa","desligado","true"],["Não sei","","desligado",""]],"feedback":"A certa está marcada.","chamadas":[["som.naoSei"]]},
  resultado: {"cabecalho":["","","","",""],"tela":"af2021dd0355c411","chamadas":[["ranking.montar","en","iniciante",1,3,1],["revelacao","iniciante",{"acertos":1,"perguntas":3,"melhorSequencia":1,"escuta":{"acertos":0,"perguntas":1},"pontos":101}],["resumo",{"acertos":1,"perguntas":3,"melhorSequencia":1,"escuta":{"acertos":0,"perguntas":1},"pontos":101}],["estilo.campo","en","iniciante"],["ranking.iniciar"]]},
  usou: {"usados":["iniciante"],"desligado":true},
  falhas_do_audio: {"sem conexão e o Google não fala":{"aviso":"Não deu para tocar o áudio. Tente de novo.","oculto":false,"esperado":"Não deu para tocar o áudio. Tente de novo."},"o Google recusou pela Conexão":{"aviso":"Não deu para tocar o áudio. Tente de novo.","oculto":false,"esperado":"Não deu para tocar o áudio. Tente de novo."},"resposta sem áudio":{"aviso":"Não deu para tocar o áudio. Tente de novo.","oculto":false,"esperado":"Não deu para tocar o áudio. Tente de novo."}},
  recusa_de_tocar: {"aviso":"Não deu para tocar o áudio. Tente de novo.","oculto":false},
  ouvir_de_novo: {"chamadas":[["pause"],["Audio","data:audio/mpeg;base64,BBBB"],["play"]],"aviso":true,"pedidosNovos":0},
  sair: {"saidas":["en"],"chamadas":[["pause"]],"vivos":0},
  alfabeto: {"cabecalho":["","","","",""],"tela":"57545a213f16e231"},
  sem_alfabeto: {"cabecalho":["","","","",""],"tela":"99691e6af8760402","chamadas":[["estilo.campo","ru","iniciante"]]},
  perfil_do_russo: {"cabecalho":["","","","",""],"tela":"ebd1c3bf1f5e420e"},
};
