#!/bin/bash
# baixa com retomada até completar
url=$1; out=$2
for i in $(seq 1 200); do curl -sSL -C - -o "$out" "$url" && break; sleep 2; done
