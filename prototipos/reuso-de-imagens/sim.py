# Simula, em ordem de tempo, um banco compartilhado de imagens por Idioma + Termo + sentido.
# Uso: sim.py <idioma> <n_usuarios> <eventos_por_usuario> <semente> [opcoes json]
import sys, json, pickle, random, bisect, collections, math, os, time
import numpy as np
sys.path.insert(0, './src')
D = './dados/'
lang = sys.argv[1]; N = int(sys.argv[2]); M = int(sys.argv[3]); semente = int(sys.argv[4])
opt = json.loads(sys.argv[5]) if len(sys.argv) > 5 else {}
P_EXPR = opt.get('p_expr', 0.10)          # chance de a pessoa minerar uma expressão quando a frase tem uma (Intermediário e Avançado)
MIX = opt.get('mix', [0.4, 0.4, 0.2])      # Iniciante, Intermediário, Avançado
ZIPF = opt.get('zipf', 0.8)                # popularidade dos episódios (0 = todos iguais)
N_EPS_USUARIO = opt.get('eps_usuario', 5)
TAXA = opt.get('taxa', 2.0)                # Cartões por dia
DIAS_ENTRADA = opt.get('dias_entrada', 60) # as pessoas começam espalhadas nestes dias
SENTIDOS = opt.get('sentidos', 'semcor')   # semcor | uniforme | concentrado
COBERTURA_AQUECIDO = opt.get('cobertura', 0.90)
MAX_SENT_AQUECIDO = opt.get('max_sent', 5)
rnd = random.Random(semente)
lex = json.load(open(D + f'lexico-{lang}.json'))['palavras']
cp = pickle.load(open(D + f'corpus-{lang}.pkl', 'rb'))
episodios, nomes, enomes = cp['episodios'], cp['lemas'], cp['exprs']
semforma = json.load(open(D + 'semcor_forma.json'))['p']
cls = json.load(open(D + f'classes-{lang}.json'))   # lema/expressão -> classe
NW = len(nomes); OFF = 1_000_000; TC = 3_000_000
CAUDA = opt.get('cauda', False)   # inclui palavras fora das 50 mil e do dicionário (sentido único, classe 'cauda')

def termo_de(i): return nomes[i] if i < OFF else enomes[i - OFF] if i < TC else cp['cauda'][i - TC]
sent_cache = {}
def sentidos(i):
    """lista de (pos) por sentido e vetor cumulativo de probabilidade"""
    r = sent_cache.get(i)
    if r is None:
        ss = lex[termo_de(i)][:30] if i < TC else [['noun', '']]
        k = len(ss)
        if SENTIDOS == 'uniforme': p = [1.0 / k] * k
        elif SENTIDOS == 'concentrado': p = [0.9] + [0.1 / (k - 1)] * (k - 1) if k > 1 else [1.0]
        else:
            p = list(semforma.get(str(k), [1.0 / k] * k))
            if len(p) < k: p += [min(p) * 0.5] * (k - len(p))
        s = sum(p); p = [x / s for x in p]
        cum = []; a = 0.0
        for x in p: a += x; cum.append(a)
        r = sent_cache[i] = ([s_[0] for s_ in ss], p, cum)
    return r

# ---------- 1. as pessoas e os Cartões que cada uma minera (o que o motor chama de Termo) ----------
t0 = time.time()
NE = len(episodios)
# embaralha para que a popularidade não siga a ordem do arquivo
ordem = list(range(NE)); random.Random(12345).shuffle(ordem)
NE = min(opt.get('pool', NE), NE); ordem = ordem[:NE]      # quantos episódios (títulos) a população assiste
pesos = [1.0 / ((e + 1) ** ZIPF) for e in range(NE)]
cumeps = []; a = 0.0
for w in pesos: a += w; cumeps.append(a)
tot_eps = a
tempos = []; codigos = []
for u in range(N):
    nivel = rnd.choices([0, 1, 2], MIX)[0]
    K = rnd.randint(100, 500) if nivel == 0 else rnd.randint(1000, 3000) if nivel == 1 else rnd.randint(3000, 8000)
    eps = {ordem[min(bisect.bisect_left(cumeps, rnd.random() * tot_eps), NE - 1)] for _ in range(N_EPS_USUARIO)}
    frases = [f for e in eps for f in episodios[e]]
    rnd.shuffle(frases)
    conhecidos = set(); inicio = rnd.uniform(0, DIAS_ENTRADA); n = 0
    for pal, ex in frases:
        i = None
        if nivel > 0 and ex and rnd.random() < P_EXPR:
            c = [x for x in ex if (OFF + x) not in conhecidos]
            if c: i = OFF + rnd.choice(c)
        if i is None:
            if nivel == 0: c = [l for r, l, ini in pal if ini and r > K and l not in conhecidos]
            elif CAUDA: c = [l for r, l, ini in pal if r > K and l not in conhecidos]
            else: c = [l for r, l, ini in pal if r > K and l < TC and l not in conhecidos]
            if not c: continue
            i = rnd.choice(c)
        conhecidos.add(i)
        _, _, cum = sentidos(i)
        j = min(bisect.bisect_left(cum, rnd.random()), len(cum) - 1)
        tempos.append(inicio + n / TAXA + rnd.random() * 0.4)
        codigos.append(((i * 32 + j) << 2) | nivel)
        n += 1
        if n >= M: break
tempos = np.array(tempos); codigos = np.array(codigos, dtype=np.int64)
o = np.argsort(tempos, kind='stable'); codigos = codigos[o]
E = len(codigos)
print(f'{lang} N={N} M={M} semente={semente}: {E} Cartões gerados em {time.time()-t0:.0f}s', flush=True)

# ---------- 2. o banco ----------
def classe_de(i): return 'cauda' if i >= TC else 'expressao' if i >= OFF else cls.get(nomes[i], 'abstrato')
POL = ['termo', 'pos', 'sentido']
def chave(pol, i, j, poss):
    if pol == 'termo': return i
    if pol == 'pos': return (i, poss[j])
    return (i, j)
def aquecer():
    """preenche o banco com os Termos do Iniciante: cada sentido até cobrir COBERTURA_AQUECIDO do uso do Termo (no máximo MAX_SENT_AQUECIDO)"""
    ini = cp['inic']
    # lemas das formas do Iniciante: os que aparecem no corpus com forma nesta lista
    lem = set()
    for ep in episodios:
        for pal, ex in ep:
            for r, l, in_ini in pal:
                if in_ini: lem.add(l)
    ent = {p: dict() for p in POL}; n_ent = 0
    for l in lem:
        poss, p, cum = sentidos(l)
        ordenados = sorted(range(len(p)), key=lambda j: -p[j])
        acc = 0.0; escolhidos = []
        for j in ordenados:
            escolhidos.append(j); acc += p[j]
            if acc >= COBERTURA_AQUECIDO or len(escolhidos) >= MAX_SENT_AQUECIDO: break
        n_ent += len(escolhidos)
        ent['termo'][l] = escolhidos[0]
        ent['sentido'].update({(l, j): j for j in escolhidos})
        for j in escolhidos:
            ent['pos'].setdefault((l, poss[j]), j)
    return ent, n_ent, len(lem)

def simular(aquecido):
    banco = {p: {} for p in POL}; n_ent = 0; n_lemas = 0
    if aquecido:
        banco, n_ent, n_lemas = aquecer()
    # contadores por (classe, nivel, janela) -> [eventos, acertos_termo, certos_termo, acertos_pos, certos_pos, acertos_sentido]
    blocos = 10
    cont = collections.defaultdict(lambda: np.zeros(6, dtype=np.int64))
    curva = np.zeros((blocos, 2), dtype=np.int64)  # acerto por décimo do tempo (política sentido)
    ck = collections.Counter()
    for idx in range(E):
        c = int(codigos[idx]); nivel = c & 3; ij = c >> 2; i = ij >> 5; j = ij & 31
        poss = sentidos(i)[0]
        cl = classe_de(i)
        b = idx * blocos // E
        r = np.zeros(6, dtype=np.int64); r[0] = 1
        # política Termo
        s = banco['termo'].get(i)
        if s is not None:
            r[1] = 1; r[2] = int(s == j)
        else: banco['termo'][i] = j
        # política Termo + classe gramatical
        k = (i, poss[j]); s = banco['pos'].get(k)
        if s is not None:
            r[3] = 1; r[4] = int(s == j)
        else: banco['pos'][k] = j
        # política Termo + sentido
        k = (i, j)
        ck[k] += 1
        if k in banco['sentido']:
            r[5] = 1
        else:
            banco['sentido'][k] = j
        cont[(cl, nivel, b)] += r
        curva[b, 0] += 1; curva[b, 1] += r[5]
    entradas_fim = {p: len(banco[p]) for p in POL}
    gt = collections.defaultdict(lambda: [0, 0])      # Good-Turing: por classe, [chaves vistas uma vez, eventos]
    for (i, j), n in ck.items():
        g = gt[classe_de(i)]; g[0] += int(n == 1); g[1] += n
    entradas_fim['gt'] = dict(gt)
    return cont, curva, entradas_fim, n_ent, n_lemas

res = {'lang': lang, 'N': N, 'M': M, 'semente': semente, 'opt': opt, 'eventos': E}
for aq in (False, True):
    t0 = time.time()
    cont, curva, ent, n_ent, n_lemas = simular(aq)
    # empacota
    out = {f'{c}|{n}|{b}': v.tolist() for (c, n, b), v in cont.items()}
    res['aquecido' if aq else 'frio'] = {'cont': out, 'curva': curva.tolist(), 'entradas_fim': ent, 'entradas_pre': n_ent, 'lemas_pre': n_lemas}
    print(f'  {"aquecido" if aq else "frio"} em {time.time()-t0:.0f}s', flush=True)
# os Termos do conjunto de teste da #1036: quantas vezes aparecem entre as pessoas simuladas, quantos sentidos têm
ids = (codigos >> 2) >> 5
cnt = collections.Counter(ids.tolist())
ind = {n: i for i, n in enumerate(nomes)}; inde = {n: OFF + i for i, n in enumerate(enomes)}
iniset = set(cp['inic'])
tl = []
for t in json.load(open(D + 'teste-lemas.json')):
    if t['idioma'] != lang: continue
    if len(t['lemas']) == 1: i = ind.get(t['lemas'][0])
    else: i = inde.get(t['expr_pronta'])
    row = {'id': t['id'], 'classe': t['classe'], 'termo': t['termo'], 'no_dicionario': (t['lemas'][0] in lex) if len(t['lemas']) == 1 else (t['expr_pronta'] in lex), 'no_corpus': i is not None, 'eventos': cnt.get(i, 0) if i is not None else 0}
    if row['no_dicionario']:
        key = t['lemas'][0] if len(t['lemas']) == 1 else t['expr_pronta']
        ss = lex[key]; k = min(len(ss), 30)
        p = semforma.get(str(k), [1.0 / k] * k) if SENTIDOS == 'semcor' else None
        row['sentidos'] = len(ss); row['p_sentido_principal'] = round(p[0] / sum(p), 3) if p else None
        row['no_iniciante'] = t['lemas'][0] in iniset if len(t['lemas']) == 1 else False
    tl.append(row)
res['teste1036'] = tl
os.makedirs('./res', exist_ok=True)
tag = opt.get('tag', 'base')
json.dump(res, open(f'./res/{lang}-N{N}-M{M}-s{semente}-{tag}.json', 'w'))
