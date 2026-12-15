// @generated por pagina4.py (DO NOT EDIT): uv run --with pillow python3 pagina4.py refaz este arquivo.
window.BENCHMARK = {
 "estado": "real",
 "rodada": 4,
 "gerado_em": "2026-12-15 13:27 UTC",
 "cambio_brl_por_usd": 5.71,
 "decisoes": "Rodada 4 de #1044: os mesmos 30 Cartões da rodada 3, as duas formas de pedido, juiz Astra (gpt-6.3-astra), todas as imagens a 400 px.",
 "regua": {
  "sobre": "Mesma régua da rodada 3: empata ou ganha em 80% sem erro grave, cada Idioma sozinho.",
  "minimo_empata_ou_ganha": 0.8,
  "pares_do_dono": 30,
  "pares_de_controle": 6,
  "finalistas_por_idioma": 3,
  "minimo_de_julgados": 14,
  "corte_calibrado": true,
  "reprovados_pelo_dono": {
   "en": [
    "gpt25-flare-low"
   ],
   "ru": []
  }
 },
 "cartoes_no_conjunto": 30,
 "idiomas": [
  "en",
  "ru"
 ],
 "juiz": {
  "modelo": "openai-codex/gpt-6.3-astra",
  "pares": 1315,
  "falhas": 0,
  "gasto": 0.0,
  "tipo": "juiz",
  "conta": "assinatura"
 },
 "por_idioma": {
  "en": {
   "finalistas": [
    "flux2-klein-9b-512+cena",
    "gpt25-flare-low+cena",
    "gpt25-flare-low-molde"
   ],
   "escolhidos_por": "juiz",
   "mais_perto": [],
   "passaram": [
    "flux2-klein-9b-512+cena",
    "flux3-klein-512+cena",
    "flux3-klein-512-molde",
    "flux3-klein-or+cena",
    "flux3-klein-or-molde",
    "gpt25-flare-low+cena",
    "gpt25-flare-low-molde",
    "mai-image-27-flash+cena",
    "z-image-turbo+cena"
   ],
   "na_fila": [
    "z-image-turbo+cena",
    "flux3-klein-512+cena",
    "flux3-klein-512-molde",
    "flux3-klein-or+cena",
    "flux3-klein-or-molde",
    "mai-image-27-flash+cena"
   ],
   "corte": 0.8
  },
  "ru": {
   "finalistas": [
    "flux2-klein-4b-512+cena",
    "gpt25-flare-low-molde"
   ],
   "escolhidos_por": "juiz",
   "mais_perto": [
    "flux2-klein-4b-512+cena"
   ],
   "passaram": [
    "flux3-klein-or-molde",
    "gpt25-flare-low-molde"
   ],
   "na_fila": [
    "flux3-klein-or-molde"
   ],
   "corte": 0.8
  }
 },
 "gasto": 5.17,
 "controle": {
  "en": {
   "julgados": 8,
   "ganha": 4,
   "empata": 1,
   "perde": 3,
   "erros_graves": 5,
   "taxa": 0.625,
   "intervalo": [
    0.3057,
    0.8632
   ],
   "firmes": 8,
   "passou": false
  },
  "ru": {
   "julgados": 8,
   "ganha": 1,
   "empata": 4,
   "perde": 3,
   "erros_graves": 3,
   "taxa": 0.625,
   "intervalo": [
    0.3057,
    0.8632
   ],
   "firmes": 4,
   "passou": false
  }
 },
 "modelos": [
  {
   "id": "hoje",
   "nome": "gpt-image-2.5-flare (hoje, sem quality)",
   "conta": "openrouter",
   "usd_por_imagem": 0.0573,
   "nota": null,
   "ligado": true,
   "imagens": 24,
   "falhas": 0,
   "usd_medio": 0.061282,
   "usd_medido": true,
   "segundos": null,
   "gasto": 1.4708,
   "papel": "linha_de_base",
   "finalista_em": [],
   "juiz": null,
   "mesmo_pedido": null
  },
  {
   "id": "flux2-klein-4b-512+cena",
   "nome": "FLUX.2 [klein] 4B a 512 px (fal), pedido melhor (cena sem texto)",
   "conta": "fal",
   "usd_por_imagem": 0.00125,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.00125,
   "usd_medido": true,
   "segundos": 1.22,
   "gasto": 0.0375,
   "papel": "candidato",
   "finalista_em": [
    "ru"
   ],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 10,
     "empata": 1,
     "perde": 4,
     "erros_graves": 4,
     "taxa": 0.7333,
     "intervalo": [
      0.4805,
      0.891
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 7,
     "empata": 1,
     "perde": 7,
     "erros_graves": 3,
     "taxa": 0.5333,
     "intervalo": [
      0.3012,
      0.7519
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux2-klein-4b-512-molde",
   "nome": "FLUX.2 [klein] 4B a 512 px (fal), molde fixo (Termo + Frase)",
   "conta": "fal",
   "usd_por_imagem": 0.00125,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.00125,
   "usd_medido": true,
   "segundos": 1.31,
   "gasto": 0.0375,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 3,
     "empata": 0,
     "perde": 12,
     "erros_graves": 13,
     "taxa": 0.2,
     "intervalo": [
      0.0705,
      0.4519
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 1,
     "empata": 0,
     "perde": 14,
     "erros_graves": 13,
     "taxa": 0.0667,
     "intervalo": [
      0.0119,
      0.2982
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux2-klein-9b-512+cena",
   "nome": "FLUX.2 [klein] 9B a 512 px, pedido melhor (cena sem texto)",
   "conta": "fal",
   "usd_por_imagem": 0.0015,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.0015,
   "usd_medido": true,
   "segundos": 1.08,
   "gasto": 0.045,
   "papel": "candidato",
   "finalista_em": [
    "en"
   ],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 11,
     "empata": 1,
     "perde": 3,
     "erros_graves": 4,
     "taxa": 0.8,
     "intervalo": [
      0.5481,
      0.9295
     ],
     "firmes": 14,
     "passou": true,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 15,
     "ganha": 7,
     "empata": 0,
     "perde": 8,
     "erros_graves": 2,
     "taxa": 0.4667,
     "intervalo": [
      0.2481,
      0.6988
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux2-klein-9b-512-molde",
   "nome": "FLUX.2 [klein] 9B a 512 px, molde fixo (Termo + Frase)",
   "conta": "fal",
   "usd_por_imagem": 0.0015,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.0015,
   "usd_medido": true,
   "segundos": 1.12,
   "gasto": 0.045,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 2,
     "empata": 1,
     "perde": 12,
     "erros_graves": 10,
     "taxa": 0.2,
     "intervalo": [
      0.0705,
      0.4519
     ],
     "firmes": 13,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 1,
     "empata": 0,
     "perde": 14,
     "erros_graves": 11,
     "taxa": 0.0667,
     "intervalo": [
      0.0119,
      0.2982
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux1-schnell+cena",
   "nome": "FLUX.1 [schnell], pedido melhor (cena sem texto)",
   "conta": "fal",
   "usd_por_imagem": 0.0032,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.003,
   "usd_medido": true,
   "segundos": 1.32,
   "gasto": 0.09,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 9,
     "empata": 1,
     "perde": 5,
     "erros_graves": 5,
     "taxa": 0.6667,
     "intervalo": [
      0.4171,
      0.8482
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 6,
     "empata": 0,
     "perde": 9,
     "erros_graves": 6,
     "taxa": 0.4,
     "intervalo": [
      0.1982,
      0.6425
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux1-schnell-512+cena",
   "nome": "FLUX.1 [schnell] a 512 px, pedido melhor (cena sem texto)",
   "conta": "fal",
   "usd_por_imagem": 0.0032,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.003,
   "usd_medido": true,
   "segundos": 1.26,
   "gasto": 0.09,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 10,
     "empata": 1,
     "perde": 4,
     "erros_graves": 3,
     "taxa": 0.7333,
     "intervalo": [
      0.4805,
      0.891
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 4,
     "empata": 3,
     "perde": 8,
     "erros_graves": 3,
     "taxa": 0.4667,
     "intervalo": [
      0.2481,
      0.6988
     ],
     "firmes": 13,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux1-schnell-512-molde",
   "nome": "FLUX.1 [schnell] a 512 px, molde fixo (Termo + Frase)",
   "conta": "fal",
   "usd_por_imagem": 0.0032,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.003,
   "usd_medido": true,
   "segundos": 1.17,
   "gasto": 0.09,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 7,
     "ganha": 2,
     "empata": 0,
     "perde": 5,
     "erros_graves": 4,
     "taxa": 0.2857,
     "intervalo": [
      0.0822,
      0.6411
     ],
     "firmes": 7,
     "passou": false,
     "erros_graves_hoje": 1,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "intervalo": null,
     "firmes": 0,
     "passou": false,
     "erros_graves_hoje": 0,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux1-schnell-molde",
   "nome": "FLUX.1 [schnell], molde fixo (Termo + Frase)",
   "conta": "fal",
   "usd_por_imagem": 0.0032,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.003,
   "usd_medido": true,
   "segundos": 1.6,
   "gasto": 0.09,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 0,
     "empata": 3,
     "perde": 12,
     "erros_graves": 15,
     "taxa": 0.2,
     "intervalo": [
      0.0705,
      0.4519
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 0,
     "empata": 0,
     "perde": 15,
     "erros_graves": 14,
     "taxa": 0.0,
     "intervalo": [
      0.0,
      0.2039
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "sdxl-lightning+cena",
   "nome": "SDXL Lightning, pedido melhor (cena sem texto)",
   "conta": "fal",
   "usd_por_imagem": 0.0031,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.00324,
   "usd_medido": true,
   "segundos": 3.4,
   "gasto": 0.093,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 6,
     "empata": 2,
     "perde": 7,
     "erros_graves": 2,
     "taxa": 0.5333,
     "intervalo": [
      0.3012,
      0.7519
     ],
     "firmes": 13,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 4,
     "empata": 2,
     "perde": 9,
     "erros_graves": 5,
     "taxa": 0.4,
     "intervalo": [
      0.1982,
      0.6425
     ],
     "firmes": 13,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "sdxl-lightning-molde",
   "nome": "SDXL Lightning, molde fixo (Termo + Frase)",
   "conta": "fal",
   "usd_por_imagem": 0.0031,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.00324,
   "usd_medido": true,
   "segundos": 3.64,
   "gasto": 0.093,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 7,
     "empata": 0,
     "perde": 8,
     "erros_graves": 7,
     "taxa": 0.4667,
     "intervalo": [
      0.2481,
      0.6988
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 0,
     "empata": 0,
     "perde": 15,
     "erros_graves": 14,
     "taxa": 0.0,
     "intervalo": [
      0.0,
      0.2039
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux2-klein-4b+cena",
   "nome": "FLUX.2 [klein] 4B (fal), pedido melhor (cena sem texto)",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 1.24,
   "gasto": 0.15,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 10,
     "empata": 1,
     "perde": 4,
     "erros_graves": 4,
     "taxa": 0.7333,
     "intervalo": [
      0.4805,
      0.891
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 7,
     "empata": 1,
     "perde": 7,
     "erros_graves": 2,
     "taxa": 0.5333,
     "intervalo": [
      0.3012,
      0.7519
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux2-klein-4b-molde",
   "nome": "FLUX.2 [klein] 4B (fal), molde fixo (Termo + Frase)",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 1.09,
   "gasto": 0.15,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 1,
     "empata": 1,
     "perde": 13,
     "erros_graves": 12,
     "taxa": 0.1333,
     "intervalo": [
      0.0374,
      0.3788
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 1,
     "empata": 0,
     "perde": 14,
     "erros_graves": 14,
     "taxa": 0.0667,
     "intervalo": [
      0.0119,
      0.2982
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "z-image-turbo+cena",
   "nome": "Z-Image-Turbo, pedido melhor (cena sem texto)",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 1.68,
   "gasto": 0.15,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 11,
     "empata": 1,
     "perde": 3,
     "erros_graves": 3,
     "taxa": 0.8,
     "intervalo": [
      0.5481,
      0.9295
     ],
     "firmes": 14,
     "passou": true,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 15,
     "ganha": 5,
     "empata": 1,
     "perde": 9,
     "erros_graves": 3,
     "taxa": 0.4,
     "intervalo": [
      0.1982,
      0.6425
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "z-image-turbo-molde",
   "nome": "Z-Image-Turbo, molde fixo (Termo + Frase)",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 1.64,
   "gasto": 0.15,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 1,
     "empata": 0,
     "perde": 14,
     "erros_graves": 15,
     "taxa": 0.0667,
     "intervalo": [
      0.0119,
      0.2982
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    },
    "ru": {
     "julgados": 15,
     "ganha": 0,
     "empata": 0,
     "perde": 15,
     "erros_graves": 15,
     "taxa": 0.0,
     "intervalo": [
      0.0,
      0.2039
     ],
     "firmes": 15,
     "passou": false,
     "erros_graves_hoje": 4,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "gpt25-flare-low+cena",
   "nome": "gpt-image-2.5-flare quality low, pedido melhor (cena sem texto)",
   "conta": "openrouter",
   "usd_por_imagem": 0.0059,
   "nota": null,
   "ligado": true,
   "imagens": 40,
   "falhas": 0,
   "usd_medio": 0.00616,
   "usd_medido": true,
   "segundos": 12.99,
   "gasto": 0.2465,
   "papel": "candidato",
   "finalista_em": [
    "en"
   ],
   "juiz": {
    "en": {
     "julgados": 25,
     "ganha": 22,
     "empata": 0,
     "perde": 3,
     "erros_graves": 0,
     "taxa": 0.88,
     "intervalo": [
      0.7004,
      0.9583
     ],
     "firmes": 25,
     "passou": true,
     "erros_graves_hoje": 13,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 15,
     "ganha": 8,
     "empata": 2,
     "perde": 5,
     "erros_graves": 1,
     "taxa": 0.6667,
     "intervalo": [
      0.4171,
      0.8482
     ],
     "firmes": 14,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "gpt25-flare-low-molde",
   "nome": "gpt-image-2.5-flare quality low, molde fixo (Termo + Frase)",
   "conta": "openrouter",
   "usd_por_imagem": 0.0059,
   "nota": null,
   "ligado": true,
   "imagens": 40,
   "falhas": 2,
   "usd_medio": 0.00617,
   "usd_medido": true,
   "segundos": 11.97,
   "gasto": 0.2467,
   "papel": "candidato",
   "finalista_em": [
    "en",
    "ru"
   ],
   "juiz": {
    "en": {
     "julgados": 25,
     "ganha": 22,
     "empata": 1,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.92,
     "intervalo": [
      0.7503,
      0.9778
     ],
     "firmes": 25,
     "passou": true,
     "erros_graves_hoje": 13,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 15,
     "ganha": 12,
     "empata": 2,
     "perde": 1,
     "erros_graves": 2,
     "taxa": 0.9333,
     "intervalo": [
      0.7018,
      0.9881
     ],
     "firmes": 13,
     "passou": true,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": true
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux3-klein-512+cena",
   "nome": "FLUX 3 Klein a 512 px, pedido melhor (cena sem texto)",
   "conta": "fal",
   "usd_por_imagem": 0.0094,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.008,
   "usd_medido": true,
   "segundos": 2.73,
   "gasto": 0.24,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 13,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.8667,
     "intervalo": [
      0.6212,
      0.9626
     ],
     "firmes": 15,
     "passou": true,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 15,
     "ganha": 7,
     "empata": 0,
     "perde": 8,
     "erros_graves": 0,
     "taxa": 0.4667,
     "intervalo": [
      0.2481,
      0.6988
     ],
     "firmes": 13,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux3-klein-512-molde",
   "nome": "FLUX 3 Klein a 512 px, molde fixo (Termo + Frase)",
   "conta": "fal",
   "usd_por_imagem": 0.0094,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.008,
   "usd_medido": true,
   "segundos": 2.51,
   "gasto": 0.24,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 13,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.8667,
     "intervalo": [
      0.6212,
      0.9626
     ],
     "firmes": 15,
     "passou": true,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 15,
     "ganha": 9,
     "empata": 2,
     "perde": 4,
     "erros_graves": 0,
     "taxa": 0.7333,
     "intervalo": [
      0.4805,
      0.891
     ],
     "firmes": 12,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux3-klein-or+cena",
   "nome": "FLUX 3 Klein (OpenRouter), pedido melhor (cena sem texto)",
   "conta": "openrouter",
   "usd_por_imagem": 0.009,
   "nota": null,
   "ligado": true,
   "imagens": 29,
   "falhas": 1,
   "usd_medio": 0.009,
   "usd_medido": true,
   "segundos": 6.59,
   "gasto": 0.261,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 11,
     "empata": 4,
     "perde": 0,
     "erros_graves": 0,
     "taxa": 1.0,
     "intervalo": [
      0.7961,
      1.0
     ],
     "firmes": 11,
     "passou": true,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 14,
     "ganha": 6,
     "empata": 4,
     "perde": 4,
     "erros_graves": 2,
     "taxa": 0.7143,
     "intervalo": [
      0.4535,
      0.8828
     ],
     "firmes": 11,
     "passou": false,
     "erros_graves_hoje": 5,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "flux3-klein-or-molde",
   "nome": "FLUX 3 Klein (OpenRouter), molde fixo (Termo + Frase)",
   "conta": "openrouter",
   "usd_por_imagem": 0.009,
   "nota": null,
   "ligado": true,
   "imagens": 29,
   "falhas": 1,
   "usd_medio": 0.009,
   "usd_medido": true,
   "segundos": 6.68,
   "gasto": 0.261,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 14,
     "ganha": 12,
     "empata": 1,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.9286,
     "intervalo": [
      0.6853,
      0.9873
     ],
     "firmes": 13,
     "passou": true,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 15,
     "ganha": 10,
     "empata": 3,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.8667,
     "intervalo": [
      0.6212,
      0.9626
     ],
     "firmes": 12,
     "passou": true,
     "erros_graves_hoje": 5,
     "passa_a_regua_completa": true
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "mai-image-27-flash+cena",
   "nome": "MAI-Image-2.7 Flash, pedido melhor (cena sem texto)",
   "conta": "openrouter",
   "usd_por_imagem": 0.0103,
   "nota": null,
   "ligado": true,
   "imagens": 30,
   "falhas": 0,
   "usd_medio": 0.01034,
   "usd_medido": true,
   "segundos": 12.09,
   "gasto": 0.3102,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 15,
     "ganha": 13,
     "empata": 1,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.9333,
     "intervalo": [
      0.7018,
      0.9881
     ],
     "firmes": 14,
     "passou": true,
     "erros_graves_hoje": 7,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 15,
     "ganha": 8,
     "empata": 3,
     "perde": 4,
     "erros_graves": 0,
     "taxa": 0.7333,
     "intervalo": [
      0.4805,
      0.891
     ],
     "firmes": 10,
     "passou": false,
     "erros_graves_hoje": 6,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "mai-image-27-flash-molde",
   "nome": "MAI-Image-2.7 Flash, molde fixo (Termo + Frase)",
   "conta": "openrouter",
   "usd_por_imagem": 0.0103,
   "nota": null,
   "ligado": true,
   "imagens": 9,
   "falhas": 0,
   "usd_medio": 0.01035,
   "usd_medido": true,
   "segundos": 11.5,
   "gasto": 0.0931,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 9,
     "ganha": 7,
     "empata": 1,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.8889,
     "intervalo": [
      0.565,
      0.9801
     ],
     "firmes": 8,
     "passou": true,
     "erros_graves_hoje": 2,
     "passa_a_regua_completa": true
    },
    "ru": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "intervalo": null,
     "firmes": 0,
     "passou": false,
     "erros_graves_hoje": 0,
     "passa_a_regua_completa": false
    }
   },
   "mesmo_pedido": null
  },
  {
   "id": "hoje-de-novo",
   "nome": "gpt-image-2.5-flare, segunda geração (controle)",
   "conta": "openrouter",
   "usd_por_imagem": 0.0573,
   "nota": null,
   "ligado": true,
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
   "papel": "controle",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 8,
     "ganha": 4,
     "empata": 1,
     "perde": 3,
     "erros_graves": 5,
     "taxa": 0.625,
     "intervalo": [
      0.3057,
      0.8632
     ],
     "firmes": 8,
     "passou": false
    },
    "ru": {
     "julgados": 8,
     "ganha": 1,
     "empata": 4,
     "perde": 3,
     "erros_graves": 3,
     "taxa": 0.625,
     "intervalo": [
      0.3057,
      0.8632
     ],
     "firmes": 4,
     "passou": false
    }
   },
   "mesmo_pedido": null
  }
 ],
 "cartoes": [
  {
   "id": "en-01",
   "idioma": "en",
   "termo": "wheelbarrow",
   "frase": "He pushed the wheelbarrow full of bricks up the muddy hill."
  },
  {
   "id": "en-02",
   "idioma": "en",
   "termo": "kettle",
   "frase": "Could you put the kettle on while I find the biscuits?"
  },
  {
   "id": "en-04",
   "idioma": "en",
   "termo": "squirrel",
   "frase": "A squirrel stole half of my sandwich while I was reading on the bench."
  },
  {
   "id": "en-05",
   "idioma": "en",
   "termo": "ladder",
   "frase": "Hold the ladder steady, I'm almost at the top."
  },
  {
   "id": "en-06",
   "idioma": "en",
   "termo": "bruise",
   "frase": "She woke up with a huge bruise on her knee and no memory of how it got there."
  },
  {
   "id": "en-07",
   "idioma": "en",
   "termo": "puddle",
   "frase": "The kids jumped into every puddle on the way to school."
  },
  {
   "id": "en-08",
   "idioma": "en",
   "termo": "scaffolding",
   "frase": "They put up scaffolding around the church to repair the roof."
  },
  {
   "id": "en-10",
   "idioma": "en",
   "termo": "doorknob",
   "frase": "The doorknob came off in my hand and I was stuck in the bathroom."
  },
  {
   "id": "en-12",
   "idioma": "en",
   "termo": "reluctant",
   "frase": "I was reluctant to sign anything before reading the whole contract."
  },
  {
   "id": "en-13",
   "idioma": "en",
   "termo": "nostalgia",
   "frase": "That song fills me with nostalgia for summers at my grandmother's house."
  },
  {
   "id": "en-14",
   "idioma": "en",
   "termo": "leverage",
   "frase": "Without a second offer, you have no leverage in the negotiation."
  },
  {
   "id": "en-15",
   "idioma": "en",
   "termo": "awkward",
   "frase": "There was an awkward silence after he mentioned the divorce."
  },
  {
   "id": "en-16",
   "idioma": "en",
   "termo": "resent",
   "frase": "She resents being treated like the baby of the family."
  },
  {
   "id": "en-17",
   "idioma": "en",
   "termo": "hindsight",
   "frase": "In hindsight, quitting my job in the middle of winter wasn't very smart."
  },
  {
   "id": "en-18",
   "idioma": "en",
   "termo": "fairness",
   "frase": "The children care more about fairness than about the size of the cake."
  },
  {
   "id": "en-20",
   "idioma": "en",
   "termo": "bleak",
   "frase": "The forecast for the local economy looks pretty bleak."
  },
  {
   "id": "en-21",
   "idioma": "en",
   "termo": "give up",
   "frase": "Don't give up now, you're closer than you think."
  },
  {
   "id": "en-22",
   "idioma": "en",
   "termo": "look forward to",
   "frase": "I'm really looking forward to seeing you at the weekend."
  },
  {
   "id": "en-23",
   "idioma": "en",
   "termo": "a piece of cake",
   "frase": "Don't worry about the exam, it'll be a piece of cake."
  },
  {
   "id": "en-25",
   "idioma": "en",
   "termo": "run out of",
   "frase": "We ran out of milk, so I had my coffee black."
  },
  {
   "id": "en-26",
   "idioma": "en",
   "termo": "call it a day",
   "frase": "It's almost midnight, let's call it a day."
  },
  {
   "id": "en-27",
   "idioma": "en",
   "termo": "under the weather",
   "frase": "I'm feeling a bit under the weather, so I'll stay home today."
  },
  {
   "id": "en-28",
   "idioma": "en",
   "termo": "to figure out",
   "frase": "It took me an hour to figure out how the new printer works."
  },
  {
   "id": "en-29",
   "idioma": "en",
   "termo": "the last straw",
   "frase": "When he forgot her birthday again, that was the last straw."
  },
  {
   "id": "en-30",
   "idioma": "en",
   "termo": "put off",
   "frase": "Stop putting off the dentist, your tooth won't fix itself."
  },
  {
   "id": "ru-01",
   "idioma": "ru",
   "termo": "сковорода",
   "frase": "Поставь сковороду на огонь и налей немного масла."
  },
  {
   "id": "ru-03",
   "idioma": "ru",
   "termo": "ёжик",
   "frase": "Ночью в саду мы видели маленького ёжика."
  },
  {
   "id": "ru-05",
   "idioma": "ru",
   "termo": "лопата",
   "frase": "Дед взял лопату и пошёл копать картошку."
  },
  {
   "id": "ru-06",
   "idioma": "ru",
   "termo": "чинить",
   "frase": "Папа всё воскресенье чинил старый велосипед."
  },
  {
   "id": "ru-07",
   "idioma": "ru",
   "termo": "зонтик",
   "frase": "Я опять забыл зонтик в автобусе."
  },
  {
   "id": "ru-09",
   "idioma": "ru",
   "termo": "совесть",
   "frase": "У тебя вообще есть совесть?"
  },
  {
   "id": "ru-10",
   "idioma": "ru",
   "termo": "надежда",
   "frase": "Надежда умирает последней."
  },
  {
   "id": "ru-12",
   "idioma": "ru",
   "termo": "обида",
   "frase": "Он долго не мог забыть обиду."
  },
  {
   "id": "ru-13",
   "idioma": "ru",
   "termo": "уверенно",
   "frase": "Она говорила спокойно и уверенно, хотя очень волновалась."
  },
  {
   "id": "ru-14",
   "idioma": "ru",
   "termo": "справедливость",
   "frase": "Дети больше всего ценят справедливость."
  },
  {
   "id": "ru-15",
   "idioma": "ru",
   "termo": "вешать нос",
   "frase": "Не вешай нос, всё ещё получится!"
  },
  {
   "id": "ru-16",
   "idioma": "ru",
   "termo": "бить баклуши",
   "frase": "Хватит бить баклуши, помоги мне с уборкой."
  },
  {
   "id": "ru-18",
   "idioma": "ru",
   "termo": "водить за нос",
   "frase": "Он месяц водил нас за нос, а потом исчез."
  },
  {
   "id": "ru-19",
   "idioma": "ru",
   "termo": "в двух шагах",
   "frase": "Метро в двух шагах от гостиницы."
  },
  {
   "id": "ru-20",
   "idioma": "ru",
   "termo": "руки не доходят",
   "frase": "Давно хочу разобрать шкаф, но всё руки не доходят."
  }
 ],
 "pares": [
  {
   "id": "ru-10|gpt25-flare-low-molde",
   "cartao": "ru-10",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/c742f0c2185de54d.webp",
   "direita": "imagens/717603699db28312.webp"
  },
  {
   "id": "ru-16|gpt25-flare-low-molde",
   "cartao": "ru-16",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/b790bb4f99a4ee66.webp",
   "direita": "imagens/a7cda2445a4a7c66.webp"
  },
  {
   "id": "en-12|gpt25-flare-low+cena",
   "cartao": "en-12",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/071d2d934c1e880c.webp",
   "direita": "imagens/c5d6ca6d81caaf68.webp"
  },
  {
   "id": "en-16|flux2-klein-9b-512+cena",
   "cartao": "en-16",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/81df3a13b5d5f646.webp",
   "direita": "imagens/3bc9676f62b1ddaf.webp"
  },
  {
   "id": "en-28|gpt25-flare-low+cena",
   "cartao": "en-28",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/ff215b228835939c.webp",
   "direita": "imagens/dbb81f5fe1166e47.webp"
  },
  {
   "id": "en-25|gpt25-flare-low+cena",
   "cartao": "en-25",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/4ca836efe6000bf4.webp",
   "direita": "imagens/8042f3d736a36eab.webp"
  },
  {
   "id": "en-01|gpt25-flare-low-molde",
   "cartao": "en-01",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/1f29fc446d27d253.webp",
   "direita": "imagens/dc5acc41f6be6186.webp"
  },
  {
   "id": "ru-10|flux2-klein-4b-512+cena",
   "cartao": "ru-10",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/0c1fcc1fdb9566be.webp",
   "direita": "imagens/c742f0c2185de54d.webp"
  },
  {
   "id": "en-04|gpt25-flare-low+cena",
   "cartao": "en-04",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/dea53e00de25d2e3.webp",
   "direita": "imagens/97daa6f7a27ce231.webp"
  },
  {
   "id": "en-01|gpt25-flare-low+cena",
   "cartao": "en-01",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/b19a8ba684724522.webp",
   "direita": "imagens/1f29fc446d27d253.webp"
  },
  {
   "id": "ru-19|flux2-klein-4b-512+cena",
   "cartao": "ru-19",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/d3ed784919fbc168.webp",
   "direita": "imagens/895d36b9affc2a6b.webp"
  },
  {
   "id": "en-10|flux2-klein-9b-512+cena",
   "cartao": "en-10",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/a78456444796b541.webp",
   "direita": "imagens/9decc00b7223f21f.webp"
  },
  {
   "id": "ru-14|flux2-klein-4b-512+cena",
   "cartao": "ru-14",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/166003131b6654b1.webp",
   "direita": "imagens/d56553976ff77564.webp"
  },
  {
   "id": "ru-20|flux2-klein-4b-512+cena",
   "cartao": "ru-20",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/c2753d2978d7cf50.webp",
   "direita": "imagens/96eded8d2f48cd31.webp"
  },
  {
   "id": "en-26|flux2-klein-9b-512+cena",
   "cartao": "en-26",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/ca38f354effa8d3b.webp",
   "direita": "imagens/9b2411e23be04e67.webp"
  },
  {
   "id": "en-22|flux2-klein-9b-512+cena",
   "cartao": "en-22",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/cfbd8fe5706872df.webp",
   "direita": "imagens/f4f0b0e8fcf8f1ff.webp"
  },
  {
   "id": "ru-01|hoje-de-novo",
   "cartao": "ru-01",
   "idioma": "ru",
   "candidato": "hoje-de-novo",
   "tipo": "controle",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/4f7d0ee310a2daa9.webp",
   "direita": "imagens/679809082643ef19.webp"
  },
  {
   "id": "en-12|gpt25-flare-low-molde",
   "cartao": "en-12",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/a1921e0b01b7a4e0.webp",
   "direita": "imagens/071d2d934c1e880c.webp"
  },
  {
   "id": "ru-06|flux2-klein-4b-512+cena",
   "cartao": "ru-06",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/096a3db9044e52ac.webp",
   "direita": "imagens/b12ae04875bc6710.webp"
  },
  {
   "id": "ru-13|gpt25-flare-low-molde",
   "cartao": "ru-13",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/c94a7c9b3387d900.webp",
   "direita": "imagens/170a4f307b8c4a1f.webp"
  },
  {
   "id": "ru-05|gpt25-flare-low-molde",
   "cartao": "ru-05",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/678a0688ed4d2750.webp",
   "direita": "imagens/a562470082f30d62.webp"
  },
  {
   "id": "en-16|hoje-de-novo",
   "cartao": "en-16",
   "idioma": "en",
   "candidato": "hoje-de-novo",
   "tipo": "controle",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/77b852a9418e7e84.webp",
   "direita": "imagens/3bc9676f62b1ddaf.webp"
  },
  {
   "id": "en-20|gpt25-flare-low+cena",
   "cartao": "en-20",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/af78889a20d7f41e.webp",
   "direita": "imagens/41f69252349aaf2d.webp"
  },
  {
   "id": "ru-13|flux2-klein-4b-512+cena",
   "cartao": "ru-13",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/170a4f307b8c4a1f.webp",
   "direita": "imagens/e10718d8b5b0ad3d.webp"
  },
  {
   "id": "en-23|hoje-de-novo",
   "cartao": "en-23",
   "idioma": "en",
   "candidato": "hoje-de-novo",
   "tipo": "controle",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/e96f7c3b487bdcde.webp",
   "direita": "imagens/a0e2aea682283b24.webp"
  },
  {
   "id": "ru-01|gpt25-flare-low-molde",
   "cartao": "ru-01",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/679809082643ef19.webp",
   "direita": "imagens/fb94fbbbd2ba1341.webp"
  },
  {
   "id": "ru-06|gpt25-flare-low-molde",
   "cartao": "ru-06",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/61124f6f1d6c43e5.webp",
   "direita": "imagens/b12ae04875bc6710.webp"
  },
  {
   "id": "en-14|flux2-klein-9b-512+cena",
   "cartao": "en-14",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/2dd2585650199188.webp",
   "direita": "imagens/0058647bbdced6f0.webp"
  },
  {
   "id": "ru-20|gpt25-flare-low-molde",
   "cartao": "ru-20",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/c2753d2978d7cf50.webp",
   "direita": "imagens/eea73ad25edb7fe4.webp"
  },
  {
   "id": "en-13|gpt25-flare-low+cena",
   "cartao": "en-13",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/cfc7427fb5f80eec.webp",
   "direita": "imagens/f43f2ddb8e8cc9ec.webp"
  },
  {
   "id": "en-06|flux2-klein-9b-512+cena",
   "cartao": "en-06",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/35107a5acc850b78.webp",
   "direita": "imagens/51437bc56cce64e5.webp"
  },
  {
   "id": "ru-03|gpt25-flare-low-molde",
   "cartao": "ru-03",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/61f111349698b539.webp",
   "direita": "imagens/b84be3be3d619255.webp"
  },
  {
   "id": "en-07|gpt25-flare-low+cena",
   "cartao": "en-07",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/4485106cc47ac2c6.webp",
   "direita": "imagens/eded6c4cca3d1b55.webp"
  },
  {
   "id": "en-04|gpt25-flare-low-molde",
   "cartao": "en-04",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/ddcb79b03827fedf.webp",
   "direita": "imagens/dea53e00de25d2e3.webp"
  },
  {
   "id": "ru-16|flux2-klein-4b-512+cena",
   "cartao": "ru-16",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/25232d9e2ce98c7e.webp",
   "direita": "imagens/b790bb4f99a4ee66.webp"
  },
  {
   "id": "en-05|flux2-klein-9b-512+cena",
   "cartao": "en-05",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/64c44d8217cae8b3.webp",
   "direita": "imagens/6ecc2dd9180f4b0c.webp"
  },
  {
   "id": "en-28|gpt25-flare-low-molde",
   "cartao": "en-28",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/638f94c745cbbae2.webp",
   "direita": "imagens/dbb81f5fe1166e47.webp"
  },
  {
   "id": "ru-09|flux2-klein-4b-512+cena",
   "cartao": "ru-09",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/ca24f9194ce706fe.webp",
   "direita": "imagens/547c7a18218b5ba7.webp"
  },
  {
   "id": "en-30|gpt25-flare-low-molde",
   "cartao": "en-30",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/8e3d93fe660245db.webp",
   "direita": "imagens/82b9c9ca8c07e9a8.webp"
  },
  {
   "id": "en-20|gpt25-flare-low-molde",
   "cartao": "en-20",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/41f69252349aaf2d.webp",
   "direita": "imagens/0ad21ab2634d62f1.webp"
  },
  {
   "id": "en-29|flux2-klein-9b-512+cena",
   "cartao": "en-29",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/e584c4c4e3be756c.webp",
   "direita": "imagens/9db863c0b1fd2c08.webp"
  },
  {
   "id": "en-07|gpt25-flare-low-molde",
   "cartao": "en-07",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/346fcb559c7e9d8b.webp",
   "direita": "imagens/eded6c4cca3d1b55.webp"
  },
  {
   "id": "en-02|flux2-klein-9b-512+cena",
   "cartao": "en-02",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/589683c581f7d286.webp",
   "direita": "imagens/f3610b6bbe46e5e1.webp"
  },
  {
   "id": "ru-12|hoje-de-novo",
   "cartao": "ru-12",
   "idioma": "ru",
   "candidato": "hoje-de-novo",
   "tipo": "controle",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/3fb4314e2b3d5d8e.webp",
   "direita": "imagens/1ecb34c4356bc57b.webp"
  },
  {
   "id": "en-27|gpt25-flare-low-molde",
   "cartao": "en-27",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/670777df337bd61f.webp",
   "direita": "imagens/b729540f3db50c01.webp"
  },
  {
   "id": "en-15|flux2-klein-9b-512+cena",
   "cartao": "en-15",
   "idioma": "en",
   "candidato": "flux2-klein-9b-512+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/b519afc1d6a8efe6.webp",
   "direita": "imagens/cdc33a798747b430.webp"
  },
  {
   "id": "ru-18|gpt25-flare-low-molde",
   "cartao": "ru-18",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/9ae9c7fafd6e5050.webp",
   "direita": "imagens/799a0aa5d37a53da.webp"
  },
  {
   "id": "ru-09|gpt25-flare-low-molde",
   "cartao": "ru-09",
   "idioma": "ru",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/77eb4abad6e9d882.webp",
   "direita": "imagens/ca24f9194ce706fe.webp"
  },
  {
   "id": "en-30|gpt25-flare-low+cena",
   "cartao": "en-30",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/a62020770aa56341.webp",
   "direita": "imagens/82b9c9ca8c07e9a8.webp"
  },
  {
   "id": "en-25|gpt25-flare-low-molde",
   "cartao": "en-25",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/8042f3d736a36eab.webp",
   "direita": "imagens/83f6cf998015c739.webp"
  },
  {
   "id": "en-13|gpt25-flare-low-molde",
   "cartao": "en-13",
   "idioma": "en",
   "candidato": "gpt25-flare-low-molde",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/f090882f99d3a176.webp",
   "direita": "imagens/cfc7427fb5f80eec.webp"
  },
  {
   "id": "ru-07|flux2-klein-4b-512+cena",
   "cartao": "ru-07",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/f54d7974a96dec35.webp",
   "direita": "imagens/cac8af54570f92ff.webp"
  },
  {
   "id": "ru-15|flux2-klein-4b-512+cena",
   "cartao": "ru-15",
   "idioma": "ru",
   "candidato": "flux2-klein-4b-512+cena",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "contra": "hoje",
   "esquerda": "imagens/98679ad16e20b3b5.webp",
   "direita": "imagens/c6b4af5f1046bb05.webp"
  },
  {
   "id": "en-27|gpt25-flare-low+cena",
   "cartao": "en-27",
   "idioma": "en",
   "candidato": "gpt25-flare-low+cena",
   "tipo": "finalista",
   "candidato_na": "direita",
   "contra": "hoje",
   "esquerda": "imagens/670777df337bd61f.webp",
   "direita": "imagens/00ac77d550807125.webp"
  }
 ]
};
