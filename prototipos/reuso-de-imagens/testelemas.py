# Os Termos do conjunto de teste da #1036 como lemas (e expressões) no mesmo formato da simulação.
import json, sys, re, os
os.environ['NLTK_DATA']='./dados/nltk'
D='./dados/'
d=json.load(open('./dados/frases1036.json'))['frases']
from nltk.corpus import wordnet as wn
import pymorphy3
morph=pymorphy3.MorphAnalyzer()
def lema_en(w):
    for p in ('v','n','a','r'):
        m=wn.morphy(w,p)
        if m: return m
    return w
out=[]
for f in d:
    t=f['termo'].lower().replace('’',"'")
    toks=re.findall(r"[a-z]+(?:'[a-z]+)?" if f['idioma']=='en' else r"[а-яё]+(?:-[а-яё]+)?", t)
    if f['idioma']=='en':
        toks=[x for x in toks]; 
        if toks and toks[0]=='to' and len(toks)>1: toks=toks[1:]
        ls=[lema_en(x) for x in toks]
    else:
        ls=[morph.parse(x)[0].normal_form for x in toks]
    out.append({'id':f['id'],'idioma':f['idioma'],'classe':f['classe'],'termo':f['termo'],'lemas':ls,'expr_pronta':' '.join(toks)})
json.dump(out,open(D+'teste-lemas.json','w'),ensure_ascii=False,indent=0)
print(len(out))
