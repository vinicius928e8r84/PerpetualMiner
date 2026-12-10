#!/usr/bin/env bash
set -u
AQUI="$(cd "$(dirname "$0")" && pwd)"
SCRIPTS="${PM_SCRIPTS_DIR:-$AQUI}"
TMP="$(mktemp -d)"
export PM_VERIFY_ROOT="$TMP/root" PM_HEAVY_RUN=env
mkdir -p "$PM_VERIFY_ROOT"
falhas=0; extras=(); outro=""; outro_id=""
mkdir -p "$TMP/bin"
cat > "$TMP/bin/npx" <<'STUB'
#!/usr/bin/env bash
trap '' TERM
touch "$PM_STUB_MARCA"
[ -n "${PM_STUB_ARGS:-}" ] && echo "$*" > "$PM_STUB_ARGS"
[ -n "${PM_STUB_NICE:-}" ] && nice > "$PM_STUB_NICE"
[ "${PM_STUB:-}" = rapido ] && { echo hi; exit 0; }
[ "${PM_STUB:-}" = falha-com-filho ] && { ( trap '' TERM; for _ in $(seq 100); do sleep 1; done ) >/dev/null 2>&1 & echo "job failed"; exit 1; }
for _ in $(seq "${PM_STUB_SEGUNDOS:-120}"); do sleep 1; done
STUB
chmod +x "$TMP/bin/npx"
export PATH="$TMP/bin:$PATH" PM_STUB_MARCA="$TMP/stub-iniciou"
esperar() { local i; for i in $(seq 100); do eval "$1" && return 0; sleep 0.1; done; return 1; }
vivo() { kill -0 "$1" 2>/dev/null; }
trap 'for p in "${extras[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null; done; for r in "$PM_VERIFY_ROOT"/*/; do [ -f "$r/drive.pid" ] && "$AQUI/cleanup.sh" "$(basename "$r")" >/dev/null 2>&1; done; [ -n "${outro:-}" ] && "$outro/cleanup.sh" "$outro_id" >/dev/null 2>&1; rm -rf "$TMP"' EXIT
passou() { echo "ok    $1"; }
falhou() { echo "FAIL  $1"; falhas=$((falhas + 1)); }

for id in '../escape' 'a/b' '.' '..' '-rf' '.hidden' ''; do
  "$SCRIPTS/cleanup.sh" "$id" >/dev/null 2>&1 && falhou "cleanup accepted run-id '$id'" || passou "cleanup refuses run-id '$id'"
  "$SCRIPTS/drive.sh" "$id" --list >/dev/null 2>&1 && falhou "drive accepted run-id '$id'" || passou "drive refuses run-id '$id'"
done

vitima="$TMP/vitima"; mkdir -p "$vitima/tmp" "$vitima/pw-output" "$vitima/evidence"
echo keep > "$vitima/tmp/a"; echo keep > "$vitima/pw-output/b"; echo keep > "$vitima/evidence/c"
ln -s "$vitima" "$PM_VERIFY_ROOT/fora"
"$SCRIPTS/cleanup.sh" fora >/dev/null 2>&1 && falhou "cleanup accepted a symlinked run dir" || passou "cleanup refuses a symlinked run dir"
[ -f "$vitima/tmp/a" ] && [ -f "$vitima/pw-output/b" ] && [ -f "$vitima/evidence/c" ] && passou "outside directory untouched by cleanup" || falhou "cleanup deleted files OUTSIDE the verification root"
"$SCRIPTS/drive.sh" fora --list >/dev/null 2>&1 && falhou "drive accepted a symlinked run dir" || passou "drive refuses a symlinked run dir"
[ ! -e "$vitima/drive.pid" ] && [ ! -e "$vitima/evidence/run.log" ] && passou "outside directory untouched by drive" || falhou "drive wrote OUTSIDE the verification root"

mkdir -p "$PM_VERIFY_ROOT/ligado/evidence" "$TMP/alvo"; echo keep > "$TMP/alvo/x"
ln -s "$TMP/alvo" "$PM_VERIFY_ROOT/ligado/tmp"
"$SCRIPTS/cleanup.sh" ligado >/dev/null 2>&1 && falhou "cleanup accepted a symlinked tmp" || passou "cleanup refuses a symlinked tmp"
[ -f "$TMP/alvo/x" ] && passou "symlink target intact" || falhou "symlink target deleted"

mkdir -p "$PM_VERIFY_ROOT/velho/evidence" "$PM_VERIFY_ROOT/velho/tmp"
inicio() { ps -o lstart= -p "$1" | tr -s ' ' | sed 's/^ //; s/ $//'; }
sleep 300 & p1=$!; extras+=("$p1")
echo "$p1" > "$PM_VERIFY_ROOT/velho/drive.pid"
"$SCRIPTS/cleanup.sh" velho >/dev/null 2>&1
vivo "$p1" && passou "unrelated process survives a pid-only drive.pid" || falhou "cleanup killed an unrelated process named by a pid-only file"
sleep 300 & p2=$!; extras+=("$p2")
printf '%s\nMon Jan  1 00:00:00 2001\n' "$p2" > "$PM_VERIFY_ROOT/velho/drive.pid"
"$SCRIPTS/cleanup.sh" velho >/dev/null 2>&1
vivo "$p2" && passou "unrelated process survives a drive.pid with the wrong start time" || falhou "cleanup killed an unrelated process"
sleep 300 & p3=$!; extras+=("$p3")
printf '%s\n%s\n' "$p3" "$(inicio "$p3")" > "$PM_VERIFY_ROOT/velho/drive.pid"
"$SCRIPTS/cleanup.sh" velho >/dev/null 2>&1
vivo "$p3" && passou "unrelated process survives even with the right start time" || falhou "cleanup killed a process that is not this run's drive.sh"
bash -c 'sleep 300; :' innocent-task drive.sh velho >/dev/null 2>&1 & p4=$!; extras+=("$p4")
sleep 0.3
{ echo "$p4"; inicio "$p4"; ps -o args= -p "$p4"; echo "$AQUI/drive.sh"; } > "$PM_VERIFY_ROOT/velho/drive.pid"
"$SCRIPTS/cleanup.sh" velho >/dev/null 2>&1
vivo "$p4" && passou "a command that only mentions drive.sh and the run id is not the owner" || falhou "cleanup killed a command that merely mentions drive.sh"

mkdir -p "$PM_VERIFY_ROOT/usado/evidence"; echo FIRST_PROOF > "$PM_VERIFY_ROOT/usado/evidence/run.log"
"$SCRIPTS/drive.sh" usado --list >/dev/null 2>&1 && falhou "drive accepted a run id that already holds evidence" || passou "drive refuses a run id that already holds evidence"
grep -q FIRST_PROOF "$PM_VERIFY_ROOT/usado/evidence/run.log" && passou "earlier evidence intact after the refusal" || falhou "earlier evidence was overwritten"
mkdir -p "$PM_VERIFY_ROOT/elo/evidence"; echo KEEP > "$TMP/dono-de-fora"
ln -s "$TMP/dono-de-fora" "$PM_VERIFY_ROOT/elo/evidence/run.log"; ln -s "$TMP/dono-de-fora" "$PM_VERIFY_ROOT/elo/evidence/exit-code"
"$SCRIPTS/drive.sh" elo --list >/dev/null 2>&1 && falhou "drive accepted evidence files that are symlinks" || passou "drive refuses evidence files that are symlinks"
[ "$(cat "$TMP/dono-de-fora")" = KEEP ] && passou "file outside the root untouched" || falhou "drive wrote through a symlink to a file outside the root"
PM_STUB=rapido "$SCRIPTS/drive.sh" uma-vez --list >/dev/null 2>&1; rc1=$?
PM_STUB=rapido "$SCRIPTS/drive.sh" uma-vez --list >/dev/null 2>&1 && rc2=0 || rc2=$?
[ "$rc1" -eq 0 ] && [ "$rc2" -ne 0 ] && passou "a finished run id cannot be driven again" || falhou "second drive of the same run id was accepted (rc $rc1 then $rc2)"
grep -q 'hi' "$PM_VERIFY_ROOT/uma-vez/evidence/run.log" && [ "$(cat "$PM_VERIFY_ROOT/uma-vez/evidence/exit-code")" = 0 ] && passou "first run's log and exit code kept" || falhou "first run's evidence lost"

rm -f "$PM_STUB_MARCA"
"$SCRIPTS/drive.sh" preso --list >/dev/null 2>&1 & dono=$!; extras+=("$dono")
esperar '[ -f "$PM_STUB_MARCA" ] && [ "$(wc -l < "$PM_VERIFY_ROOT/preso/drive.pid" 2>/dev/null)" -ge 6 ]' || falhou "drive.sh did not start the stub"
filhos="$(pgrep -f "$TMP/bin/npx" | tr '\n' ' ')"
[ -n "$filhos" ] && passou "stub child is running ($filhos)" || falhou "no stub child to test with"
echo proof > "$PM_VERIFY_ROOT/preso/evidence/proof.txt"
saida="$("$SCRIPTS/cleanup.sh" preso 2>&1)"; rc=$?
sleep 0.3
case " $saida " in *" $dono "*) passou "cleanup recognises drive.sh as the owner and stops it (pid $dono listed)";; *) falhou "cleanup did not list drive.sh ($dono) among what it stopped: $saida";; esac
vivos=""; for p in $filhos "$dono"; do vivo "$p" && ! [ "$(ps -o stat= -p "$p" | cut -c1)" = Z ] && vivos="$vivos $p"; done
[ -z "$vivos" ] && [ "$rc" -eq 0 ] && passou "cleanup stops drive.sh and a child that ignores TERM" || falhou "still running after cleanup:$vivos (rc $rc)"
[ -f "$PM_VERIFY_ROOT/preso/evidence/proof.txt" ] && [ ! -e "$PM_VERIFY_ROOT/preso/tmp" ] && [ ! -e "$PM_VERIFY_ROOT/preso/drive.pid" ] && passou "scratch and record removed, evidence kept" || falhou "scratch/evidence state wrong after cleanup"
"$SCRIPTS/cleanup.sh" preso >/dev/null 2>&1 && [ -f "$PM_VERIFY_ROOT/preso/evidence/proof.txt" ] && passou "cleanup is re-runnable" || falhou "second cleanup failed or lost evidence"

rm -f "$PM_STUB_MARCA"
"$SCRIPTS/drive.sh" orfao --list >/dev/null 2>&1 & dono=$!; extras+=("$dono")
esperar '[ -f "$PM_STUB_MARCA" ] && [ "$(wc -l < "$PM_VERIFY_ROOT/orfao/drive.pid" 2>/dev/null)" -ge 6 ]' || falhou "drive.sh did not start the stub"
kill -9 "$dono"; wait "$dono" 2>/dev/null
filhos="$(pgrep -f "$TMP/bin/npx" | tr '\n' ' ')"
[ -n "$filhos" ] && passou "child outlived drive.sh ($filhos)" || falhou "no orphan to test with"
"$SCRIPTS/cleanup.sh" orfao >/dev/null 2>&1; rc=$?
sleep 0.3
vivos=""; for p in $filhos; do vivo "$p" && ! [ "$(ps -o stat= -p "$p" | cut -c1)" = Z ] && vivos="$vivos $p"; done
[ -z "$vivos" ] && [ "$rc" -eq 0 ] && passou "cleanup stops the orphaned child after drive.sh died" || falhou "orphan still running:$vivos (rc $rc)"
[ ! -e "$PM_VERIFY_ROOT/orfao/drive.pid" ] && passou "record removed once nothing is left" || falhou "drive.pid kept although everything stopped"

outro="$TMP/outro/.agents/skills/verify-perpetualminer/scripts"; outro_id=alheio
mkdir -p "$outro" "$TMP/outro/e2e" "$TMP/outro/scripts/prova"; cp "$AQUI"/lib.sh "$AQUI"/drive.sh "$AQUI"/cleanup.sh "$outro/"
cp "$(git -C "$AQUI" rev-parse --show-toplevel)/scripts/prova/carga.js" "$TMP/outro/scripts/prova/"
git -C "$TMP/outro" init -q
rm -f "$PM_STUB_MARCA"
"$outro/drive.sh" alheio --list >/dev/null 2>&1 & dono=$!; extras+=("$dono")
esperar '[ -f "$PM_STUB_MARCA" ] && [ "$(wc -l < "$PM_VERIFY_ROOT/alheio/drive.pid" 2>/dev/null)" -ge 6 ]' || falhou "the other checkout's drive.sh did not start the stub"
filhos="$(pgrep -f "$TMP/bin/npx" | tr '\n' ' ')"
"$SCRIPTS/cleanup.sh" alheio >/dev/null 2>&1 && falhou "cleanup accepted another checkout's run" || passou "cleanup refuses another checkout's run"
[ -n "$filhos" ] && vivo "$dono" && vivo "${filhos%% *}" && passou "another checkout's run survives this checkout's cleanup" || falhou "cleanup stopped another checkout's run"
saida="$("$outro/cleanup.sh" alheio 2>&1)"; sleep 0.3
case " $saida " in *" $dono "*) passou "the owning checkout's cleanup lists its drive.sh ($dono) as stopped";; *) falhou "the owning checkout's cleanup did not list its drive.sh: $saida";; esac
vivo "$dono" && ! [ "$(ps -o stat= -p "$dono" | cut -c1)" = Z ] && falhou "the owning checkout's cleanup did not stop its run" || passou "the owning checkout's cleanup stops it"

rm -f "$PM_STUB_MARCA"
PM_STUB=falha-com-filho "$SCRIPTS/drive.sh" vazou --list >/dev/null 2>&1; rc=$?
sleep 0.5
restantes="$(pgrep -f "$TMP/bin/npx" | tr '\n' ' ')"
[ "$rc" -eq 1 ] && [ "$(cat "$PM_VERIFY_ROOT/vazou/evidence/exit-code")" = 1 ] && passou "drive reports the failed job's exit code" || falhou "drive exit code after a failing job: $rc"
[ -z "$restantes" ] && passou "drive stopped the child the failed job left behind" || falhou "child of a failed job still running: $restantes"
[ ! -e "$PM_VERIFY_ROOT/vazou/drive.pid" ] && passou "record removed only after the group is empty" || falhou "drive.pid kept although the group is empty"
"$SCRIPTS/cleanup.sh" vazou >/dev/null 2>&1 && passou "cleanup after the failed run exits 0" || falhou "cleanup after the failed run failed"

rm -f "$PM_STUB_MARCA"
"$SCRIPTS/drive.sh" meio --list >/dev/null 2>&1 & dono=$!; extras+=("$dono")
esperar '[ -f "$PM_STUB_MARCA" ] && [ "$(wc -l < "$PM_VERIFY_ROOT/meio/drive.pid" 2>/dev/null)" -ge 6 ]' || falhou "drive.sh did not start the stub"
echo proof > "$PM_VERIFY_ROOT/meio/evidence/proof.txt"
"$SCRIPTS/cleanup.sh" meio >/dev/null 2>&1 & limpeza=$!
sleep 0.8; kill -9 "$limpeza" 2>/dev/null; wait "$limpeza" 2>/dev/null
filhos="$(pgrep -f "$TMP/bin/npx" | tr '\n' ' ')"
[ -n "$filhos" ] && [ -f "$PM_VERIFY_ROOT/meio/drive.pid" ] && passou "an interrupted cleanup leaves the record and the resistant child for the next run" || falhou "no interrupted state to test with (child '$filhos')"
"$SCRIPTS/cleanup.sh" meio >/dev/null 2>&1; rc=$?
sleep 0.3
[ "$rc" -eq 0 ] && [ -z "$(pgrep -f "$TMP/bin/npx" | tr '\n' ' ')" ] && passou "the repeated cleanup stops everything" || falhou "after the repeated cleanup: rc $rc, still running: $(pgrep -f "$TMP/bin/npx" | tr '\n' ' ')"
[ -f "$PM_VERIFY_ROOT/meio/evidence/proof.txt" ] && [ ! -e "$PM_VERIFY_ROOT/meio/drive.pid" ] && passou "evidence kept, record gone" || falhou "state wrong after the repeated cleanup"

repo="$TMP/mapa"; mkdir -p "$repo/.agents/skills/verify-perpetualminer/features"
(cd "$repo" && git init -q -b main && git config user.email t@t && git config user.name t && mkdir -p popup && echo a > popup/popup.js && echo a > popup/popup.css && echo a > README.md \
  && echo a > .agents/skills/verify-perpetualminer/features/x.md && git add -A && git commit -qm base)
mapa() { (cd "$repo" && git checkout -q main && git checkout -q -B pr main && "$@"); }
muda() { (cd "$repo" && for f in "$@"; do mkdir -p "$(dirname "$f")"; echo "$RANDOM" >> "$f"; done && git add -A && git commit -qm change); }
confere() { (cd "$repo" && PR_BODY="${PR_BODY:-}" "$AQUI/mapa-de-features.sh" main >/dev/null 2>&1); }
mapa true; muda popup/popup.js
confere && falhou "ratchet passed a popup/popup.js change with no features/ and no declaration" || passou "ratchet fails a surface change with no features/ and no declaration"
PR_BODY='Feature map unchanged: copy only.' confere && passou "ratchet accepts the declaration in the PR body" || falhou "ratchet ignored the declaration"
mapa true; muda popup/popup.js .agents/skills/verify-perpetualminer/features/x.md
confere && passou "ratchet accepts a change that updates features/" || falhou "ratchet failed although features/ was updated"
mapa true; muda popup/popup.css README.md
confere && passou "ratchet ignores files that are not surfaces (popup/popup.css, README.md)" || falhou "ratchet flagged a non-surface change"
mapa true; muda painel/painel-shell.js
confere && falhou "ratchet passed painel/painel-shell.js with nothing" || passou "ratchet fails a painel*.js change"
mapa true; muda complemento/servidor.py
confere && falhou "ratchet passed a complemento/servidor.py change with nothing" || passou "ratchet fails a complemento/servidor.py change"
mapa true; muda pagina-qualquer.html
confere && falhou "ratchet passed a root pagina-qualquer.html change with nothing" || passou "ratchet fails a root *.html change"
mapa true; muda lib/voz/catalogo.js
confere && falhou "ratchet passed a lib/voz/catalogo.js change with nothing" || passou "ratchet fails a Voice catalog change"
mapa true; muda bookreader/bookreader.js
confere && falhou "ratchet passed a bookreader/bookreader.js change with nothing" || passou "ratchet fails a bookreader/bookreader.js change"
mapa true; muda bookreader/bookreader.html
confere && falhou "ratchet passed a bookreader/bookreader.html change with nothing" || passou "ratchet fails a bookreader/bookreader.html change"
mapa true; muda overlay/overlay.js
confere && falhou "ratchet passed an overlay/overlay.js change with nothing" || passou "ratchet fails an overlay/overlay.js change"
mapa true; muda lib/voz/outro.js e2e/pages/player.html
confere && passou "ratchet ignores other lib/ files and html below the root" || falhou "ratchet flagged lib/voz/outro.js or e2e/pages/player.html"
(cd "$repo" && "$AQUI/mapa-de-features.sh" nao-existe >/dev/null 2>&1); [ $? -eq 2 ] && passou "ratchet refuses a base ref that does not exist" || falhou "ratchet accepted an unknown base ref"

mkdir -p "$TMP/carga"
cat > "$TMP/carga/node" <<STUB
#!/usr/bin/env bash
case "\$1" in */scripts/prova/carga.js) [ "\${2:-}" = workers ] && echo "\$PM_STUB_CARGA" || echo "carga de mentira"; exit 0;; esac
exec "$(command -v node)" "\$@"
STUB
chmod +x "$TMP/carga/node"
PATH="$TMP/carga:$PATH" PM_STUB_CARGA=1 PM_STUB=rapido PM_STUB_ARGS="$TMP/args-cheia" "$SCRIPTS/drive.sh" trabalhadores-1 --list >/dev/null 2>&1
PATH="$TMP/carga:$PATH" PM_STUB_CARGA=2 PM_STUB=rapido PM_STUB_ARGS="$TMP/args-folga" "$SCRIPTS/drive.sh" trabalhadores-3 --list >/dev/null 2>&1
PM_STUB=rapido PM_STUB_ARGS="$TMP/args-um" PM_WORKERS=1 "$SCRIPTS/drive.sh" trabalhadores-2 --list >/dev/null 2>&1
grep -q -- '--workers=1' "$TMP/args-cheia" 2>/dev/null && passou "drive passes the 1 worker scripts/prova/carga.js picks on a full host" || falhou "full host, not 1 worker: $(cat "$TMP/args-cheia" 2>/dev/null)"
grep -q -- '--workers=2' "$TMP/args-folga" 2>/dev/null && passou "drive passes the 2 workers scripts/prova/carga.js picks with room" || falhou "host with room, not 2 workers: $(cat "$TMP/args-folga" 2>/dev/null)"
grep -q 'workers: 1, carga de mentira; limiter: env' "$PM_VERIFY_ROOT/trabalhadores-1/evidence/run.log" 2>/dev/null && passou "run.log says the workers, the load and the limiter" || falhou "run.log lacks the workers line: $(sed -n 3p "$PM_VERIFY_ROOT/trabalhadores-1/evidence/run.log" 2>/dev/null)"
grep -q -- '--workers=1' "$TMP/args-um" 2>/dev/null && ! grep -q -- '--workers=2' "$TMP/args-um" && passou "PM_WORKERS=1 gives 1 worker" || falhou "PM_WORKERS ignored: $(cat "$TMP/args-um" 2>/dev/null)"
if [ -x /tmp/fm-heavy-run.sh ]; then
  passou "default limiter skipped: /tmp/fm-heavy-run.sh is this host's limiter"
else
  esperado=$(( $(nice) + 10 )); [ "$esperado" -gt 19 ] && esperado=19
  PM_HEAVY_RUN= PM_STUB=rapido PM_STUB_NICE="$TMP/nice-padrao" "$SCRIPTS/drive.sh" limitador-1 --list >/dev/null 2>&1
  [ "$(cat "$TMP/nice-padrao" 2>/dev/null)" = "$esperado" ] && passou "with no PM_HEAVY_RUN, drive runs Playwright under nice -n 10" || falhou "default niceness is not $esperado: $(cat "$TMP/nice-padrao" 2>/dev/null)"
fi

[ "$falhas" -eq 0 ] && echo "test_helpers: all passed" || echo "test_helpers: $falhas failed"
exit $([ "$falhas" -eq 0 ] && echo 0 || echo 1)
