#!/bin/bash
# lista de execuções: idioma N M semente json
cd .
jobs=()
for N in 100 1000 10000; do for l in en ru; do
  echo "$l $N 120 1 {\"tag\":\"base\"}"
  echo "$l $N 120 1 {\"cauda\":true,\"tag\":\"cauda\"}"
done; done
for l in en ru; do for s in 2 3; do
  echo "$l 10000 120 $s {\"tag\":\"base\"}"
  echo "$l 10000 120 $s {\"cauda\":true,\"tag\":\"cauda\"}"
done; done
for l in en ru; do
  echo "$l 10000 30 1 {\"cauda\":true,\"tag\":\"sens-M30\"}"
  echo "$l 10000 500 1 {\"cauda\":true,\"tag\":\"sens-M500\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"zipf\":0,\"tag\":\"sens-zipf0\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"zipf\":1.2,\"tag\":\"sens-zipf1.2\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"pool\":500,\"tag\":\"sens-pool500\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"pool\":2000,\"tag\":\"sens-pool2000\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"p_expr\":0.3,\"tag\":\"sens-expr30\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"sentidos\":\"uniforme\",\"tag\":\"sens-sent-uniforme\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"sentidos\":\"concentrado\",\"tag\":\"sens-sent-concentrado\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"mix\":[0.2,0.4,0.4],\"tag\":\"sens-mix-avancado\"}"
  echo "$l 10000 120 1 {\"cauda\":true,\"mix\":[1,0,0],\"tag\":\"sens-so-iniciante\"}"
done
for l in en ru; do
  echo "$l 100000 120 1 {\"tag\":\"base\"}"
  echo "$l 100000 120 1 {\"cauda\":true,\"tag\":\"cauda\"}"
done
