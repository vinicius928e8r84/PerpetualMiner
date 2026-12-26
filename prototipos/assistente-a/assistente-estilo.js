globalThis.ESTILO_DO_ASSISTENTE = `
:host { all: initial; position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; color-scheme: dark; }
* { box-sizing: border-box; margin: 0; }
button, input { font: inherit; color: inherit; }
button { cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
[hidden] { display: none !important; }
:focus-visible { outline: 2px solid #F5B83D; outline-offset: 2px; }
.abrir { position: absolute; width: 44px; height: 44px; padding: 4px; border: 0; background: none; border-radius: 50%; pointer-events: auto; opacity: .62; transition: opacity .2s; }
.abrir:hover, .abrir:focus-visible, .abrir.parado { opacity: 1; }
.abrir span { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: rgba(18,17,16,.78); }
svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; display: block; }
.abrir svg { color: #F5B83D; }
.chat { position: absolute; display: flex; flex-direction: column; gap: 10px; padding: 12px; background: rgba(18,17,16,.94); color: #F2EEE6; border-radius: 14px; pointer-events: auto; font: 500 15px/1.45 Manrope, system-ui, sans-serif; overflow: hidden; }
.chat.embaixo { border-radius: 0; background: #121110; }
.chat.apertado { gap: 8px; }
.apertado .resposta .meu { display: none; }
.apertado .pedidos { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -12px; padding: 2px 12px; }
.apertado .pedidos > * { flex: none; }
.topo { display: flex; align-items: flex-start; gap: 6px; flex: none; }
.fala { flex: 1; min-width: 0; padding-top: 5px; font-size: 15px; font-weight: 600; line-height: 1.7; }
.fala button { border: 0; background: none; padding: 5px 1px; margin: -5px 0; border-radius: 4px; font-weight: 600; text-decoration: underline dotted #A89F90; text-underline-offset: 4px; }
.fala button:hover, .fala button[aria-pressed=true] { background: rgba(245,184,61,.3); }
.fechar { flex: none; width: 44px; height: 44px; margin: -8px -8px 0 0; border: 0; background: none; display: grid; place-items: center; color: #A89F90; border-radius: 10px; }
.fechar:hover { color: #F2EEE6; }
.resposta { overflow-y: auto; min-height: 0; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 8px; }
.resposta:empty { display: none; }
.resposta .meu { align-self: flex-end; max-width: 90%; padding: 4px 10px; border-radius: 12px 12px 3px 12px; background: #302D27; font-size: 13.5px; overflow-wrap: anywhere; }
.resposta .espera { color: #A89F90; }
.resposta:focus { outline: none; }
.resposta dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; }
.resposta dt { font-weight: 700; } .resposta dd { color: #D8D1C4; }
.linha, .pedidos { display: flex; flex-wrap: wrap; gap: 8px; flex: none; }
.pedido, .opcao { min-height: 40px; padding: 7px 11px; border: 1px solid #736B5D; border-radius: 999px; background: none; font-size: 13.5px; font-weight: 600; text-align: left; }
.pedido:hover, .opcao:hover:enabled { background: #302D27; }
.opcao { border-radius: 12px; width: 100%; }
.opcao:disabled { cursor: default; opacity: .6; }
.opcao.certa { border-color: #6FCF8E; background: rgba(111,207,142,.16); opacity: 1; }
.opcao.errada { border-color: #FF7A66; background: rgba(255,122,102,.14); opacity: 1; }
.escrever { display: flex; gap: 6px; flex: none; }
.escrever input { flex: 1; min-width: 0; height: 44px; padding: 0 12px; border: 1px solid #736B5D; border-radius: 12px; background: #1B1A17; font-size: 16px; }
.escrever input::placeholder { color: #A89F90; opacity: 1; }
.escrever button { width: 44px; height: 44px; border: 0; border-radius: 12px; background: #F5B83D; color: #1A1204; display: grid; place-items: center; }
.exemplo { flex: none; font-size: 11.5px; color: #A89F90; line-height: 1; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;
