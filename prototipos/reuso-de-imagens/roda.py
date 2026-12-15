import subprocess, json, hashlib, concurrent.futures as cf, shlex, sys
jobs = []
for lin in subprocess.run(['./src/fila.sh'], capture_output=True, text=True).stdout.splitlines():
    l, N, M, s, j = lin.split(' ', 4); jobs.append((l, N, M, s, j))
def roda(job):
    l, N, M, s, j = job
    tag = json.loads(j)['tag']
    with open(f'./res/log-{l}-N{N}-M{M}-s{s}-{tag}.txt', 'w') as f:
        subprocess.run(['./venv/bin/python', './src/sim.py', l, N, M, s, j], stdout=f, stderr=subprocess.STDOUT)
    return job
with cf.ThreadPoolExecutor(3) as ex:
    for j in ex.map(roda, jobs): print('ok', j, flush=True)
open('./res/FIM', 'w').write('fim')
