# Do texto público de legendas (OpenSubtitles 2018, via OPUS) tira, por frase, os Termos que uma pessoa poderia minerar:
# palavras (forma, lema) e expressões do Wiktionary que aparecem na frase. Guarda em pickle para a simulação.
import sys, re, json, pickle, unicodedata, collections
lang = sys.argv[1]
LINHAS_POR_EPISODIO = 600
N_EPISODIOS = int(sys.argv[2]) if len(sys.argv) > 2 else 2000
D = './dados/'
lex = json.load(open(D + f'lexico-{lang}.json'))
palavras, expr = lex['palavras'], lex['expr']
lista = [l.split()[0] for l in open(D + f'{lang}_50k.txt', encoding='utf-8')]
rank_forma = {}
for i, w in enumerate(lista):
    rank_forma.setdefault(w, i + 1)
# o Iniciante: as 1500 primeiras formas que o repositório aceita (mesma regra de docs/palavras-frequentes.md)
def passa(w):
    return bool(re.fullmatch(r'[a-z]{3,}', w)) if lang == 'en' else bool(re.fullmatch(r'[а-яё]{2,}', w))
iniciante = []
for w in lista:
    if passa(w):
        iniciante.append(w)
    if len(iniciante) == 1500: break
iniciante_set = set(iniciante)
json.dump(iniciante, open(D + f'iniciante-{lang}.json', 'w'), ensure_ascii=False)

if lang == 'en':
    from nltk.corpus import wordnet as wn
    def lema_de(w):
        for p in ('v', 'n', 'a', 'r'):
            m = wn.morphy(w, p)
            if m: return m
        return w
else:
    import pymorphy3
    morph = pymorphy3.MorphAnalyzer()
    def lema_de(w):
        return morph.parse(w)[0].normal_form
cache = {}
def lema(w):
    r = cache.get(w)
    if r is None:
        r = cache[w] = lema_de(w)
    return r
TOK = re.compile(r"[a-z]+(?:'[a-z]+)?" if lang == 'en' else r"[а-яё]+(?:-[а-яё]+)?")
# expressões do Wiktionary: chave = sequência de lemas
expr_chave = {}
EXPR_POS = {'verb','phrase','prep_phrase','adv','intj','proverb','adj','idiom','phrasal verb'}   # sem substantivo composto (ice cream)
for e in expr:
    if expr[e] not in EXPR_POS: continue
    ts = TOK.findall(e.replace('’', "'"))
    if 2 <= len(ts) <= 4 and ' '.join(ts) == e:
        expr_chave[tuple(lema(t) for t in ts)] = e
tamanhos = sorted({len(k) for k in expr_chave})
print('expressões', len(expr_chave), tamanhos, flush=True)

linhas = open(D + f'opus-{lang}.txt', encoding='utf-8', errors='ignore').read().split('\n')
total = len(linhas)
passo = (total - LINHAS_POR_EPISODIO) // N_EPISODIOS
episodios = []
lemas = {}      # lema -> id
nomes = []
def id_do(l):
    i = lemas.get(l)
    if i is None:
        i = lemas[l] = len(nomes); nomes.append(l)
    return i
exprs = {}
enomes = []
def id_expr(e):
    i = exprs.get(e)
    if i is None:
        i = exprs[e] = len(enomes); enomes.append(e)
    return i
contagem_lema = collections.Counter()
cont_cauda = collections.Counter()
for ep in range(N_EPISODIOS):
    ini = ep * passo
    frases = []
    for ln in linhas[ini:ini + LINHAS_POR_EPISODIO]:
        t = TOK.findall(ln.lower().replace('’', "'"))
        if not (3 <= len(t) <= 25): continue
        ls = [lema(x) for x in t]
        pal = []
        for x, l in zip(t, ls):
            r = rank_forma.get(x)
            if r is None or l not in palavras: continue
            pal.append((r, id_do(l), x in iniciante_set))
            contagem_lema[l] += 1
        cau = tuple(x for x, l in zip(t, ls) if not (rank_forma.get(x) is not None and l in palavras) and len(x) >= (4 if lang == 'en' else 3))
        for x in cau: cont_cauda[x] += 1
        ex = []
        for n in tamanhos:
            for i in range(len(ls) - n + 1):
                e = expr_chave.get(tuple(ls[i:i + n]))
                if e: ex.append(id_expr(e))
        if pal or ex or cau:
            frases.append((tuple(pal), tuple(ex), cau))
    episodios.append(frases)
# cauda: formas que não estão nas 50 mil nem no dicionário, vistas pelo menos 3 vezes (descarta erro de digitação)
cauda_ids = {}
TC = 3_000_000
for ep in range(len(episodios)):
    novas = []
    for pal, ex, cau in episodios[ep]:
        extra = []
        for x in cau:
            if cont_cauda[x] >= 3:
                i = cauda_ids.setdefault(x, TC + len(cauda_ids)); extra.append((99999, i, False))
        novas.append((pal + tuple(extra), ex))
    episodios[ep] = novas
print('cauda', len(cauda_ids), 'tokens da cauda', sum(v for k, v in cont_cauda.items() if v >= 3), 'tokens do dicionário', sum(contagem_lema.values()))
print('episódios', len(episodios), 'frases', sum(map(len, episodios)), 'lemas', len(nomes), 'expressões vistas', len({e for ep in episodios for f in ep for e in f[1]}), flush=True)
pickle.dump({'episodios': episodios, 'lemas': nomes, 'exprs': enomes, 'inic': iniciante, 'rank_forma': rank_forma, 'cauda': list(cauda_ids)}, open(D + f'corpus-{lang}.pkl', 'wb'))
