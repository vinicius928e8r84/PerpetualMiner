// @generated por gerar.py (DO NOT EDIT): python3 gerar.py refaz este arquivo.
window.BENCHMARK = {
 "estado": "real",
 "decisoes": "Segue a régua de #1041, o conjunto de teste de #1036 e as contas e o teto de #1042",
 "gerado_em": "2026-12-15 02:44 UTC",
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
 "cartoes_no_conjunto": 1,
 "idiomas": [
  "en"
 ],
 "juiz": {
  "modelo": "anthropic/claude-opus-5.5",
  "pares": 1,
  "falhas": 0,
  "gasto": 0.012872
 },
 "por_idioma": {
  "en": {
   "finalistas": [],
   "escolhidos_por": "sem_juiz",
   "na_fila": []
  }
 },
 "gasto": 0.475701,
 "modelos": [
  {
   "id": "hoje",
   "nome": "gpt-image-2.5-flare (hoje, sem quality)",
   "conta": "openrouter",
   "usd_por_imagem": 0.01317,
   "nota": null,
   "ligado": true,
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.0937,
   "usd_medido": true,
   "segundos": 32.14,
   "gasto": 0.0937,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.0937,
   "usd_medido": true,
   "segundos": 35.2,
   "gasto": 0.0937,
   "papel": "controle",
   "finalista_em": [],
   "juiz": null
  },
  {
   "id": "gpt25-flare-low",
   "nome": "gpt-image-2.5-flare quality low",
   "conta": "openrouter",
   "usd_por_imagem": 0.0059,
   "nota": null,
   "ligado": true,
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.00592,
   "usd_medido": true,
   "segundos": 8.87,
   "gasto": 0.00592,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.014,
   "usd_medido": true,
   "segundos": 7.41,
   "gasto": 0.014,
   "papel": "candidato",
   "finalista_em": [],
   "juiz": {
    "en": {
     "julgados": 1,
     "ganha": 0,
     "empata": 0,
     "perde": 1,
     "erros_graves": 0,
     "taxa": 0.0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.042001,
   "usd_medido": true,
   "segundos": 7.16,
   "gasto": 0.042001,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.020508,
   "usd_medido": true,
   "segundos": 15.04,
   "gasto": 0.020508,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.063,
   "usd_medido": true,
   "segundos": 40.51,
   "gasto": 0.063,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
    }
   }
  },
  {
   "id": "ernie-image",
   "nome": "ERNIE Image",
   "conta": "fal",
   "usd_por_imagem": 0.031,
   "nota": null,
   "ligado": true,
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
    }
   }
  },
  {
   "id": "ernie-image-turbo",
   "nome": "ERNIE Image Turbo",
   "conta": "fal",
   "usd_por_imagem": 0.0105,
   "nota": null,
   "ligado": true,
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
    }
   }
  },
  {
   "id": "hidream-o1",
   "nome": "HiDream O1 Image",
   "conta": "fal",
   "usd_por_imagem": 0.0105,
   "nota": null,
   "ligado": true,
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
    }
   }
  },
  {
   "id": "hidream-o1-dev",
   "nome": "HiDream O1 Image dev",
   "conta": "fal",
   "usd_por_imagem": 0.0052,
   "nota": null,
   "ligado": true,
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
    }
   }
  },
  {
   "id": "moss-image",
   "nome": "MOSS Image",
   "conta": "fal",
   "usd_por_imagem": 0.052,
   "nota": null,
   "ligado": true,
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.04,
   "usd_medido": true,
   "segundos": 18.11,
   "gasto": 0.04,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.042,
   "usd_medido": true,
   "segundos": 48.6,
   "gasto": 0.042,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.008,
   "usd_medido": true,
   "segundos": 14.8,
   "gasto": 0.008,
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
   "imagens": 0,
   "falhas": 0,
   "usd_medio": null,
   "usd_medido": false,
   "segundos": null,
   "gasto": 0,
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
   "imagens": 1,
   "falhas": 0,
   "usd_medio": 0.04,
   "usd_medido": true,
   "segundos": 18.03,
   "gasto": 0.04,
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
  }
 ]
};
