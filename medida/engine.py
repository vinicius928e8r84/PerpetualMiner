import json
import subprocess
import sys
import time
from pathlib import Path

TESTES = {
    "cost_tracker": ["test_cost_tracker.py", "test_cost_tracker_periodo.py"],
    "nota_do_cartao": ["test_nota_do_cartao.py", "test_nota_do_cartao_russo.py", "test_nota_do_cartao_tabela.py"],
    "image_queries": ["test_image_queries_tabela.py"],
}


def main(nome, saida):
    Path("engine/pyproject.toml").write_text(
        f'[tool.mutmut]\nsource_paths = ["."]\nonly_mutate = ["{nome}.py"]\n'
        f"pytest_add_cli_args_test_selection = {json.dumps(TESTES[nome])}\n", encoding="utf-8")
    inicio = time.time()
    feito = subprocess.run(["mutmut", "run", *sys.argv[3:]], cwd="engine", capture_output=True, text=True, errors="replace", check=False)
    gasto = time.time() - inicio
    print("\n".join((feito.stdout + feito.stderr).replace("\r", "\n").splitlines()[-40:]))
    subprocess.run(["mutmut", "export-cicd-stats"], cwd="engine", check=False)
    conta = json.loads(Path("engine/mutants/mutmut-cicd-stats.json").read_text(encoding="utf-8"))
    vivos = subprocess.run(["mutmut", "results"], cwd="engine", capture_output=True, text=True, check=False).stdout
    Path(saida).write_text(json.dumps(dict(segundos=round(gasto, 1), conta=conta, vivos=vivos.splitlines()), indent=1), encoding="utf-8")
    print("RESULTADO", nome, round(gasto), "s", conta)
    if not conta["killed"] + conta["survived"]:
        print("REPROVADO: nenhum mutante testado")
        return 1
    return feito.returncode


sys.exit(main(*sys.argv[1:3]))
