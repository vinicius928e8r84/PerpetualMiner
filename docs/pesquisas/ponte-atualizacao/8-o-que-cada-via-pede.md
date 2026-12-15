# 8. O que cada via pede

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

| Via | Chega a tempo? | Segurança (conferir o que chegou) | Código | Veredito |
|---|---|---|---|---|
| 1. O complemento, quando o Anki abre | Não sozinha. Uma Ponte velha fica no ar até o Anki abrir por tempo bastante, sem limite. | Nenhuma nova: o arquivo vem do AnkiWeb pelo próprio Anki. A Ponte confere que a pasta está inteira. | A Ponte copia a versão nova de `addons21/<id>/`. A Conexão ganha um estado "instalando" no `/health`, e a Ponte não fecha o Anki nesse estado. | Segunda via. |
| 2. O AnkiWeb fora do Anki | Sim. | O AnkiWeb não dá hash. Seria preciso publicar em outro lugar, depois do upload, um `sha256` do arquivo que ele serve. | Imitar o pedido do Anki (`v=`, `p=`). | **Fora**: os termos não aceitam clientes de terceiros. |
| 3. Um lançamento no GitHub | Sim: no máximo um intervalo de consulta (6 h) depois do lançamento. Chega antes da extensão. | HTTPS, `digest` da API e assinatura Ed25519 nossa. Lançamentos imutáveis no repo. Recusar versão velha, versão recusada e zip com caminho para fora. | No CI: empacotar, assinar e lançar. Na Ponte: consulta periódica, download, conferência e troca. | Reserva para consertos urgentes da Ponte. |
| 4. A extensão entrega a Ponte que traz | Sim: logo depois de o Chrome atualizar a extensão (de 5 em 5 h). A Ponte nunca fica atrás da extensão. Um conserto só da Ponte espera a revisão da loja. | Canal pareado (HMAC) e assinatura Ed25519 nossa. As mesmas recusas da via 3. | No CI: assinar o pacote que a extensão já leva. Na extensão: comparar versões e enviar. Na Ponte: receber, conferir e trocar. | **Recomendada.** |

Todas as vias terminam na mesma troca ([parte 6](6-trocar-os-arquivos-e-voltar.md)):

- uma pasta por versão;
- o ponteiro gravado com `os.replace`;
- a pasta de trabalho, o log e os dados fora das pastas de versão;
- a velha lança a nova e sai;
- o prazo de 5 s no `/health`;
- a volta para a anterior, com a nova na lista de recusadas.

**O que a recomendação deixa para o dono decidir:**

- se a via 3 entra já, ou só quando um conserto da Ponte não puder esperar a loja;
- onde fica a chave privada: num segredo do ambiente `publicacao`, ou com o dono, fora do GitHub ([parte 5](5-conferir-o-que-chegou.md)).
