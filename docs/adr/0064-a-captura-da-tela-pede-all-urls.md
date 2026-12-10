# A captura da tela pede `<all_urls>`

O relato ("Reportar bug", spec #970) leva uma captura da tela, só na parte privada (ADR 0061). Ela é tirada pelo service worker com `chrome.tabs.captureVisibleTab` no clique em Reportar, antes de a caixinha abrir, para a caixinha não aparecer na imagem.

**A regra.** A extensão declara `<all_urls>` em `host_permissions`. A captura sai em JPEG com teto de 1,5 MB (`lib/relato-captura.js`): primeiro a qualidade baixa, depois a largura, até caber; se nada couber, ou se a captura falhar, o relato sai sem imagem e a trilha ganha `acao CAPTURAR_TELA falhou`. Nesta fatia (#976), quem pede a captura são as telas da extensão (o Painel, a Boas-vindas e Minerar de uma foto). O popup não pede: ele não sai na imagem, e a aba de baixo pode ser qualquer página da pessoa. A captura no vídeo é a #985.

**Por quê.** O Chrome recusa `captureVisibleTab` sem `<all_urls>` ou `activeTab`, também numa página da própria extensão (o teste está no comentário da #970). O `activeTab` só é concedido depois de um gesto na interface do próprio Chrome (o ícone da extensão, o menu de contexto, um atalho de `chrome.commands`); um clique dentro do Painel não conta. O dono decidiu em 02/12, na #985, que a captura vale a permissão nova.

**Opções descartadas.** `optional_host_permissions` pedida no primeiro relato (o Chrome mostraria "ler e alterar todos os seus dados em todos os sites" só para relatar); desenhar a página num canvas (perde imagens de outras origens, o Shadow DOM e o estado de controles, e não é a tela de verdade); relato sem captura nas telas da extensão.

**Custo aceito.** Uma permissão a mais na revisão da Chrome Web Store, com a justificativa em `docs/loja/permissoes.md`. Segundo a spec, o aviso de instalação não muda, porque os scripts de conteúdo já rodam em `<all_urls>`. A captura pode mostrar algo pessoal (as Frases no Painel); por isso ela vai só à parte privada, depois do consentimento único da caixinha.
