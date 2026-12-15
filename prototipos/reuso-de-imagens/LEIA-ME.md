# Como refazer a simulação do reuso de imagens (#1139)

Branch `prototype/reuso-de-imagens`, descartável (não vai para a main). A pesquisa que usa estes scripts está em `docs/pesquisas/reuso-de-imagens.md`, na branch `research/reuso-de-imagens`.

Só dados públicos; nenhum dado do dono, nenhuma API paga. Os scripts leem e gravam por caminho relativo: monte uma pasta de trabalho com esta pasta copiada como `src/` e rode **de dentro da pasta de trabalho**.

```
mkdir trabalho && cd trabalho && mkdir dados res && cp -r <repo>/prototipos/reuso-de-imagens src
python3 -m venv venv && ./venv/bin/pip install nltk numpy pymorphy3
```

Os dados baixados são arquivos de terceiros: ficam só em `dados/`, nunca dentro de `src/`.

1. **Baixar** (com retomada, `src/baixa.sh <url> <arquivo>`):
   - lista de frequência, FrequencyWords (Hermit Dave, OpenSubtitles 2018, CC BY-SA 4.0): `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/{en,ru}/{en,ru}_50k.txt` para `dados/{en,ru}_50k.txt`;
   - Wiktionary extraído pelo kaikki.org: `https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl` (3,4 GB) e `.../Russian/kaikki.org-dictionary-Russian.jsonl` (0,9 GB) para `dados/kaikki-{en,ru}.jsonl`;
   - legendas, OPUS OpenSubtitles v2018 (monolíngue): `https://object.pouta.csc.fi/OPUS-OpenSubtitles/v2018/mono/{en,ru}.txt.gz`; só os primeiros ~150 MB comprimidos bastam (`head -c`), descomprimidos para `dados/opus-{en,ru}.txt`;
   - WordNet e SemCor do NLTK: `https://raw.githubusercontent.com/nltk/nltk_data/gh-pages/packages/corpora/{wordnet,semcor}.zip`, descompactados em `dados/nltk/corpora/`;
   - o conjunto de teste da #1036, `docs/pesquisas/conjunto-de-teste/frases.json` (branch `research/custo-medido`), copiado para `dados/frases1036.json`.
2. **Preparar:** `kaikki_lexico.py <en|ru> dados/kaikki-<l>.jsonl dados/lexico-<l>.json`; `semcor_conta.py` e `semcor_forma.py` (a forma da distribuição de uso entre sentidos, medida à mão no SemCor); `corpus.py <l> 8000` (episódios de 600 linhas, com as palavras e expressões que cada frase permite minerar); `classes.py <l>` (concreto ou abstrato pelo WordNet); `testelemas.py`.
3. **Simular:** `sim.py <idioma> <pessoas> <Cartões por pessoa> <semente> '<opções json>'`, por exemplo `./venv/bin/python src/sim.py en 10000 120 1 '{"cauda":true,"tag":"cauda"}'`. Grava `res/<idioma>-N<pessoas>-M<Cartões>-s<semente>-<tag>.json`. `fila.sh` lista as execuções do documento e `roda.py` as roda 3 a 3 (a de 100 mil pessoas pede uns 5 GB de memória cada uma).
4. **Tabelas:** `relatorio.py x` (reuso, colisão, sementes, sensibilidade), `teste1036.py`, `fixo.py` (custo fixo), `custo.py` (quanto o banco precisa atender).
