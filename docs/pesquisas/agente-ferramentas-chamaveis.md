# Como o PerpetualMiner vira ferramentas que uma IA chama

Pesquisa do ticket #1049, do mapa #1035. Só pesquisa: nada foi implementado, nenhuma conta criada, nenhum conector instalado. **Todas as páginas citadas foram lidas em 2026-12-10.** Sem preços nem limites de memória. "Ferramenta" é uma ação que a IA chama pelo nome com argumentos em JSON (por exemplo, "mudar um Ajuste de envio").

## Resposta curta

1. **O agente embutido não precisa de MCP.** Com a chamada de função (function calling) da OpenAI ou do Gemini, o modelo devolve o nome da ferramenta e os argumentos, e o código da extensão a executa. Não há servidor novo nem instalação, e o MV3 não atrapalha, porque o modelo só devolve dados.
2. **O MCP remoto é o único artefato que Claude, ChatGPT e Cursor aceitam colando uma URL.** Ele custa caro aqui: exige um servidor HTTPS público (o produto não tem) com OAuth descobrível (DCR ou CIMD). Além disso, esse servidor só alcança a Nuvem, onde hoje estão só as Frases (ADR 0002). Os Ajustes ficam em `chrome.storage.local`.
3. **Um MCP local na Conexão com o Anki alcança o Cursor e o Claude Desktop (este via `.mcpb`).** Não alcança o conector por URL do Claude nem o ChatGPT. Ele precisa de uma credencial nova, além do HMAC do pareamento, e também não alcança os Ajustes.
4. **O WebMCP ainda não serve.** É proposta em origin trial no Chrome. O único agente de fora documentado que o usa é o navegador embutido do ChatGPT Desktop, não o Chrome.
5. **O "prompt de mão única" só instala o conector sozinho no Cursor.** No Claude, há um link que abre o diálogo preenchido, e a pessoa confirma. No ChatGPT, a pessoa segue passos manuais.
6. **Revisar antes de aplicar existe nos três:** anotações de leitura e escrita mais confirmação. **Desfazer não existe no protocolo:** precisa ser uma ferramenta nossa.
7. **Em todo caminho de fora, o resultado das ferramentas vai para o fornecedor do agente.**

## 1. Servidor MCP remoto

### O que a especificação exige

A revisão atual é a de 2026-07-28 ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)).

- **Transporte.** Há stdio e Streamable HTTP, em que cada mensagem é um POST para um endereço único. O servidor **MUST** validar `Origin` (contra DNS rebinding) e **SHOULD** escutar só em localhost quando é local ([transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)).
- **Sem sessão.** Não há `initialize`. Cada pedido leva a versão e as capacidades em `_meta`, e o servidor **MUST** responder `server/discover` ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). A Anthropic pede continuar atendendo versões antigas no mesmo endereço ([Elicitation](https://claude.com/docs/connectors/building/elicitation)).
- **Autenticação.** É opcional. Se usada em HTTP, **SHOULD** seguir OAuth 2.1 com RFC 9728, RFC 8414, RFC 8707, e DCR (RFC 7591) ou Client ID Metadata Document. O stdio pega a credencial do ambiente ([authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)).
- **Controle da pessoa.** "There SHOULD always be a human in the loop with the ability to deny tool invocations" ([tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)). O host **must** obter consentimento explícito antes de expor dados do usuário e antes de chamar ferramentas ([Security and Trust](https://modelcontextprotocol.io/specification/2026-07-28)).

### O que cada agente exige

| | Claude | ChatGPT | Cursor |
|---|---|---|---|
| Como adicionar | Conectores → "Adicionar conector personalizado" com a URL ([add-unlisted](https://claude.com/docs/connectors/custom/add-unlisted)) | Plugins → "+" → "Add custom MCP server", aceitar o aviso de risco, criar o plugin, instalar ([custom MCP](https://developers.openai.com/api/docs/guides/custom-mcp-server)) | `url` no `~/.cursor/mcp.json` ou link de instalação ([MCP](https://docs.grok.com/build/agents-window/mcp)) |
| Plano | Free, Pro, Max, Ultra, Team e Enterprise. O Free tem **1** conector personalizado. No Team e no Enterprise, quem adiciona é o Owner ([add-unlisted](https://claude.com/docs/connectors/custom/add-unlisted)) | **Divergente** (nota abaixo) | A página de MCP não liga o recurso a plano |
| De onde parte a conexão | Da nuvem da Anthropic, inclusive no Desktop. Exige internet pública na porta 443 ([11175166](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)) | Da OpenAI. Exige HTTPS público ou Secure MCP Tunnel ([connect](https://developers.openai.com/plugins/deploy/connect-chatgpt)) | Da máquina da pessoa; o exemplo usa `http://localhost:3000/mcp` |
| Autenticação | OAuth (DCR, CIMD, credencial guardada pela Anthropic se listado) ou cabeçalho fixo. Sem `client_credentials`. Retorno em `https://claude.ai/api/mcp/auth_callback` ([authentication](https://claude.com/docs/connectors/building/authentication)) | OAuth (cliente fixo, CIMD ou DCR), nenhuma, ou misto ([custom MCP](https://developers.openai.com/api/docs/guides/custom-mcp-server)) | OAuth com PKCE via RFC 9728 e 8707, DCR ou cliente fixo. Retornos `https://www.cursor.com/agents/mcp/oauth/callback` e `http://localhost:8787/callback` ([MCP](https://docs.grok.com/build/agents-window/mcp)) |
| Diretório | Portal `claude.ai/directory/manage`, para quem tem plano pago, com revisão ([submission](https://claude.com/docs/connectors/building/submission)). Exige anotações e leitura e escrita em ferramentas separadas ([review criteria](https://claude.com/docs/connectors/building/review-criteria)) | Verificação de identidade, domínio público, conta de teste, 5 casos positivos e 3 negativos, vídeo ([submission](https://developers.openai.com/plugins/deploy/submission), [app review](https://developers.openai.com/plugins/deploy/app-review)). Precisa funcionar no celular ([guidelines](https://developers.openai.com/plugins/plugin-guidelines)) | Marketplace com revisão manual de cada plugin ([plugins](https://docs.grok.com/build/agents-window/plugins)) |

**A divergência do ChatGPT.** A página do desenvolvedor só diz "use ChatGPT on the web", sujeito às permissões do workspace. A central de ajuda diz: "Custom MCP server connections and full MCP support are available for ChatGPT Business and Enterprise/Edu customers on ChatGPT web", e que não há suporte no celular ([12584461](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)). **Não conferi** o que um Plus ou Pro pessoal vê: conferir exige conta.

**O nome do Cursor.** `cursor.com/docs/...` e `cursor.com/llms.txt` redirecionam (HTTP 308) para `docs.grok.com`, onde o produto se chama "Grok Build". Os nomes `.cursor/mcp.json` e `cursor://` continuam. Esta pesquisa cita essas páginas.

### O que isso significa para o PerpetualMiner

- **Servidor novo.** Um MCP remoto é um serviço novo com endereço público; o Firestore é só banco.
- **Login.** O login de hoje é o Google pela extensão (`chrome.identity.launchWebAuthFlow`, ADR 0002). O conector precisa de um servidor de autorização próprio, descobrível e com DCR ou CIMD. A alternativa mais simples é uma chave colada no cabeçalho (Claude e Cursor aceitam), mas aí a pessoa carrega um segredo.
- **Os Ajustes não estão na Nuvem.** Ficam em `chrome.storage.local` (`lib/ajustes-de-envio.js`, `lib/atalhos.js`, `lib/configuracao.js`). Uma ferramenta remota que mude um Ajuste exige uma de duas coisas:
  - **(a)** os Ajustes subirem para a Nuvem, o que contraria o ADR 0002;
  - **(b)** uma fila de pedidos na Nuvem que a extensão aplica quando abre.

## 2. Servidor MCP local

### O que a pessoa instala

- **Claude Desktop.**
  - Instala um `.mcpb`: um zip com o servidor e um `manifest.json`, aberto com dois cliques. O servidor roda por stdio, e o Node já vem com o Claude Desktop no macOS e no Windows ([MCPB](https://claude.com/docs/connectors/building/mcpb)).
  - O diretório não aceita mais `.mcpb`, então a pessoa instala o arquivo à mão ([10949351](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop)).
  - O conector por URL não serve para servidor local, porque parte da nuvem ([11175166](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)).
- **ChatGPT.**
  - "Can I connect to a local MCP server? Not directly" ([12584461](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)).
  - O túnel pede um `tunnel-client` e uma organização na OpenAI Platform ([tunnels](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)).
  - Um plugin pessoal com "local MCP apps" roda só no ChatGPT Desktop ([20001256](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)).
  - Publicar um plugin com MCP local é "limited to approved partners" ([desktop-only](https://developers.openai.com/plugins/deploy/desktop-only)).
- **Cursor.**
  - Basta uma entrada no `mcp.json`, com um comando (stdio) ou uma `url` local.
  - Também há o link `cursor://anysphere.cursor-deeplink/mcp/install?name=…&config=<base64>`, que pede confirmação ([install links](https://docs.grok.com/build/agents-window/mcp/install-links)).

### A Conexão com o Anki como esse servidor

**Fatos do código.**

- A Conexão escuta em `127.0.0.1:8766` (`complemento/configuracao.py`).
- Só aceita `Origin` igual a `chrome-extension://<id>`.
- Fora do pareamento e de `/health`, exige a assinatura HMAC (`complemento/servidor.py`, `_pedido_aceito`; ADR 0011).

**O que mudaria.**

- **Transporte.** Uma rota `/mcp` em Streamable HTTP serviria o Cursor direto. Para o Claude Desktop, entraria um `.mcpb` pequeno que repassa do stdio para o HTTP local, rodando no Node que já vem com o app.
- **Credencial.** Um cliente MCP não assina com o HMAC e manda outro `Origin`, ou nenhum. A rota precisaria de um segredo próprio, que a pessoa põe no `mcp.json` ou no `.mcpb`. É uma regra nova ao lado do ADR 0011.
- **Alcance.** Viram ferramentas fáceis o que a Conexão já vê: o Anki (baralhos, Termos, Envio), a chave da OpenAI (ADR 0012) e o login do ChatGPT. As Frases e os Ajustes estão na extensão, e hoje é a extensão que chama a Conexão, nunca o contrário. Mudar um Ajuste exige, de novo, uma fila que a extensão busque. E tudo depende de o Anki estar aberto.
- **Biblioteca.** A Conexão usa só a biblioteca padrão (ADR 0050). O MCP é JSON-RPC sobre HTTP e dispensa SDK, mas os SDKs oficiais não entrariam.

## 3. Ferramentas no navegador

### WebMCP

- **Especificação.** É um "Draft Community Group Report" do W3C WebML CG, de 10/12/2026, fora da trilha de padrão ([spec](https://webmachinelearning.github.io/webmcp/)).
- **API.** A página registra ferramentas com `document.modelContext.registerTool`. As anotações são `readOnlyHint`, `untrustedContentHint` e `consequentialHint`; a última existe "so the agent or browser can request user confirmation". O rascunho tem `requestUserInteraction()` ([imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api), [secure tools](https://developer.chrome.com/docs/ai/webmcp/secure-tools)).
- **Chrome.** O estado é "Proposed": dev trial desde o 146 e origin trial do 149 ao 156 ([chromestatus](https://chromestatus.com/feature/5117755740913664)). A API ainda muda; o Chrome 160 trocou o formato de `getTools()` ([updates](https://developer.chrome.com/docs/ai/webmcp/updates)).
- **Quem chama essas ferramentas.**
  - **ChatGPT:** os "site tools" usam WebMCP, mas "only in the ChatGPT desktop app's built-in browser, not in Chrome" ([20001423](https://help.openai.com/en/articles/20001423-using-site-tools-in-the-chatgpt-desktop-app)).
  - **Claude:** as páginas lidas (conectores e Claude no Chrome) não citam WebMCP.
  - **Chrome:** as extensões de exemplo do Google "are separate from Gemini in Chrome" ([webmcp](https://developer.chrome.com/docs/ai/webmcp)).
- **Extensões.** "Chrome Extensions can query and execute WebMCP tools with content scripts" (mesma página): a extensão pode ser o agente. Não achei documento sobre uma página `chrome-extension://`, como o Painel, *expondo* ferramentas.

### Agente embutido no Painel, sem MCP

- **Chamada de função.** OpenAI: "a function definition allows the model to pass data to your application, where your code can access data or take actions" ([function calling](https://developers.openai.com/api/docs/guides/function-calling)). O Gemini tem o mesmo mecanismo ([function calling](https://ai.google.dev/gemini-api/docs/function-calling)). Quem executa é a extensão, que já alcança `chrome.storage`, a Conexão e a Nuvem.
- **Modelo no próprio Chrome.** A Prompt API vale em extensões desde o Chrome 138 e tem requisitos de hardware ([prompt API](https://developer.chrome.com/docs/ai/prompt-api)). O uso de ferramentas nela ainda está atrás de `chrome://flags/#prompt-api-tool-use` ([webmcp](https://developer.chrome.com/docs/ai/webmcp)).
- **Um catálogo só.** Nome, descrição, esquema e anotações têm a mesma forma na chamada de função, no MCP e no WebMCP. Um catálogo escrito para o agente embutido serve a um MCP depois. Onde a IA roda e quem paga é do #1046.

## 4. O "prompt de mão única"

| | Instalar o conector | Abrir uma página | Chamar uma URL nossa |
|---|---|---|---|
| Claude | Não sozinho. O prompt traz `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=…&connectorUrl=…`, e a pessoa confirma ([directory vs custom](https://claude.com/docs/connectors/building/directory-vs-custom)) | O Claude no Chrome (Pro e acima) age no Chrome da pessoa, com aprovação conforme o modo ([12012173](https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome), [permissões](https://support.claude.com/en/articles/12902446-claude-in-chrome-permissions-guide)). Páginas `chrome-extension://`: não documentado | A Conexão não: a chamada parte da nuvem |
| ChatGPT | Não: passos manuais em Plugins; não achei link de instalação | Os site tools rodam só no navegador embutido do Desktop, com estado próprio | A Conexão não |
| Cursor | **Sim:** o agente escreve o `mcp.json` (inferência minha: ele edita arquivos, e o MCP se configura por arquivo) ou oferece o link `cursor://`, que pede confirmação | Fora das páginas lidas | Sim, com o servidor no `mcp.json`; pede aprovação por padrão |

## 5. Revisar antes de aplicar, e desfazer

- **Anotações.**
  - **Especificação:** `readOnlyHint`, `destructiveHint`, `idempotentHint` e `openWorldHint`, tratadas como não confiáveis se o servidor não for confiável ([tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)).
  - **Claude:** elas são obrigatórias na revisão, e "Read-only tools can run without per-call confirmation" ([review criteria](https://claude.com/docs/connectors/building/review-criteria)).
  - **ChatGPT:** "Tools without this hint are treated as write actions", e escrita pede confirmação por padrão; a escolha pode valer só para aquela conversa ([custom MCP](https://developers.openai.com/api/docs/guides/custom-mcp-server)).
  - **Cursor:** pede aprovação antes de toda ferramenta MCP e mostra os argumentos ([MCP](https://docs.grok.com/build/agents-window/mcp)).
  - **WebMCP:** usa `consequentialHint`.
- **Pedido no meio da chamada (elicitation).**
  - **Especificação:** um formulário ou um link; segredo **must** ir por link ([elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)).
  - **Claude:** mostra os dois na web, no Desktop e no celular, na versão 2026-07-28 ([Elicitation](https://claude.com/docs/connectors/building/elicitation)).
  - **Cursor:** "Elicitation: Supported".
  - **ChatGPT:** orienta usar elicitation só para dados que faltaram, nunca para segredos ([build MCP server](https://developers.openai.com/plugins/build/mcp-server)).
- **Desfazer.** Nem o MCP nem o WebMCP têm "desfazer". Precisa ser uma ferramenta (por exemplo, `desfazer_ultimo_ajuste`) apoiada no valor anterior que o produto guarde. A regra do Claude de separar leitura e escrita, recusando uma ferramenta genérica com o método como parâmetro, serve de modelo ao catálogo.

## 6. O que a IA vê

- **Agentes de fora.** O resultado de cada ferramenta entra na conversa e vai ao modelo do fornecedor.
- **ChatGPT.** "For ChatGPT Free, Plus, Go, and Pro users: OpenAI may use information accessed from apps to train our models if your 'Improve the model for everyone' setting is on". No Business, Enterprise e Edu, não por padrão; com a Memória ligada, o ChatGPT pode lembrar o que veio dos apps ([11487775](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt)).
- **Claude e Cursor.** Não li as políticas de dados deles.
- **Remoto.** Os dados passam também pelo nosso servidor novo. Se ele ler as Frases, elas saem da Nuvem para o fornecedor do agente.
- **Local.** Não há servidor nosso no caminho, mas o resultado vai do mesmo jeito ao modelo do agente.
- **Embutido.** Vai ao fornecedor que o produto escolher (#1046). É o único caminho em que o próprio produto decide o que mandar.

## Tabela final

| Caminho | O que a pessoa instala | Onde roda | Quem paga o modelo | Claude | ChatGPT | Cursor |
|---|---|---|---|---|---|---|
| Agente embutido (chamada de função) | Nada além da extensão | Ferramentas na extensão; modelo onde o #1046 decidir | O que o #1046 decidir (hoje a IA dos cartões usa o plano do ChatGPT ou a chave, ADR 0013) | — | — | — |
| MCP remoto | A URL ou o link, mais o login OAuth | Servidor novo nosso, público | A assinatura da pessoa no agente | Todos os planos (Free: 1 conector) | Web; plano divergente nos docs | Sim |
| MCP local na Conexão | A Conexão (já tem), mais o `mcp.json` ou o `.mcpb` | Máquina da pessoa, com o Anki aberto | A assinatura da pessoa no agente | Só o Desktop, via `.mcpb` | Não direto (túnel ou plugin "Desktop only") | Sim |
| WebMCP | Nada | Página aberta | O agente do navegador | Não documentado | Só no navegador do ChatGPT Desktop | Não documentado |
| Prompt de mão única | Nada; a pessoa confirma a instalação | — | A assinatura da pessoa | Abre o diálogo preenchido | Não instala | Instala sozinho ou pelo link |

## Não conferido

- O que Plus e Pro pessoais veem no ChatGPT: os docs divergem, e conferir exige conta.
- Se o Claude no Chrome opera páginas `chrome-extension://`.
- Se uma página de extensão pode expor ferramentas WebMCP.
- As políticas de dados do Claude e do Cursor para conteúdo de conectores.
