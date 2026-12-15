import sys, json
sys.path.insert(0, './src')
import custo as C
from relatorio import *
# entradas do banco pré-preenchido (Iniciante: cada sentido até 90% do uso, no máx. 5) e só o sentido principal
pre = {}
for l in ('en', 'ru'):
    r = carrega(l, 10000, 'cauda')
    pre[l] = (r['aquecido']['entradas_pre'], r['aquecido']['lemas_pre'])
print('entradas pré (todas as sentidos, só principal):', pre)
JUIZ1 = 0.00021   # juiz Jev numa foto só (aprovar), no máximo o preço das 24 fotos
print('\ncusto para encher (US$):')
for l, (ent, lem) in pre.items():
    for nome, n in (('sentidos até 90%', ent), ('só o sentido principal', lem)):
        for iname, img in C.IMG.items():
            gerar = n * (img + JUIZ1 + C.SENTIDO)              # tudo gerado
            achar = n * (JUIZ1 + C.SENTIDO) + n/3 * img        # 1/3 gera, 2/3 acha foto
            print(f'{l} {nome:24s} {n:5d} entradas imagem {iname:6s}: tudo gerado US$ {gerar:7.2f} | 1/3 gera US$ {achar:7.2f}')
print('\ncusto fixo por Cartão, dividido por N Cartões (tudo gerado, sentidos até 90%):')
for l, (ent, lem) in pre.items():
    for iname, img in C.IMG.items():
        tot = ent * (img + JUIZ1 + C.SENTIDO)
        print(l, iname, ' '.join(f'{N:,}: {tot/N:.7f}' for N in (1e5, 1e6, 1e7, 1e8)), f'| Cartões para o fixo cair a 10% da meta ({C.META*0.1:.2e}): {tot/(C.META*0.1):,.0f}')
