CAMBIO_BRL_POR_USD = 5.71
DATA_DO_CAMBIO = "BCE, 2026-12-10"


def usd_brl(usd):
    return "US$ %.4f (R$ %.2f)" % (usd, usd * CAMBIO_BRL_POR_USD)
