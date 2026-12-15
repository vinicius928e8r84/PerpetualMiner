# Conta, no SemCor (texto em inglês com sentido marcado à mão), quantas vezes cada sentido (synset) de cada lema aparece.
import json, collections
from nltk.corpus import semcor
from nltk.tree import Tree
c = collections.defaultdict(collections.Counter)
n = 0
for ch in semcor.tagged_chunks(tag='sem'):
    if isinstance(ch, Tree):
        lab = ch.label()
        try:
            ss = lab.synset().name(); lem = lab.name().lower()
        except Exception:
            continue
        c[lem][ss] += 1; n += 1
json.dump(c, open('./dados/semcor_contagem.json','w'))
print(n, len(c))
