#!/bin/bash
# Compila o integris-padrao (Intel e Apple Silicon) para o Resources do Integris Launcher. Só no Mac.
set -e
cd "$(dirname "$0")"
if [ "$(uname)" != "Darwin" ]; then echo "integris-padrao: só compila no Mac"; exit 0; fi
clang -fobjc-arc -O2 -mmacosx-version-min=10.15 -arch arm64 -arch x86_64 \
  -framework AppKit -framework CoreServices -weak_framework UniformTypeIdentifiers \
  -o integris-padrao padrao.m
codesign --force -s - integris-padrao
lipo -archs integris-padrao
echo "integris-padrao compilado"
