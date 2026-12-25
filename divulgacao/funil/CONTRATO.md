# O que cada etapa conta

| Etapa | O que conta | Uma vez por | De onde vem o número |
|---|---|---|---|
| `visita` | A página da extensão na loja foi aberta. | Abertura da página. A mesma pessoa pode contar mais de uma vez. | Da loja, já hoje. |
| `instalacao` | A extensão foi instalada. | Instalação. Quem apaga e instala de novo conta de novo. | Da loja, já hoje. |
| `primeiro_cartao` | Um Envio terminou com pelo menos um Cartão novo no Anki. | Instalação. Só quem aceitou ser contado e instalou depois de a medição ligar. | Da função em `extensao/primeiro-cartao.js`, quando for ligada. |
| `pagamento` | A primeira cobrança de uma pessoa foi confirmada. | Cliente. Renovação não conta. | Do serviço de pagamento, se um dia existir. Hoje não existe. |

O receptor aceita as quatro etapas. Enquanto a loja der visita e instalação, não vale a pena mandar essas duas para ele: seria coletar de novo o que já se tem.

As etapas não seguem a mesma pessoa. São quatro somas separadas, e a passagem é a divisão de uma pela outra.

## O pedido

São quatro campos. Com um a mais ou um a menos, o pedido é recusado inteiro.

| Campo | Valor |
|---|---|
| `formato` | `1` |
| `etapa` | `visita`, `instalacao`, `primeiro_cartao` ou `pagamento` |
| `origem` | `loja`, `landing`, `ankiweb`, `github`, `youtube`, `reddit`, `indicacao`, `outra` ou `desconhecida` |
| `bilhete` | Um número sorteado só para esta entrega |

A loja não conta à extensão de onde a pessoa veio. Por isso, o primeiro Cartão sai como `desconhecida`, a não ser que a pessoa diga.

## Para que serve o bilhete

A internet pode cair depois de o receptor contar e antes de a resposta chegar. A extensão tenta de novo com o mesmo bilhete, e o receptor vê que já contou.

- Ele é sorteado na hora do primeiro Cartão, e não na instalação.
- A extensão o apaga quando a entrega termina, ou depois de 3 dias tentando.
- O receptor guarda só um resumo dele, que não volta ao original, sem etapa nem origem ao lado. O resumo é apagado depois de 7 dias.
- Nenhuma outra etapa usa o mesmo bilhete. Ele não liga uma etapa à outra.

## O que fica guardado

No receptor: o total por dia, etapa e origem; quantos pedidos o dia teve; e o resumo do bilhete, por 7 dias. O dia é o de São Paulo.

Na extensão: se o primeiro Cartão já foi contado, e se a pessoa aceitou.

## O que nunca é guardado

- E-mail, nome ou conta.
- Endereço IP. O programa não o lê. A Cloudflare, que hospedaria o receptor, vê o IP de toda conexão, como em qualquer site.
- Texto de Frase, palavra ou Cartão.
- Endereço ou título de página ou vídeo.
- Navegador, sistema, idioma ou país.
- Hora exata. Fica o dia.
- Código que acompanhe a pessoa ou a instalação.

## Limites que é bom saber

- O endereço que conta é aberto, porque a extensão não tem como guardar segredo. Alguém pode mandar contagens falsas. O receptor para em 10.000 por dia, para o estrago ter tamanho.
- Só conta quem aceitou. O número real de primeiros Cartões é maior, e o painel avisa.
- Quem já usava a extensão antes de ligar nunca é contado, porque o primeiro Cartão dessa pessoa já passou.
