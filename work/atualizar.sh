#!/bin/bash
# Baixa os dados novos, refaz app/ e só mantém o resultado se passar na verificação. Rode na pasta que contém app/ e work/.
set -eo pipefail
PY=${PY:-python3}
rm -rf anterior; cp -r app anterior
$PY work/baixar.py | grep -v '^tra_\|^ctba\|^{'
$PY -I work/build.py
if $PY -I work/verifica.py app anterior; then rm -rf anterior; else rm -rf app; mv anterior app; echo "Mantive os dados anteriores"; exit 1; fi
