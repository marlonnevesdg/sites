#!/bin/bash
# Monta um servidor de teste dos Painéis (pasta temporária imitando ~/domains/life-dev.online) e liga o php -S.
# uso: bash montar.sh <pasta> [porta]   → public_html/app_painel = cópia do repositório + imitações do _comum.php e do dados.php
set -e
DEST="$1"; PORTA="${2:-8790}"
AQUI="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$AQUI/../.." && pwd)"
mkdir -p "$DEST/public_html/inicio" "$DEST/painel-dados" "$DEST/integris-dados" "$DEST/public_html/baixar"
rm -rf "$DEST/public_html/app_painel"; cp -r "$REPO/app_painel" "$DEST/public_html/app_painel"
cp "$AQUI/imitacao/_comum.php" "$DEST/public_html/inicio/_comum.php"
for f in dados token controle; do cp "$AQUI/imitacao/$f.php" "$DEST/public_html/app_painel/api/$f.php"; done
[ -d "$REPO/inicio" ] && cp -r "$REPO/inicio/." "$DEST/public_html/inicio/" || true
[ -f "$AQUI/dados/rascunho.json" ] && [ ! -f "$DEST/painel-dados/rascunho.json" ] && cp "$AQUI/dados/"*.json "$DEST/painel-dados/" || true
echo "pronto: $DEST (porta $PORTA)"
