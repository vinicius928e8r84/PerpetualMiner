# De cada lema do SemCor com k sentidos no WordNet, qual parte do uso cai no sentido de ordem j (a ordem do WordNet, por frequência).
import json, collections, os
os.environ['NLTK_DATA']='./dados/nltk'
from nltk.corpus import wordnet as wn
c = json.load(open('./dados/semcor_contagem.json'))
# por k (número de sentidos do lema, limitado a 30): soma de usos do sentido j, só de lemas com >= 4 usos
soma = collections.defaultdict(lambda: collections.Counter()); lemas = collections.Counter()
for lem, cs in c.items():
    tot = sum(cs.values())
    if tot < 4: continue
    ss = wn.synsets(lem)
    k = len(ss)
    if k < 1: continue
    nomes = [s.name() for s in ss]
    kk = min(k, 30)
    for nome, n in cs.items():
        if nome in nomes:
            j = min(nomes.index(nome), kk - 1)
            soma[kk][j] += n / tot
    lemas[kk] += 1
out = {str(k): [soma[k][j] / lemas[k] for j in range(k)] for k in sorted(lemas)}
json.dump({'p': out, 'lemas': dict(lemas)}, open('./dados/semcor_forma.json', 'w'))
for k in (1,2,3,5,8,12,20,30):
    if str(k) in out: print(k, lemas[k], [round(x,3) for x in out[str(k)][:6]])
