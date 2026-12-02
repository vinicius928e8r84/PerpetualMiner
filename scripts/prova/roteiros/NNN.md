# Roteiro da prova real: PR #NNN, Reportar no vídeo

O que a PR promete: no player, o círculo com o inseto acima do botão de minerar (com o mouse em cima), o "Frase errada? Reportar" que abre sozinho depois de minerar, o "Reportar" dentro do aviso de falha e a caixinha dentro do player; o vídeo pausa ao abrir e volta ao fechar só se tocava; o relato leva a parte pública e a privada do vídeo e chega ao Worker no formato que o Worker aceita.

O envio a um Worker de verdade é da #973/#974 e fica fora desta prova. Aqui o Worker é o **simulado** do roteiro 989 (HTTPS local, resposta `criado` do contrato), e o corpo recebido ainda passa pelo esquema do Worker (`relato/worker/src/esquema.mjs`), sem perder campo.

## Como rodar

Do diretório do repositório, com `e2e/` instalado (`cd e2e && npm ci && npm run setup`) e `openssl` no PATH:

```sh
node scripts/prova/roteiros/NNN-conduzir.js <pasta das evidências>
```

`NNN-conduzir.js` sobe uma página de player local (`http://127.0.0.1:<porta>/player.html?sessao=token-secreto-da-ana#minuto-3`, um `<video>` tocando e uma legenda), o Worker simulado e o Chromium com a extensão sem empacotar, em perfil temporário, com `relato.perpetualminer.com` apontado para o Worker simulado.

## Passos e o que se confere

1. Com o mouse fora do botão de minerar não há círculo. Com o mouse em cima, o círculo aparece acima do botão (`1-circulo-no-hover.png`).
2. Clicar no círculo abre a caixinha "Reportar um problema" **dentro** do player (`2-caixinha-no-player.png`); o vídeo, que tocava, pausa. Esc fecha e o vídeo volta a tocar.
3. Abrir de novo, escrever e Enviar: chega um só relato ao Worker (`relato-lugar-fixo.json`), aceito pelo esquema do Worker sem tirar campo. `publico.por` = `lugar-fixo`, `tela` = `overlay`, `video` com fonte `web`, leitor `visual`, 1 vídeo, sem tela cheia, `tocando` verdadeiro (tocava quando a caixinha abriu), botão `no-player`, sem última tentativa. `privado.endereco` sai **sem** `?sessao=...` e sem `#minuto-3`; `privado.legenda` traz o texto e a forma (`span.texto` e até 3 ancestrais); `privado.tempoDoVideo.atual` é número e a transmissão ao vivo não tem duração; não há `privado.frase`.
4. Em outra aba, **Alt+S**: o aviso "Frase minerada" e o círculo abertos como "Frase errada? Reportar" (`3-frase-errada.png`). Clicar e Enviar: `publico.por` = `frase-errada`, `video.ultimaTentativa` = `MIN-01` ou `MIN-02`, `video.idiomaDaCaptura` = `en`, e `privado.frase` com o texto da legenda e as Palavras (`relato-frase-errada.json`).
5. Em outra aba, sem legenda na tela, **Alt+S**: o aviso MIN-04 traz o botão "Reportar" dentro (`4-aviso-de-falha-com-reportar.png`). Clicar e Enviar: `publico.por` = `aviso-de-erro`, `codigo` = `MIN-04` e `video.ultimaTentativa` = `MIN-04` (`relato-aviso-de-erro.json`).
6. Nenhum relato tem o `token-secreto-da-ana` do endereço.

O script sai com 0 e imprime uma linha `ok:` por item; qualquer divergência derruba com o motivo.

## Fora desta prova

- Um Worker real, o domínio definitivo e a política de privacidade (#973, #974).
- A captura da tela do vídeo (#985) e a fila de relatos que não saíram (#972).
- Tela cheia de verdade e as plataformas (YouTube, Netflix…): o e2e cobre a tela cheia na página de teste.
