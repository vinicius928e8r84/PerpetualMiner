// @generated por gerar.py (DO NOT EDIT): python3 gerar.py refaz este arquivo.
window.BENCHMARK = {
 "estado": "real",
 "decisoes": "Segue a régua de #1041, o conjunto de teste de #1036 e as contas e o teto de #1042",
 "gerado_em": "2026-12-15 03:56 UTC",
 "cambio_brl_por_usd": 5.71,
 "regua": {
  "sobre": "#1041: 10 pares de imagem gerada para o dono, passa quem empata ou ganha em 80% sem erro grave. Cada Idioma passa sozinho: 5 pares por Idioma, contra o candidato mais barato que passou no juiz forte naquele Idioma. O ticket não diz quantos dos 10 pares de controle ficam com a imagem: 2 é escolha deste protótipo. minimo_de_julgados: com a triagem em 2 Cartões por Idioma, 2 de 2 não prova nada; o finalista precisa ter sido julgado em pelo menos 8 dos 9 Cartões do Idioma (triagem + finalistas; 1 falha tolerada). corte_calibrado: a #1041 diz só que o juiz forte 'corta o que perde'; os 80% eram leitura deste protótipo. A calibração (a imagem de hoje gerada de novo e julgada contra a primeira nos 18 Cartões) tirou 56% em en e 89% em ru: com 80% fixo o juiz cortaria a própria imagem de hoje em en. Com corte_calibrado, o corte do juiz em cada Idioma é o menor entre 80% e o que o controle tirou ali. O voto do dono continua 80% sem erro grave.",
  "minimo_empata_ou_ganha": 0.8,
  "pares_do_dono": 10,
  "pares_de_controle": 2,
  "finalistas_por_idioma": 1,
  "minimo_de_julgados": 8,
  "corte_calibrado": true,
  "reprovados_pelo_dono": {
   "en": [],
   "ru": []
  }
 },
 "cartoes_no_conjunto": 18,
 "idiomas": [
  "en",
  "ru"
 ],
 "juiz": {
  "modelo": "anthropic/claude-opus-5.5",
  "pares": 331,
  "falhas": 0,
  "gasto": 3.880976
 },
 "por_idioma": {
  "en": {
   "finalistas": [
    "gpt25-flare-low"
   ],
   "escolhidos_por": "juiz",
   "na_fila": [
    "gpt-image-2"
   ],
   "so_na_triagem": [],
   "corte": 0.5556
  },
  "ru": {
   "finalistas": [],
   "escolhidos_por": "juiz",
   "na_fila": [],
   "so_na_triagem": [
    "flux31-fast",
    "riverflow-25-fast",
    "nano-banana-2-lite",
    "nano-banana-1",
    "seedream-50-pro",
    "gpt26-sunburst"
   ],
   "corte": 0.8
  }
 },
 "gasto": 15.666157,
 "modelos": [
  {
   "id": "hoje",
   "nome": "gpt-image-2.5-flare (hoje, sem quality)",
   "conta": "openrouter",
   "usd_por_imagem": 0.01317,
   "nota": null,
   "ligado": true,
   "imagens": 18,
   "falhas": 0,
   "usd_medio": 0.057309,
   "usd_medido": true,
   "segundos": 24.09,
   "gasto": 1.03157,
   "papel": "linha_de_base",
   "finalista_em": [],
   "juiz": null
  },
  {
   "id": "hoje-de-novo",
   "nome": "gpt-image-2.5-flare, segunda geração (controle)",
   "conta": "openrouter",
   "usd_por_imagem": 0.01317,
   "nota": null,
   "ligado": true,
   "imagens": 18,
   "falhas": 0,
   "usd_medio": 0.057309,
   "usd_medido": true,
   "segundos": 24.46,
   "gasto": 1.03157,
   "papel": "controle",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 9,
     "ganha": 4,
     "empata": 1,
     "perde": 4,
     "erros_graves": 7,
     "taxa": 0.5556,
     "passou": true
    },
    "ru": {
     "julgados": 9,
     "ganha": 3,
     "empata": 5,
     "perde": 1,
     "erros_graves": 2,
     "taxa": 0.8889,
     "passou": true
    }
   }
  },
  {
   "id": "gpt25-flare-low",
   "nome": "gpt-image-2.5-flare quality low",
   "conta": "openrouter",
   "usd_por_imagem": 0.0059,
   "nota": null,
   "ligado": true,
   "imagens": 18,
   "falhas": 0,
   "usd_medio": 0.005956,
   "usd_medido": true,
   "segundos": 8.65,
   "gasto": 0.10721,
   "papel": "candidato",
   "finalista_em": [
    "en"
   ],
   "juiz": {
    "en": {
     "julgados": 9,
     "ganha": 4,
     "empata": 1,
     "perde": 4,
     "erros_graves": 7,
     "taxa": 0.5556,
     "passou": true
    },
    "ru": {
     "julgados": 9,
     "ganha": 3,
     "empata": 4,
     "perde": 2,
     "erros_graves": 3,
     "taxa": 0.7778,
     "passou": false
    }
   }
  },
  {
   "id": "gpt25-sunburst",
   "nome": "gpt-image-2.5-sunburst",
   "conta": "openrouter",
   "usd_por_imagem": 0.0132,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.062994,
   "usd_medido": true,
   "segundos": 36.7,
   "gasto": 0.251975,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "gpt26-flare",
   "nome": "gpt-image-2.6-flare",
   "conta": "openrouter",
   "usd_por_imagem": 0.0132,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.093729,
   "usd_medido": true,
   "segundos": 23.8,
   "gasto": 0.374915,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "gpt26-flare-low",
   "nome": "gpt-image-2.6-flare quality low",
   "conta": "openrouter",
   "usd_por_imagem": 0.0059,
   "nota": null,
   "ligado": true,
   "imagens": 11,
   "falhas": 0,
   "usd_medio": 0.024817,
   "usd_medido": true,
   "segundos": 5.63,
   "gasto": 0.27299,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 9,
     "ganha": 6,
     "empata": 1,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.7778,
     "passou": false
    }
   }
  },
  {
   "id": "gpt26-sunburst",
   "nome": "gpt-image-2.6-sunburst",
   "conta": "openrouter",
   "usd_por_imagem": 0.0132,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.062994,
   "usd_medido": true,
   "segundos": 38.77,
   "gasto": 0.251975,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 2,
     "perde": 0,
     "erros_graves": 1,
     "taxa": 1.0,
     "passou": true
    }
   }
  },
  {
   "id": "gpt-image-2",
   "nome": "gpt-image-2",
   "conta": "openrouter",
   "usd_por_imagem": 0.0132,
   "nota": null,
   "ligado": true,
   "imagens": 11,
   "falhas": 0,
   "usd_medio": 0.007528,
   "usd_medido": true,
   "segundos": 13.09,
   "gasto": 0.082805,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 9,
     "ganha": 4,
     "empata": 2,
     "perde": 3,
     "erros_graves": 6,
     "taxa": 0.6667,
     "passou": true
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "gpt54-image-2",
   "nome": "gpt-5.4-image-2",
   "conta": "openrouter",
   "usd_por_imagem": 0.02,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.010377,
   "usd_medido": true,
   "segundos": 13.49,
   "gasto": 0.04151,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "nano-banana-2",
   "nome": "Nano Banana 2 (Gemini 3.1 Flash Image)",
   "conta": "openrouter",
   "usd_por_imagem": 0.067,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.067204,
   "usd_medido": true,
   "segundos": 9.56,
   "gasto": 0.268815,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "nano-banana-3",
   "nome": "Nano Banana 3",
   "conta": "openrouter",
   "usd_por_imagem": 0.04,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.044629,
   "usd_medido": true,
   "segundos": 13.36,
   "gasto": 0.178515,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "nano-banana-21",
   "nome": "Nano Banana 2.1",
   "conta": "openrouter",
   "usd_por_imagem": 0.04,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.043948,
   "usd_medido": true,
   "segundos": 13.82,
   "gasto": 0.175792,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "nano-banana-2-lite",
   "nome": "Nano Banana 2 Lite (Gemini 3.1 Flash Lite Image)",
   "conta": "openrouter",
   "usd_por_imagem": 0.039,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.033602,
   "usd_medido": true,
   "segundos": 4.17,
   "gasto": 0.134408,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 1,
     "perde": 0,
     "erros_graves": 0,
     "taxa": 1.0,
     "passou": true
    }
   }
  },
  {
   "id": "nano-banana-1",
   "nome": "Nano Banana (Gemini 2.5 Flash Image)",
   "conta": "openrouter",
   "usd_por_imagem": 0.039,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.038737,
   "usd_medido": true,
   "segundos": 7.47,
   "gasto": 0.154947,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 1,
     "perde": 0,
     "erros_graves": 1,
     "taxa": 1.0,
     "passou": true
    }
   }
  },
  {
   "id": "flux3",
   "nome": "FLUX 3 Image",
   "conta": "openrouter",
   "usd_por_imagem": 0.048,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.048,
   "usd_medido": true,
   "segundos": 18.29,
   "gasto": 0.192,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "flux31-high",
   "nome": "FLUX 3.1 Image high",
   "conta": "openrouter",
   "usd_por_imagem": 0.015,
   "nota": null,
   "ligado": true,
   "imagens": 11,
   "falhas": 0,
   "usd_medio": 0.015,
   "usd_medido": true,
   "segundos": 4.99,
   "gasto": 0.165,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 9,
     "ganha": 5,
     "empata": 0,
     "perde": 4,
     "erros_graves": 0,
     "taxa": 0.5556,
     "passou": false
    }
   }
  },
  {
   "id": "flux31-low",
   "nome": "FLUX 3.1 Image low",
   "conta": "openrouter",
   "usd_por_imagem": 0.0075,
   "nota": null,
   "ligado": true,
   "imagens": 11,
   "falhas": 0,
   "usd_medio": 0.0075,
   "usd_medido": true,
   "segundos": 5.33,
   "gasto": 0.0825,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 9,
     "ganha": 3,
     "empata": 2,
     "perde": 4,
     "erros_graves": 1,
     "taxa": 0.5556,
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
   "imagens": 11,
   "falhas": 0,
   "usd_medio": 0.009,
   "usd_medido": true,
   "segundos": 5.79,
   "gasto": 0.099,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 9,
     "ganha": 5,
     "empata": 1,
     "perde": 3,
     "erros_graves": 2,
     "taxa": 0.6667,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-klein-4b-akash",
   "nome": "FLUX.2 [klein] 4B (OpenRouter, akashml)",
   "conta": "openrouter",
   "usd_por_imagem": 0.014,
   "nota": "a AkashML cobra US$ 0.014 por imagem (a linha de US$ 0.001 é por megapixel de entrada); medido no ensaio: US$ 0.014",
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.014,
   "usd_medido": true,
   "segundos": 4.01,
   "gasto": 0.056,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "seedream-55",
   "nome": "Seedream 5.5",
   "conta": "openrouter",
   "usd_por_imagem": 0.02,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.02,
   "usd_medido": true,
   "segundos": 11.43,
   "gasto": 0.08,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "seedream-50-pro",
   "nome": "Seedream 5.0 Pro",
   "conta": "openrouter",
   "usd_por_imagem": 0.045,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.045,
   "usd_medido": true,
   "segundos": 28.26,
   "gasto": 0.18,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 2,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": 1.0,
     "passou": true
    }
   }
  },
  {
   "id": "seedream-50-flash",
   "nome": "Seedream 5.0 Flash",
   "conta": "openrouter",
   "usd_por_imagem": 0.018,
   "nota": null,
   "ligado": true,
   "imagens": 11,
   "falhas": 0,
   "usd_medio": 0.018,
   "usd_medido": true,
   "segundos": 12.28,
   "gasto": 0.198,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 9,
     "ganha": 4,
     "empata": 1,
     "perde": 4,
     "erros_graves": 1,
     "taxa": 0.5556,
     "passou": false
    }
   }
  },
  {
   "id": "qwen-image-3-pro",
   "nome": "Qwen-Image 3 Pro",
   "conta": "openrouter",
   "usd_por_imagem": 0.04,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.04,
   "usd_medido": true,
   "segundos": 71.44,
   "gasto": 0.16,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "qwen-image-3",
   "nome": "Qwen-Image 3",
   "conta": "openrouter",
   "usd_por_imagem": 0.03,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.03,
   "usd_medido": true,
   "segundos": 62.62,
   "gasto": 0.12,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 2,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "qwen-image-21-turbo",
   "nome": "Qwen-Image 2.1 Turbo",
   "conta": "openrouter",
   "usd_por_imagem": 0.0184,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.0184,
   "usd_medido": true,
   "segundos": 13.62,
   "gasto": 0.0736,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "hy-image-35",
   "nome": "Hy-Image 3.5 preview",
   "conta": "openrouter",
   "usd_por_imagem": 0.0225,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.024,
   "usd_medido": true,
   "segundos": 15.65,
   "gasto": 0.096,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "mai-image-27",
   "nome": "MAI-Image-2.7",
   "conta": "openrouter",
   "usd_por_imagem": 0.05,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.034897,
   "usd_medido": true,
   "segundos": 25.45,
   "gasto": 0.139589,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "mai-image-27-flash",
   "nome": "MAI-Image-2.7 Flash",
   "conta": "openrouter",
   "usd_por_imagem": 0.015,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.010268,
   "usd_medido": true,
   "segundos": 11.53,
   "gasto": 0.041074,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "krea-2-medium-turbo",
   "nome": "Krea 2 Medium Turbo",
   "conta": "openrouter",
   "usd_por_imagem": 0.015,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.015,
   "usd_medido": true,
   "segundos": 19.08,
   "gasto": 0.06,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "recraft-41",
   "nome": "Recraft V4.1",
   "conta": "openrouter",
   "usd_por_imagem": 0.035,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.035,
   "usd_medido": true,
   "segundos": 4.77,
   "gasto": 0.14,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "recraft-41-flash-v2",
   "nome": "Recraft V4.1 Flash V2",
   "conta": "openrouter",
   "usd_por_imagem": 0.007,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.007,
   "usd_medido": true,
   "segundos": 2.21,
   "gasto": 0.028,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "riverflow-26-pro",
   "nome": "Riverflow V2.6 Pro",
   "conta": "openrouter",
   "usd_por_imagem": 0.13,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.074012,
   "usd_medido": true,
   "segundos": 41.45,
   "gasto": 0.296048,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "riverflow-25-fast",
   "nome": "Riverflow V2.5 Fast",
   "conta": "openrouter",
   "usd_por_imagem": 0.019,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.031518,
   "usd_medido": true,
   "segundos": 25.55,
   "gasto": 0.126071,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 2,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": 1.0,
     "passou": true
    }
   }
  },
  {
   "id": "nano-banana-pro",
   "nome": "Nano Banana Pro (Gemini 3 Pro Image)",
   "conta": "fal",
   "usd_por_imagem": 0.15,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.15,
   "usd_medido": true,
   "segundos": 15.69,
   "gasto": 0.6,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "nano-banana-lite",
   "nome": "Nano Banana Lite",
   "conta": "fal",
   "usd_por_imagem": 0.039,
   "nota": "a fal cobra US$ 1 por 'unit' sem dizer o que é a unit; 0.039 é o preço do mesmo modelo na OpenRouter, até o ensaio medir",
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.042003,
   "usd_medido": true,
   "segundos": 6.3,
   "gasto": 0.168011,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "flux31-fast",
   "nome": "FLUX 3.1 Image Fast",
   "conta": "fal",
   "usd_por_imagem": 0.015,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.015,
   "usd_medido": true,
   "segundos": 5.03,
   "gasto": 0.06,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 1,
     "perde": 0,
     "erros_graves": 0,
     "taxa": 1.0,
     "passou": true
    }
   }
  },
  {
   "id": "flux2-max",
   "nome": "FLUX.2 Max",
   "conta": "fal",
   "usd_por_imagem": 0.073,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.07007,
   "usd_medido": true,
   "segundos": 22.29,
   "gasto": 0.28028,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-pro",
   "nome": "FLUX.2 Pro",
   "conta": "fal",
   "usd_por_imagem": 0.031,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.03,
   "usd_medido": true,
   "segundos": 8.46,
   "gasto": 0.12,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-turbo",
   "nome": "FLUX.2 Turbo",
   "conta": "fal",
   "usd_por_imagem": 0.0084,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.008,
   "usd_medido": true,
   "segundos": 5.89,
   "gasto": 0.032,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-flash",
   "nome": "FLUX.2 Flash",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 4.15,
   "gasto": 0.02,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-klein-9b",
   "nome": "FLUX.2 [klein] 9B",
   "conta": "fal",
   "usd_por_imagem": 0.0063,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.006,
   "usd_medido": true,
   "segundos": 1.27,
   "gasto": 0.024,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-klein-4b",
   "nome": "FLUX.2 [klein] 4B (fal)",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": null,
   "ligado": true,
   "imagens": 11,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 1.11,
   "gasto": 0.055,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 9,
     "ganha": 4,
     "empata": 1,
     "perde": 4,
     "erros_graves": 3,
     "taxa": 0.5556,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-klein-4b-512",
   "nome": "FLUX.2 [klein] 4B a 512 px (fal)",
   "conta": "fal",
   "usd_por_imagem": 0.00125,
   "nota": "a mesma chamada do flux2-klein-4b com image_size square (512x512): a fal cobra por megapixel, então 1/4 do preço se ela não arredondar para cima. Combinação acrescentada depois da triagem, para ver se o finalista mais barato chega a 1/100 do custo de hoje.",
   "ligado": true,
   "imagens": 9,
   "falhas": 0,
   "usd_medio": 0.00125,
   "usd_medido": true,
   "segundos": 0.93,
   "gasto": 0.01125,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    },
    "ru": {
     "julgados": 9,
     "ganha": 2,
     "empata": 1,
     "perde": 6,
     "erros_graves": 3,
     "taxa": 0.3333,
     "passou": false
    }
   }
  },
  {
   "id": "flux2-klein-4b-molde",
   "nome": "FLUX.2 [klein] 4B com o prompt do Termo e da Frase (fal)",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": "a mesma chamada do flux2-klein-4b, mas o prompt é o MOLDE de chamadas.py (Termo + Frase) em vez do que o motor escreve: em inglês o motor responde 'Image: None' e a imagem sai de uma palavra só. Combinação acrescentada depois da triagem, só nos Cartões em inglês.",
   "ligado": true,
   "imagens": 9,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 1.02,
   "gasto": 0.045,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 9,
     "ganha": 1,
     "empata": 2,
     "perde": 6,
     "erros_graves": 8,
     "taxa": 0.3333,
     "passou": false
    },
    "ru": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    }
   }
  },
  {
   "id": "flux1-schnell",
   "nome": "FLUX.1 [schnell]",
   "conta": "fal",
   "usd_por_imagem": 0.0032,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.003,
   "usd_medido": true,
   "segundos": 1.38,
   "gasto": 0.012,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "z-image-turbo",
   "nome": "Z-Image-Turbo",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.005,
   "usd_medido": true,
   "segundos": 1.44,
   "gasto": 0.02,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "wan27-pro",
   "nome": "Wan 2.7 Pro",
   "conta": "fal",
   "usd_por_imagem": 0.075,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.075,
   "usd_medido": true,
   "segundos": 93.78,
   "gasto": 0.3,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "wan27",
   "nome": "Wan 2.7",
   "conta": "fal",
   "usd_por_imagem": 0.03,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.03,
   "usd_medido": true,
   "segundos": 51.55,
   "gasto": 0.18,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "hunyuan-image-3",
   "nome": "HunyuanImage 3.0",
   "conta": "fal",
   "usd_por_imagem": 0.105,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.1,
   "usd_medido": true,
   "segundos": 19.45,
   "gasto": 0.4,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "minimax-h3",
   "nome": "MiniMax H3 Image",
   "conta": "fal",
   "usd_por_imagem": 0.015,
   "nota": "cobrado por token: US$ 2.30/M de texto e US$ 3.80/M de imagem",
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.022067,
   "usd_medido": true,
   "segundos": 14.61,
   "gasto": 0.088269,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "minimax-h3-fast",
   "nome": "MiniMax H3 Image Highspeed",
   "conta": "fal",
   "usd_por_imagem": 0.015,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.036373,
   "usd_medido": true,
   "segundos": 3.32,
   "gasto": 0.145492,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "kling-v4",
   "nome": "Kling Image V4",
   "conta": "fal",
   "usd_por_imagem": 0.063,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.063,
   "usd_medido": true,
   "segundos": 47.17,
   "gasto": 0.252,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "kling-o3",
   "nome": "Kling Image O3",
   "conta": "fal",
   "usd_por_imagem": 0.028,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.028,
   "usd_medido": true,
   "segundos": 21.94,
   "gasto": 0.112,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "ernie-image",
   "nome": "ERNIE Image",
   "conta": "fal",
   "usd_por_imagem": 0.031,
   "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0",
   "ligado": false,
   "imagens": 0,
   "falhas": 2,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0.0,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    },
    "ru": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    }
   }
  },
  {
   "id": "ernie-image-turbo",
   "nome": "ERNIE Image Turbo",
   "conta": "fal",
   "usd_por_imagem": 0.0105,
   "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0",
   "ligado": false,
   "imagens": 0,
   "falhas": 2,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0.0,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    },
    "ru": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    }
   }
  },
  {
   "id": "hidream-o1",
   "nome": "HiDream O1 Image",
   "conta": "fal",
   "usd_por_imagem": 0.0105,
   "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0",
   "ligado": false,
   "imagens": 0,
   "falhas": 2,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0.0,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    },
    "ru": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    }
   }
  },
  {
   "id": "hidream-o1-dev",
   "nome": "HiDream O1 Image dev",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0",
   "ligado": false,
   "imagens": 0,
   "falhas": 2,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0.0,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    },
    "ru": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    }
   }
  },
  {
   "id": "moss-image",
   "nome": "MOSS Image",
   "conta": "fal",
   "usd_por_imagem": 0.052,
   "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0",
   "ligado": false,
   "imagens": 0,
   "falhas": 2,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0.0,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    },
    "ru": {
     "julgados": 0,
     "ganha": 0,
     "empata": 0,
     "perde": 0,
     "erros_graves": 0,
     "taxa": null,
     "passou": false
    }
   }
  },
  {
   "id": "grok-imagine-low",
   "nome": "Grok Imagine Image 2.0 low",
   "conta": "fal",
   "usd_por_imagem": 0.04,
   "nota": "página da fal: US$ 0.04 por imagem 1K low (a API diz US$ 0.01 por unit)",
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.04,
   "usd_medido": true,
   "segundos": 16.7,
   "gasto": 0.16,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "muse-image",
   "nome": "Meta Muse Image",
   "conta": "fal",
   "usd_por_imagem": 0.01,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.01,
   "usd_medido": true,
   "segundos": 14.1,
   "gasto": 0.04,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "krea-3",
   "nome": "Krea 3",
   "conta": "fal",
   "usd_por_imagem": 0.026,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.03,
   "usd_medido": true,
   "segundos": 3.92,
   "gasto": 0.12,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "luma-uni1",
   "nome": "Luma Uni-1",
   "conta": "fal",
   "usd_por_imagem": 0.042,
   "nota": "página da fal: US$ 0.042 por imagem (a API diz US$ 0.003 por imagem)",
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.042,
   "usd_medido": true,
   "segundos": 49.33,
   "gasto": 0.168,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "luma-uni1-max",
   "nome": "Luma Uni-1 Max",
   "conta": "fal",
   "usd_por_imagem": 0.042,
   "nota": "página da fal do Uni-1: US$ 0.042 por imagem; a do Max não foi lida",
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.102,
   "usd_medido": true,
   "segundos": 72.69,
   "gasto": 0.408,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "ideogram-46-medium",
   "nome": "Ideogram 4.6 medium",
   "conta": "fal",
   "usd_por_imagem": 0.06,
   "nota": "página da fal: medium US$ 0.06 até 2K",
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.06,
   "usd_medido": true,
   "segundos": 14.9,
   "gasto": 0.24,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "ideogram-46-very-low",
   "nome": "Ideogram 4.6 very low",
   "conta": "fal",
   "usd_por_imagem": 0.008,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.008,
   "usd_medido": true,
   "segundos": 14.04,
   "gasto": 0.032,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 2,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  },
  {
   "id": "recraft-41-pro",
   "nome": "Recraft V4.1 Pro",
   "conta": "fal",
   "usd_por_imagem": 0.21,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.21,
   "usd_medido": true,
   "segundos": 7.3,
   "gasto": 0.84,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 0,
     "taxa": 0.0,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 0,
     "perde": 2,
     "erros_graves": 1,
     "taxa": 0.0,
     "passou": false
    }
   }
  },
  {
   "id": "fibo-2",
   "nome": "Bria Fibo 2.0",
   "conta": "fal",
   "usd_por_imagem": 0.04,
   "nota": null,
   "ligado": true,
   "imagens": 4,
   "falhas": 0,
   "usd_medio": 0.04,
   "usd_medido": true,
   "segundos": 17.95,
   "gasto": 0.16,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 2,
     "ganha": 1,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.5,
     "passou": false
    },
    "ru": {
     "julgados": 2,
     "ganha": 0,
     "empata": 1,
     "perde": 1,
     "erros_graves": 1,
     "taxa": 0.5,
     "passou": false
    }
   }
  }
 ],
 "cartoes": [
  {
   "id": "en-15",
   "idioma": "en",
   "termo": "awkward",
   "frase": "There was an awkward silence after he mentioned the divorce."
  },
  {
   "id": "en-22",
   "idioma": "en",
   "termo": "look forward to",
   "frase": "I'm really looking forward to seeing you at the weekend."
  },
  {
   "id": "ru-14",
   "idioma": "ru",
   "termo": "справедливость",
   "frase": "Дети больше всего ценят справедливость."
  },
  {
   "id": "en-18",
   "idioma": "en",
   "termo": "fairness",
   "frase": "The children care more about fairness than about the size of the cake."
  },
  {
   "id": "en-29",
   "idioma": "en",
   "termo": "the last straw",
   "frase": "When he forgot her birthday again, that was the last straw."
  },
  {
   "id": "en-21",
   "idioma": "en",
   "termo": "give up",
   "frase": "Don't give up now, you're closer than you think."
  },
  {
   "id": "en-16",
   "idioma": "en",
   "termo": "resent",
   "frase": "She resents being treated like the baby of the family."
  }
 ],
 "pares": [
  {
   "id": "en-15|hoje-de-novo",
   "cartao": "en-15",
   "idioma": "en",
   "candidato": "hoje-de-novo",
   "tipo": "controle",
   "candidato_na": "direita",
   "esquerda": "imagens/aa8da2787027d034.webp",
   "direita": "imagens/4130b7f594fcec71.webp"
  },
  {
   "id": "en-18|gpt25-flare-low",
   "cartao": "en-18",
   "idioma": "en",
   "candidato": "gpt25-flare-low",
   "tipo": "finalista",
   "candidato_na": "direita",
   "esquerda": "imagens/cfd5cf18ae2952cd.webp",
   "direita": "imagens/b74d9f93dcbf201f.webp"
  },
  {
   "id": "en-16|gpt25-flare-low",
   "cartao": "en-16",
   "idioma": "en",
   "candidato": "gpt25-flare-low",
   "tipo": "finalista",
   "candidato_na": "direita",
   "esquerda": "imagens/c658c7e4cd79c3ad.webp",
   "direita": "imagens/d852e9f1615d48b1.webp"
  },
  {
   "id": "ru-14|hoje-de-novo",
   "cartao": "ru-14",
   "idioma": "ru",
   "candidato": "hoje-de-novo",
   "tipo": "controle",
   "candidato_na": "direita",
   "esquerda": "imagens/c13a9cc93b11ac81.webp",
   "direita": "imagens/e0d53fe32cbef6dc.webp"
  },
  {
   "id": "en-22|gpt25-flare-low",
   "cartao": "en-22",
   "idioma": "en",
   "candidato": "gpt25-flare-low",
   "tipo": "finalista",
   "candidato_na": "direita",
   "esquerda": "imagens/1144fcb6d07fc3ec.webp",
   "direita": "imagens/1403b08fdcf6669c.webp"
  },
  {
   "id": "en-21|gpt25-flare-low",
   "cartao": "en-21",
   "idioma": "en",
   "candidato": "gpt25-flare-low",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "esquerda": "imagens/bef94e1b1c8dace8.webp",
   "direita": "imagens/db53e842e2aa0e93.webp"
  },
  {
   "id": "en-29|gpt25-flare-low",
   "cartao": "en-29",
   "idioma": "en",
   "candidato": "gpt25-flare-low",
   "tipo": "finalista",
   "candidato_na": "esquerda",
   "esquerda": "imagens/6e356041dc378f48.webp",
   "direita": "imagens/5dfa31fd8345a416.webp"
  }
 ]
};
