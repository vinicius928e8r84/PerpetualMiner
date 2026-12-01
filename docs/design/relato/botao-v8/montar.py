"""Protótipo descartável (#958, v8): monta telas/*.html a partir das capturas de captura/bruto/.

Cada tela é o DOM de verdade da extensão (gravado pelos testes visuais, ver captura/gancho.js),
sem os scripts, com o CSS e as fontes lidos direto das pastas da extensão.
Uso: python docs/design/relato/botao-v8/montar.py
"""
import io
import re
from pathlib import Path

AQUI = Path(__file__).parent
BRUTO = AQUI / 'captura' / 'bruto'
TELAS = AQUI / 'telas'
RAIZ = '../../../../../'
PROTOTIPO = '../docs/design/relato/botao-v8/'

MARCA = '<!-- @generated por montar.py a partir de captura/bruto/{captura}.html. Ninguém edita à mão. -->'

# tela do protótipo: (captura, pasta da extensão de onde a página sai)
MAPA = {
    'popup': ('popup-dia-normal', 'popup'),
    'popup-falha': ('popup-falha', 'popup'),
    'frases': ('frases-lista', 'painel'),
    'anki-erro': ('anki-erro', 'painel'),
    'envio': ('envio-resumo-em-parte', 'painel'),
    'atalhos': ('atalhos-aberto', 'painel'),
    'boas-vindas': ('passo-1-falhou', 'painel'),
    'foto': ('foto-uma-falhou', 'bookreader'),
}


def montar(tela, captura, pasta):
    html = io.open(BRUTO / f'{captura}.html', encoding='utf-8').read()
    html = re.sub(r'<script\b[^>]*>.*?</script>', '', html, flags=re.S)
    html = re.sub(r'<iframe\b[^>]*>.*?</iframe>', '', html, flags=re.S)
    html = re.sub(r'chrome-extension://[a-z]+/', '../', html)
    html = re.sub(r'\b(src|href)="/(?!/)', r'\1="../', html)
    html = re.sub(r'<meta name="viewport"[^>]*>', '', html)
    html = re.sub(r'\n\s*\n+', '\n', html)
    cabeca = (f'<base href="{RAIZ}{pasta}/">\n'
              '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
              '<meta name="robots" content="noindex">\n')
    html = re.sub(r'<head[^>]*>', lambda m: '<head>\n' + cabeca, html, count=1)
    html = re.sub(r'<!-- @generated[^>]*-->', MARCA.format(captura=captura), html, count=1)
    pe = (f'<script src="{PROTOTIPO}prototipo.js" data-tela="{tela}"></script>\n')
    html = html.replace('</body>', pe + '</body>', 1)
    TELAS.mkdir(exist_ok=True)
    io.open(TELAS / f'{tela}.html', 'w', encoding='utf-8', newline='\n').write(html)
    print(f'{tela}.html  {len(html) // 1024} KB  ({captura})')


for tela, (captura, pasta) in MAPA.items():
    montar(tela, captura, pasta)
