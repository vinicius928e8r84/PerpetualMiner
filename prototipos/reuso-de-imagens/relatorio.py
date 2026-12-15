import json, glob, sys, collections, statistics
sys.path.insert(0, './src')
import custo as C
R = './res/'
def carrega(l, N, tag, s=1, M=120):
    try: return json.load(open(f'{R}{l}-N{N}-M{M}-s{s}-{tag}.json'))
    except FileNotFoundError: return None
def soma(r, modo, f):
    t = [0] * 6
    for k, v in r[modo]['cont'].items():
        c, n, b = k.split('|')
        if f(c, int(n), int(b)):
            for i in range(6): t[i] += v[i]
    return t
def pct(x): return f'{100*x:.1f}%'
TODOS = lambda c, n, b: True
TARDE = lambda c, n, b: b >= 7
def taxa(t, i): return t[i] / t[0] if t[0] else float('nan')
def hit(r, modo, f, pol=5): return taxa(soma(r, modo, f), pol)
CLASSES = ['concreto', 'abstrato', 'expressao']
def tabela_principal(tag, Ns, titulo):
    print(f'\n### {titulo}\n')
    print('| Idioma | Classe | Pessoas | Cartões | Frio (média) | Frio (últimos 30%) | Aquecido (média) | Aquecido (últimos 30%) |')
    print('|---|---|---:|---:|---:|---:|---:|---:|')
    for l in ('en', 'ru'):
        for N in Ns:
            r = carrega(l, N, tag)
            if not r: continue
            cls = CLASSES + (['cauda'] if tag == 'cauda' else [])
            for nome, f in [('todas', TODOS)] + [(c, (lambda cc: lambda c, n, b: c == cc)(c)) for c in cls]:
                t = soma(r, 'frio', f)
                if t[0] == 0: continue
                print(f'| {l} | {nome} | {N:,} | {t[0]:,} | {pct(hit(r,"frio",f))} | {pct(hit(r,"frio",lambda c,n,b,f=f: f(c,n,b) and b>=7))} | {pct(hit(r,"aquecido",f))} | {pct(hit(r,"aquecido",lambda c,n,b,f=f: f(c,n,b) and b>=7))} |')
if __name__ == '__main__':
    tabela_principal('base', [100, 1000, 10000, 100000], 'Só palavras do dicionário')
    tabela_principal('cauda', [100, 1000, 10000, 100000], 'Com a cauda')

# ---------------------------------------------------------------- tabelas do documento
def linhas_colisao(tag, N):
    print(f'\n### Colisão de sentido ({tag}, {N:,} pessoas, banco começando vazio, média do período)\n')
    print('| Idioma | Classe | Chave só o Termo: acerta | …e é o sentido certo | Colisão (acertos com sentido errado) | Chave Termo + classe gramatical: colisão | Chave Termo + sentido: acerta | Reuso que some ao separar por sentido |')
    print('|---|---|---:|---:|---:|---:|---:|---:|')
    for l in ('en', 'ru'):
        r = carrega(l, N, tag)
        if not r: continue
        cls = CLASSES
        for nome, f in [('todas (menos a cauda)', lambda c, n, b: c != 'cauda')] + [(c, (lambda cc: lambda c, n, b: c == cc)(c)) for c in cls]:
            t = soma(r, 'frio', f)
            if not t[0]: continue
            print(f'| {l} | {nome} | {pct(taxa(t,1))} | {pct(taxa(t,2))} | {pct(1-t[2]/t[1])} | {pct(1-t[4]/t[3])} | {pct(taxa(t,5))} | {pct(1-t[5]/t[1])} |')
def lista_seeds(tag, N, ls=(1, 2, 3)):
    out = {}
    for l in ('en', 'ru'):
        v = []
        for s in ls:
            r = carrega(l, N, tag, s)
            if r: v.append((hit(r, 'frio', TODOS), hit(r, 'frio', TARDE), hit(r, 'aquecido', TODOS), hit(r, 'aquecido', TARDE)))
        out[l] = v
    return out
def tabela_sementes():
    print('\n### Três sementes (10.000 pessoas): quanto o acaso mexe\n')
    print('| Variante | Idioma | Frio, média | Frio, últimos 30% | Aquecido, média | Aquecido, últimos 30% |')
    print('|---|---|---|---|---|---|')
    for tag in ('base', 'cauda'):
        for l, v in lista_seeds(tag, 10000).items():
            if not v: continue
            cols = []
            for i in range(4):
                xs = [x[i] for x in v]
                cols.append(f'{pct(statistics.mean(xs))} ({pct(min(xs))} a {pct(max(xs))})')
            print(f'| {tag} | {l} | ' + ' | '.join(cols) + ' |')
SENS = [('base', 'cauda (referência)'), ('sens-M30', '30 Cartões por pessoa'), ('sens-M500', '500 Cartões por pessoa'), ('sens-zipf0', 'todos os títulos igualmente vistos'), ('sens-zipf1.2', 'poucos títulos dominam (zipf 1,2)'),
        ('sens-pool500', 'só 500 títulos'), ('sens-pool2000', 'só 2.000 títulos'), ('sens-expr30', '30% de expressões quando a frase tem uma'), ('sens-sent-uniforme', 'sentidos igualmente prováveis'),
        ('sens-sent-concentrado', 'um sentido domina (90%)'), ('sens-mix-avancado', '20% Iniciante, 40% Intermediário, 40% Avançado'), ('sens-so-iniciante', 'só Iniciantes')]
def tabela_sens():
    print('\n### Sensibilidade (10.000 pessoas, com a cauda, semente 1)\n')
    print('| O que mudou | Idioma | Cartões | Frio, média | Frio, últimos 30% | Aquecido, média | Colisão com chave só no Termo | Reuso que some ao separar por sentido |')
    print('|---|---|---:|---:|---:|---:|---:|---:|')
    for tag, nome in SENS:
        for l in ('en', 'ru'):
            if tag == 'base': r = carrega(l, 10000, 'cauda')
            else:
                M = 30 if tag == 'sens-M30' else 500 if tag == 'sens-M500' else 120
                r = carrega(l, 10000, tag, 1, M)
            if not r: continue
            t = soma(r, 'frio', TODOS)
            print(f'| {nome} | {l} | {t[0]:,} | {pct(taxa(t,5))} | {pct(hit(r,"frio",TARDE))} | {pct(hit(r,"aquecido",TODOS))} | {pct(1-t[2]/t[1])} | {pct(1-t[5]/t[1])} |')
if __name__ == '__main__' and len(sys.argv) > 1:
    for N in (1000, 10000, 100000):
        linhas_colisao('base', N)
    tabela_sementes(); tabela_sens()

def tabela_escala():
    print('\n### Reuso conforme o tamanho (chave Termo + sentido)\n')
    print('| Idioma | Pessoas | Cartões | Só dicionário: frio, média | Só dicionário: frio, últimos 30% | Com a cauda: frio, média | Com a cauda: frio, últimos 30% | Com a cauda: aquecido, média | Entradas no banco ao fim (com a cauda) |')
    print('|---|---:|---:|---:|---:|---:|---:|---:|---:|')
    for l in ('en', 'ru'):
        for N in (100, 1000, 10000, 100000):
            b, c = carrega(l, N, 'base'), carrega(l, N, 'cauda')
            if not (b and c): continue
            tb, tc = soma(b, 'frio', TODOS), soma(c, 'frio', TODOS)
            print(f'| {l} | {N:,} | {tb[0]:,} | {pct(taxa(tb,5))} | {pct(hit(b,"frio",TARDE))} | {pct(taxa(tc,5))} | {pct(hit(c,"frio",TARDE))} | {pct(hit(c,"aquecido",TODOS))} | {c["frio"]["entradas_fim"]["sentido"]:,} |')
if __name__ == '__main__' and len(sys.argv) > 2:
    tabela_escala()
