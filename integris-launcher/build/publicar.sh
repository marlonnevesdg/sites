#!/bin/bash
# Publica os instaladores de um sistema em Releases (integris-launcher-ultima), trocando só os desse sistema.
# uso (no CI): bash build/publicar.sh windows|mac <arquivos...>
set -e
SO="$1"; shift
TAG=integris-launcher-ultima
gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --prerelease --target "$GITHUB_SHA" \
  --title "Integris Launcher (última versão)" --notes "Windows: Integris-Launcher-Instalar-….exe. Mac: Integris-Launcher-…-mac.dmg. Cada sistema é trocado quando o CI dele termina." || gh release view "$TAG" >/dev/null # o outro sistema pode ter criado ao mesmo tempo
for a in $(gh release view "$TAG" --json assets --jq '.assets[].name'); do
  case "$SO:$a" in
    windows:Integris-Launcher-Instalar-*|windows:*-win-*) gh release delete-asset "$TAG" "$a" --yes ;;
    mac:*-mac.dmg|mac:*-mac.zip) gh release delete-asset "$TAG" "$a" --yes ;;
  esac
done
gh release upload "$TAG" "$@" --clobber
echo "Publicado ($SO): $*"
