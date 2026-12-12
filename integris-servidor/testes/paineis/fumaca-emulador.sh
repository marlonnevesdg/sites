#!/bin/bash
# Teste de fumaça no emulador (roda dentro do android-emulator-runner, no GitHub Actions).
# Instala as versões de teste dos dois apps, pareia cada um com o código criado pelo servidor-ci.sh,
# espera sincronizar, tira foto da tela; depois corta a internet e abre de novo (tem que abrir sem internet).
# uso: bash fumaca-emulador.sh <pasta dos apks> <pasta do servidor>
set -u
APKS="$1"; SRV="$2"
ATIVIDADE=online.lifedev.paineis.MainActivity
adb install -r "$APKS/paineis-tv-teste.apk"
adb install -r "$APKS/paineis-celular-teste.apk"
adb logcat -c
for t in tv celular; do
  P=online.lifedev.paineis.$t.teste
  echo "== $t: pareando com o código $(cat "$SRV/codigo-$t")"
  adb shell am start -W -n "$P/$ATIVIDADE" --es codigo "$(cat "$SRV/codigo-$t")"
  sleep 50
  adb exec-out screencap -p > "$SRV/tela-$t.png"
  adb shell am force-stop "$P"
done
echo "== sem internet: os dois abrem com o que guardaram"
adb shell svc wifi disable; adb shell svc data disable
sleep 5
for t in tv celular; do
  P=online.lifedev.paineis.$t.teste
  adb shell am start -W -n "$P/$ATIVIDADE"
  sleep 25
  adb exec-out screencap -p > "$SRV/tela-$t-sem-internet.png"
  adb shell am force-stop "$P"
done
adb shell svc wifi enable; adb shell svc data enable
adb logcat -d -s PAINEIS:* chromium:* > "$SRV/logcat-paineis.txt" || true
adb logcat -d > "$SRV/logcat-tudo.txt" || true
grep -c "página aberta" "$SRV/logcat-paineis.txt" | sed 's/^/páginas abertas: /'
grep -i "uncaught\|erro" "$SRV/logcat-paineis.txt" | head -20 || true
exit 0
