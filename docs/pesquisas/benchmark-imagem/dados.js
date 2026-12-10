// @generated por gerar.py (DO NOT EDIT): python3 gerar.py refaz este arquivo.
window.BENCHMARK = {
 "estado": "simulado",
 "decisoes": "Segue a régua de #1041, o conjunto de teste de #1036 e as contas e o teto de #1042",
 "gerado_em": "2026-12-10 22:30 UTC",
 "cambio_brl_por_usd": 5.71,
 "regua": {
  "sobre": "#1041: 10 pares de imagem gerada para o dono, passa quem empata ou ganha em 80% sem erro grave. Cada Idioma passa sozinho: 5 pares por Idioma, contra o candidato mais barato que passou no juiz forte naquele Idioma. O ticket não diz quantos dos 10 pares de controle ficam com a imagem: 2 é escolha deste protótipo.",
  "minimo_empata_ou_ganha": 0.8,
  "pares_do_dono": 10,
  "pares_de_controle": 2,
  "finalistas_por_idioma": 1,
  "reprovados_pelo_dono": {
   "en": [],
   "ru": []
  }
 },
 "cartoes_no_conjunto": 40,
 "idiomas": [
  "en",
  "ru"
 ],
 "juiz": {
  "modelo": "anthropic/claude-opus-5.5",
  "pares": 440,
  "falhas": 0,
  "gasto": 7.04
 },
 "por_idioma": {
  "en": {
   "finalistas": [
    "z-image-turbo"
   ],
   "escolhidos_por": "juiz",
   "na_fila": [
    "ideogram-46-very-low",
    "minimax-h3"
   ]
  },
  "ru": {
   "finalistas": [
    "z-image-turbo"
   ],
   "escolhidos_por": "juiz",
   "na_fila": [
    "minimax-h3"
   ]
  }
 },
 "gasto": 12.62434,
 "modelos": [
  {
   "id": "hoje",
   "nome": "gpt-image-2.5-flare (hoje, sem quality)",
   "conta": "openrouter",
   "usd_por_imagem": 0.01317,
   "nota": "Estimativa de engine/precos.json (qualidade medium). O motor não manda quality; se a OpenAI escolher high, a imagem sai a US$ 0,053 (#1042), e é esse valor que o teto reserva.",
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.01317,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.5268,
   "papel": "linha_de_base",
   "finalista_em": [],
   "juiz": null
  },
  {
   "id": "hoje-de-novo",
   "nome": "gpt-image-2.5-flare, segunda geração (controle)",
   "conta": "openrouter",
   "usd_por_imagem": 0.01317,
   "nota": "Só nos Cartões de controle: o de hoje contra ele mesmo (#1041).",
   "ligado": true,
   "imagens": 2,
   "falhas": 0,
   "usd_medio": 0.01317,
   "usd_medido": true,
   "segundos": 0.0,
   "gasto": 0.02634,
   "papel": "controle",
   "finalista_em": [],
   "juiz": null
  },
  {
   "id": "openai-low",
   "nome": "GPT-Image-2.5 Flare quality low",
   "conta": "openrouter",
   "usd_por_imagem": 0.00588,
   "nota": null,
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.00588,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.2352,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 0,
     "empata": 16,
     "perde": 8,
     "erros_graves": 0,
     "taxa": 0.6667,
     "passou": false
    },
    "ru": {
     "julgados": 16,
     "ganha": 0,
     "empata": 7,
     "perde": 9,
     "erros_graves": 0,
     "taxa": 0.4375,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-klein-4b",
   "nome": "FLUX.2 [klein] 4B",
   "conta": "openrouter",
   "usd_por_imagem": 0.014,
   "nota": "No OpenRouter sai ao preço da BFL (#1042); na Runware a pesquisa leu US$ 0,0011.",
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.014,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.56,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 4,
     "empata": 14,
     "perde": 6,
     "erros_graves": 0,
     "taxa": 0.75,
     "passou": false
    },
    "ru": {
     "julgados": 16,
     "ganha": 1,
     "empata": 10,
     "perde": 5,
     "erros_graves": 0,
     "taxa": 0.6875,
     "passou": false
    }
   }
  },
  {
   "id": "flux3-klein",
   "nome": "FLUX 3 Image Klein",
   "conta": "openrouter",
   "usd_por_imagem": 0.009,
   "nota": null,
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.009,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.36,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 0,
     "empata": 14,
     "perde": 10,
     "erros_graves": 0,
     "taxa": 0.5833,
     "passou": false
    },
    "ru": {
     "julgados": 16,
     "ganha": 0,
     "empata": 4,
     "perde": 12,
     "erros_graves": 2,
     "taxa": 0.25,
     "passou": false
    }
   }
  },
  {
   "id": "recraft-v41-flash",
   "nome": "Recraft V4.1 Flash V2",
   "conta": "openrouter",
   "usd_por_imagem": 0.007,
   "nota": null,
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.007,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.28,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 0,
     "empata": 2,
     "perde": 22,
     "erros_graves": 1,
     "taxa": 0.0833,
     "passou": false
    },
    "ru": {
     "julgados": 16,
     "ganha": 0,
     "empata": 0,
     "perde": 16,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "z-image-turbo",
   "nome": "Z-Image-Turbo (Alibaba Tongyi)",
   "conta": "fal",
   "usd_por_imagem": 0.005,
   "nota": "US$ 0,005 por megapixel.",
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.2,
   "papel": "candidato",
   "finalista_em": [
    "en",
    "ru"
   ],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 14,
     "empata": 10,
     "perde": 0,
     "erros_graves": 1,
     "taxa": 1.0,
     "passou": true
    },
    "ru": {
     "julgados": 16,
     "ganha": 5,
     "empata": 11,
     "perde": 0,
     "erros_graves": 0,
     "taxa": 1.0,
     "passou": true
    }
   }
  },
  {
   "id": "flux1-schnell",
   "nome": "FLUX.1 [schnell]",
   "conta": "fal",
   "usd_por_imagem": 0.003,
   "nota": "US$ 0,003 por megapixel.",
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.003,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.12,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 0,
     "empata": 17,
     "perde": 7,
     "erros_graves": 0,
     "taxa": 0.7083,
     "passou": false
    },
    "ru": {
     "julgados": 16,
     "ganha": 0,
     "empata": 8,
     "perde": 8,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "ideogram-46-very-low",
   "nome": "Ideogram 4.6 very low",
   "conta": "fal",
   "usd_por_imagem": 0.008,
   "nota": "A fal cobra em unidades de US$ 0,001: 8 por imagem very low até 2K.",
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.008,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.32,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 4,
     "empata": 18,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.9167,
     "passou": true
    },
    "ru": {
     "julgados": 16,
     "ganha": 3,
     "empata": 8,
     "perde": 5,
     "erros_graves": 0,
     "taxa": 0.6875,
     "passou": false
    }
   }
  },
  {
   "id": "minimax-h3",
   "nome": "MiniMax H3 Image (extra de #1042)",
   "conta": "openrouter",
   "usd_por_imagem": 0.015,
   "nota": "Cobrado por token (US$ 3,8 por milhão na saída); o catálogo não diz quantos tokens tem uma imagem. 0,015 é chute até a medição.",
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.015,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.6,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 13,
     "empata": 11,
     "perde": 0,
     "erros_graves": 0,
     "taxa": 1.0,
     "passou": true
    },
    "ru": {
     "julgados": 16,
     "ganha": 5,
     "empata": 11,
     "perde": 0,
     "erros_graves": 0,
     "taxa": 1.0,
     "passou": true
    }
   }
  },
  {
   "id": "qwen-image-21-turbo",
   "nome": "Qwen-Image 2.1 Turbo (extra de #1042)",
   "conta": "openrouter",
   "usd_por_imagem": 0.0184,
   "nota": null,
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.0184,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.736,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 0,
     "empata": 5,
     "perde": 19,
     "erros_graves": 0,
     "taxa": 0.2083,
     "passou": false
    },
    "ru": {
     "julgados": 16,
     "ganha": 0,
     "empata": 1,
     "perde": 15,
     "erros_graves": 1,
     "taxa": 0.0625,
     "passou": false
    }
   }
  },
  {
   "id": "seedream-50-flash",
   "nome": "Seedream 5.0 Flash (extra de #1042)",
   "conta": "openrouter",
   "usd_por_imagem": 0.018,
   "nota": null,
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.018,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.72,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 0,
     "empata": 13,
     "perde": 11,
     "erros_graves": 1,
     "taxa": 0.5417,
     "passou": false
    },
    "ru": {
     "julgados": 16,
     "ganha": 0,
     "empata": 5,
     "perde": 11,
     "erros_graves": 0,
     "taxa": 0.3125,
     "passou": false
    }
   }
  },
  {
   "id": "hy-image-35",
   "nome": "Hy-Image 3.5 preview (extra de #1042)",
   "conta": "openrouter",
   "usd_por_imagem": 0.0225,
   "nota": "Cobrado por token (US$ 1,6 por milhão na saída); 0,0225 é o preço da API oficial lido na pesquisa #1039, chute até a medição.",
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.0225,
   "usd_medido": true,
   "segundos": 0.01,
   "gasto": 0.9,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 24,
     "ganha": 0,
     "empata": 17,
     "perde": 7,
     "erros_graves": 2,
     "taxa": 0.7083,
     "passou": false
    },
    "ru": {
     "julgados": 16,
     "ganha": 0,
     "empata": 11,
     "perde": 5,
     "erros_graves": 2,
     "taxa": 0.6875,
     "passou": false
    }
   }
  }
 ],
 "cartoes": [
  {
   "id": "en-12",
   "idioma": "en",
   "termo": "reluctant",
   "frase": "I was reluctant to sign anything before reading the whole contract."
  },
  {
   "id": "en-18",
   "idioma": "en",
   "termo": "fairness",
   "frase": "The children care more about fairness than about the size of the cake."
  },
  {
   "id": "en-19",
   "idioma": "en",
   "termo": "willingness",
   "frase": "What impressed us was her willingness to learn from her mistakes."
  },
  {
   "id": "en-21",
   "idioma": "en",
   "termo": "to give up",
   "frase": "Don't give up now, you're closer than you think."
  },
  {
   "id": "en-27",
   "idioma": "en",
   "termo": "under the weather",
   "frase": "I'm feeling a bit under the weather, so I'll stay home today."
  },
  {
   "id": "en-36",
   "idioma": "en",
   "termo": "to cut corners",
   "frase": "The builders cut corners and now the walls are cracking."
  },
  {
   "id": "ru-08",
   "idioma": "ru",
   "termo": "тоска",
   "frase": "Осенью на него всегда нападает тоска."
  },
  {
   "id": "ru-10",
   "idioma": "ru",
   "termo": "надежда",
   "frase": "Надежда умирает последней."
  },
  {
   "id": "ru-13",
   "idioma": "ru",
   "termo": "уверенно",
   "frase": "Она говорила спокойно и уверенно, хотя очень волновалась."
  },
  {
   "id": "ru-17",
   "idioma": "ru",
   "termo": "как раз",
   "frase": "Ты пришёл как раз вовремя, ужин готов."
  },
  {
   "id": "ru-22",
   "idioma": "ru",
   "termo": "сомнение",
   "frase": "У меня нет ни малейшего сомнения, что он прав."
  },
  {
   "id": "ru-24",
   "idioma": "ru",
   "termo": "на всякий случай",
   "frase": "Возьми свитер на всякий случай, вечером будет холодно."
  }
 ],
 "pares": [
  {
   "id": "ru-17|z-image-turbo",
   "cartao": "ru-17",
   "idioma": "ru",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='94'%3E%3Cpath fill='hsl(192 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='3' cy='5' r='1' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='82'%3E%3Cpath fill='hsl(232 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='5' cy='2' r='2' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "ru-10|hoje-de-novo",
   "cartao": "ru-10",
   "idioma": "ru",
   "candidato": "hoje-de-novo",
   "tipo": "controle",
   "candidato_na": "esquerda",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='79'%3E%3Cpath fill='hsl(102 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='4' cy='7' r='2' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='80'%3E%3Cpath fill='hsl(168 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='3' cy='5' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "en-12|hoje-de-novo",
   "cartao": "en-12",
   "idioma": "en",
   "candidato": "hoje-de-novo",
   "tipo": "controle",
   "candidato_na": "esquerda",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='65'%3E%3Cpath fill='hsl(278 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='2' cy='6' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='82'%3E%3Cpath fill='hsl(247 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='5' cy='2' r='1' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "en-19|z-image-turbo",
   "cartao": "en-19",
   "idioma": "en",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "direita",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='69'%3E%3Cpath fill='hsl(70 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='2' cy='7' r='1' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='90'%3E%3Cpath fill='hsl(255 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='4' cy='2' r='2' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "en-21|z-image-turbo",
   "cartao": "en-21",
   "idioma": "en",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='86'%3E%3Cpath fill='hsl(98 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='6' cy='6' r='2' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='68'%3E%3Cpath fill='hsl(341 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='6' cy='6' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "en-18|z-image-turbo",
   "cartao": "en-18",
   "idioma": "en",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "direita",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='72'%3E%3Cpath fill='hsl(237 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='5' cy='4' r='2' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='94'%3E%3Cpath fill='hsl(223 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='6' cy='2' r='2' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "en-27|z-image-turbo",
   "cartao": "en-27",
   "idioma": "en",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='90'%3E%3Cpath fill='hsl(99 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='2' cy='2' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='65'%3E%3Cpath fill='hsl(125 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='3' cy='6' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "ru-24|z-image-turbo",
   "cartao": "ru-24",
   "idioma": "ru",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='90'%3E%3Cpath fill='hsl(85 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='5' cy='3' r='1' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='65'%3E%3Cpath fill='hsl(42 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='7' cy='5' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "ru-08|z-image-turbo",
   "cartao": "ru-08",
   "idioma": "ru",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "direita",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='73'%3E%3Cpath fill='hsl(282 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='6' cy='3' r='2' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='74'%3E%3Cpath fill='hsl(246 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='4' cy='6' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "en-36|z-image-turbo",
   "cartao": "en-36",
   "idioma": "en",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='86'%3E%3Cpath fill='hsl(248 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='6' cy='2' r='1' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='64'%3E%3Cpath fill='hsl(118 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='4' cy='2' r='1' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "ru-22|z-image-turbo",
   "cartao": "ru-22",
   "idioma": "ru",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "direita",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='78'%3E%3Cpath fill='hsl(126 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='7' cy='6' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='78'%3E%3Cpath fill='hsl(94 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='4' cy='3' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  },
  {
   "id": "ru-13|z-image-turbo",
   "cartao": "ru-13",
   "idioma": "ru",
   "candidato": "z-image-turbo",
   "tipo": "finalista",
   "candidato_na": "direita",
   "esquerda": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='81'%3E%3Cpath fill='hsl(66 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='6' cy='2' r='3' fill='%23fff' opacity='.55'/%3E%3C/svg%3E",
   "direita": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='74'%3E%3Cpath fill='hsl(237 45%25 62%25)' d='M0 0h10v10H0z'/%3E%3Ccircle cx='4' cy='7' r='2' fill='%23fff' opacity='.55'/%3E%3C/svg%3E"
  }
 ]
};
