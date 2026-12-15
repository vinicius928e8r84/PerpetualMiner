import sys, json, pickle
sys.path.insert(0, './src')
from classe import *
lang = sys.argv[1]; D = './dados/'
lex = json.load(open(D + f'lexico-{lang}.json'))['palavras']
cp = pickle.load(open(D + f'corpus-{lang}.pkl', 'rb'))
out = {}
for l in cp['lemas']:
    s = lex[l][0]
    out[l] = classe_en(l, s[0]) if lang == 'en' else classe_ru(s[0], s[1])
json.dump(out, open(D + f'classes-{lang}.json', 'w'), ensure_ascii=False)
import collections
print(lang, collections.Counter(out.values()))
