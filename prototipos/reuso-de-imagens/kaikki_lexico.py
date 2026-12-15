# Lê o dicionário do Wiktionary (kaikki.org, CC BY-SA) de um Idioma e guarda, por palavra,
# os sentidos que contam (sem forma flexionada, sem sentido morto ou regional) e as expressões.
import json, sys, unicodedata, collections
lang, entrada, saida = sys.argv[1], sys.argv[2], sys.argv[3]
FORA_TAG = {'obsolete','archaic','historical','dialectal','misspelling','nonstandard','alt-of','form-of','dated','rare','error-lemma','abbreviation','initialism','acronym','alternative','obsolete spelling'}
def limpa(w):
    w = unicodedata.normalize('NFD', w); w = ''.join(c for c in w if c != '́')
    return unicodedata.normalize('NFC', w).lower().strip()
palavras = collections.defaultdict(list)   # palavra -> [ [pos, gloss, [cats], [topics]] ]
expr = {}                                   # expressão (minúscula) -> pos
POS_OK = {'noun','verb','adj','adv','phrase','prep_phrase','idiom','proverb','prep','intj','pron','conj','num','particle','det','phrasal verb','contraction'}
n = 0
with open(entrada, encoding='utf-8') as f:
    for linha in f:
        try: d = json.loads(linha)
        except Exception: continue
        n += 1
        if d.get('lang_code') != lang: continue
        pos = d.get('pos','')
        if pos in ('name','character','symbol','punct','suffix','prefix','infix','affix','circumfix','interfix','combining_form'): continue
        w = limpa(d.get('word',''))
        if not w: continue
        sents = []
        for s in d.get('senses', []):
            tags = set(s.get('tags',[])) | set(s.get('raw_tags',[]))
            if s.get('form_of') or s.get('alt_of') or (tags & FORA_TAG): continue
            gl = (s.get('glosses') or [''])[0]
            if not gl: continue
            cats = [c['name'] for c in s.get('categories',[]) if isinstance(c, dict) and 'name' in c][:12]
            sents.append([pos, gl[:140], cats, s.get('topics',[])[:6]])
        if not sents: continue
        if ' ' in w or '-' in w and False:
            expr[w] = pos
            if len(w.split()) <= 4: palavras[w].extend(sents)
        else:
            palavras[w].extend(sents)
json.dump({'palavras': palavras, 'expr': expr}, open(saida,'w'), ensure_ascii=False)
print(lang, n, len(palavras), len(expr))
