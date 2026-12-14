# The Chrome Web Store listing is synced by a VPS timer that drives the developer dashboard

The Chrome Web Store API (v2 and v1.1) has no endpoint for the listing: description, images, privacy answers and permission justifications are only in the developer dashboard (checked in the two discovery documents on 2026-12-13, #1100). The owner wants the listing to follow the repository the way the AnkiWeb page does, so the listing source is in `docs/loja/` and `scripts/ficha-da-loja/sincronizar.js` drives the dashboard with Playwright.

**Where it runs.** On a systemd user timer on the VPS, every hour, not on GitHub: Google blocks the login on a runner. The browser profile is persistent and already logged in; the script never types a password and never reads a cookie or a password (the one-time login is done by a person, in the profile's window, `docs/loja/ficha-automatica.md`). The AnkiWeb job logs in with secrets on every run; this one cannot, because Google's login on a fresh browser asks for a second step and flags automation.

**What it does.** It reads each field, compares with the repository (ignoring line breaks and repeated spaces), fills only what differs, saves the draft, and submits for review only if something changed, or if an earlier run left a saved draft that the dashboard would not submit. `--ensaio` stops before saving and keeps a screenshot of each tab. Images are compared by the SHA-256 of the file against a state file next to the profile, because the dashboard does not give the image bytes back.

**Left by hand.** The privacy practices (data types), the category and the summary. The summary is read by the store from the package's `manifest.json`, so it only changes with a published version.

**How `Publicação em dia` sees it.** It reads the public page `chromewebstore.google.com/detail/<id>` (no login) and compares description, summary, privacy policy address and image counts; it does not see the permission justifications or the single purpose. A page it cannot read is "não deu para conferir".

**Risks accepted.** The dashboard is a screen Google can change; the script fails loudly naming the field and saves nothing. The tests prove the script against a fake dashboard, not against Google's, so the labels in `scripts/ficha-da-loja/painel.js` must be checked once with `--inspecionar` and `--ensaio` after the login. Google may log the profile out or distrust an automated browser; the fix is the one-time login again, and the check shows the lag after 24 hours.
