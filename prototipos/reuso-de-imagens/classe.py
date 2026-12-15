# Classe do Termo (concreto ou abstrato) pelo WordNet: o campo semântico do primeiro sentido.
# Inglês: direto pelo lema. Russo: pela glosa em inglês do primeiro sentido no Wiktionary.
import re, os
os.environ['NLTK_DATA'] = './dados/nltk'
from nltk.corpus import wordnet as wn
CONC = {'noun.animal','noun.artifact','noun.body','noun.food','noun.object','noun.plant','noun.substance','noun.person','noun.location','noun.shape',
        'verb.motion','verb.contact','verb.body','verb.consumption','verb.creation','verb.weather'}
POSMAP = {'noun': 'n', 'verb': 'v', 'adj': 'a', 'adv': 'r'}
def lexname_de(termo, pos):
    p = POSMAP.get(pos)
    if p is None: return None
    for cand in (termo.replace(' ', '_'), termo.split(' ')[-1]):
        ss = wn.synsets(cand, pos=p)
        if ss: return ss[0].lexname()
    return None
def classe_en(lema, pos):
    ln = lexname_de(lema, pos)
    return 'concreto' if ln in CONC else 'abstrato'
def cabeca_da_glosa(g):
    g = re.sub(r'\([^)]*\)', ' ', g)
    g = re.split(r'[,;:]', g)[0].strip().lower()
    g = re.sub(r'^(to|a|an|the)\s+', '', g)
    return g.strip()
def classe_ru(pos, glosa):
    return classe_en(cabeca_da_glosa(glosa), pos)
