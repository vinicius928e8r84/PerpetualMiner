# The Envio waits before paying for images when the free photos run out

Openverse without a key allows few searches a day per address. Its refusal (HTTP 429) used to look like “no photo found”, so the engine kept searching and then paid for a generated image without telling anyone.

Now the refusal is its own signal (`CotaEsgotada`), and nobody searches again until the time Openverse gave, not even after Anki is reopened: that time is kept in `user_files/cota-das-fotos.json` and never holds for more than a day: a time further away than that (the clock was wrong) is forgotten. A 429 on an Openverse thumbnail is the same refusal; a 429 from the site that hosts the original photo is not. When a Card would only have a paid image because the search was refused, the Envio waits (`waiting: { reason: "photo_quota" }`), as it does for the plan limit (ADR 0055), and says so with the button Gerar imagens (pago) (`POST /jobs/gerar-imagens`). The click holds for that Envio until it ends; Tentar de novo asks for it again. Without it the Envio goes on by itself when the quota is back. Without an OpenAI key nothing would be paid, so nothing waits.

Waiting is the only way to be sure the notice comes before the spending, even with the panel closed. The cost is that someone with an OpenAI key can meet this pause almost every day.

**Provisional.** What the person sees when the quota runs out, and where the photos come from, is decided in #1218. The choice sits in one place, `EsperaDoEnvio.paga_as_imagens()`: returning `True` there turns the pause off.
