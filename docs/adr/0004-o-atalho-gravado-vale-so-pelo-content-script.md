# The recorded shortcut works only through the content script, so the manifest declares no `commands`

The shortcut that mines the selection or the caption (Alt+S by default, `lib/atalhos.js`, stored in `pm_atalho_legenda`) is recorded by the person in Configurações and handled by `content.js`. We chose that over Chrome's own `commands` because the content script accepts mouse buttons as part of a shortcut, and `chrome.commands` does not. `manifest.json` therefore declares no `commands` and does not start to, so the recorded shortcut is the only one and nothing is reserved.

With both a selection and a caption at hand, the caption wins while the video plays, and the selection wins with the video paused (the owner's decision, 2026-12-24, #1187).

The cost is accepted: with no `commands`, Chrome reserves no shortcut for the extension and lists none on `chrome://extensions/shortcuts`.
