import json, statistics, sys
sys.path.insert(0,'./src')
semforma = json.load(open('./dados/semcor_forma.json'))['p']
def reuso(e, k):
    """reuso esperado (1 - sentidos distintos vistos / e) com e Cartões e k sentidos de probabilidade SemCor"""
    if e == 0: return 0.0
    p = semforma.get(str(k), [1.0/k]*k)
    s = sum(p); p = [x/s for x in p]
    dist = sum(1 - (1 - x) ** e for x in p)
    return 1 - dist / e
for N in (10000, 100000):
  for tag in ('base',):
    for l in ('en','ru'):
        try: r = json.load(open(f'./res/{l}-N{N}-M120-s1-{tag}.json'))
        except FileNotFoundError: continue
        rows = r['teste1036']
        print(f'\n{l} N={N}')
        for cl in ('concreto','abstrato','expressao'):
            rs = [t for t in rows if t['classe']==cl]
            ev = [t.get('eventos',0) for t in rs]
            re = [reuso(t.get('eventos',0), t.get('sentidos',1)) if t['no_dicionario'] else 0 for t in rs]
            sem = [t for t in rs if not t['no_dicionario']]
            # fração dos Cartões esperados dos termos de teste que o banco serve (ponderando pelos eventos)
            tot = sum(ev); serv = sum(e*x for e,x in zip(ev,re))
            print(f'  {cl:10s} termos {len(rs):2d} | fora do dicionário {len(sem)} | sem nenhum Cartão no corpus {sum(1 for e in ev if e==0)} | eventos mediana {statistics.median(ev):.0f} | ≥20 eventos {sum(1 for e in ev if e>=20)} | reuso ponderado {100*serv/tot if tot else 0:.1f}% | reuso médio por termo {100*statistics.mean(re):.1f}%')
