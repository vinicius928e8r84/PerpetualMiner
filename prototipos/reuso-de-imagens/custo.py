# A conta do banco: custo médio por Cartão = texto + sentido + (1-H)·(juiz + g·imagem) + fixo/N.
BASE = 0.062163                     # Cartão de hoje, medido (texto + imagem gerada), plano Astra; plano Fable usa 0,0618
META = BASE / 1000
IMG = {'hoje': 0.0573, 'barata': 0.0050}          # US$ por imagem (planos Fable e Astra; a barata é FLUX.2 klein 4B, que ainda não passou na régua)
JUIZ = {'24 fotos': 0.00021, '8 fotos': 0.00008}  # Jev
SENTIDO = 0.00001                  # achar o sentido só com texto no Jev (estimado no plano Fable)
TEXTO = {'qwen3.7-flash (plano Fable, não passou na régua)': 0.00004, 'gpt-6-luna enxuta, inglês (medido, #1045)': 0.000112, 'gpt-6-luna enxuta, russo (medido, #1045)': 0.000129}
def custo(H, texto, img, g, juiz=0.00021, sentido=SENTIDO, fixo_por_cartao=0.0):
    return texto + sentido + (1 - H) * (juiz + g * img) + fixo_por_cartao
def H_necessario(alvo_x, texto, img, g, juiz=0.00021, sentido=SENTIDO, fixo_por_cartao=0.0):
    """taxa de acerto que fecha o corte alvo_x; None se nem H=1 fecha"""
    teto = BASE / alvo_x
    resto = teto - texto - sentido - fixo_por_cartao
    if resto <= 0: return None
    miss = resto / (juiz + g * img)
    return max(0.0, 1 - miss) if miss < 1 else 0.0
if __name__ == '__main__':
    for tn, t in TEXTO.items():
        print(tn, t)
        for iname, img in IMG.items():
            for g in (1/3, 0.05):
                for alvo in (1000, 500, 300, 100):
                    h = H_necessario(alvo, t, img, g)
                    print(f'  imagem {iname} g={g:.2f} alvo {alvo}x: H >= ' + ('impossível (o texto sozinho já passa)' if h is None else f'{h*100:.3f}%'))

def corte(H, texto, img, g, juiz=0.00021, fixo=0.0):
    return BASE / custo(H, texto, img, g, juiz, fixo_por_cartao=fixo)
if __name__ == '__main__':
    print('\nQuanto o Cartão inteiro corta (x menos que os US$ %.4f de hoje) conforme o banco atende H' % BASE)
    for tn, t in (('qwen3.7-flash 0,00004', 0.00004), ('gpt-6-luna en 0,000112', 0.000112)):
        for iname, img in IMG.items():
            for g in (1/3, 0.1):
                print(f'texto {tn}, imagem {iname}, gera {g:.2f}: ' + ' | '.join(f'H={h*100:g}%: {corte(h, t, img, g):.0f}x' for h in (0.90, 0.92, 0.95, 0.97, 0.98, 0.99, 0.995, 0.999, 1.0)))
