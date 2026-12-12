#!/bin/bash
# Servidor de teste para o teste de fumaça dos apps Android (GitHub Actions, emulador).
# Liga o php -S na porta 8790 (o emulador vê o PC como 10.0.2.2) com dados inventados, um Drive de mentira na 8791,
# publica o painel do celular e cria dois códigos de pareamento: TV (painel principal) e celular (pn-celular).
# uso: bash servidor-ci.sh <pasta>   → escreve <pasta>/codigo-tv e <pasta>/codigo-celular
set -e
DEST="$1"; PORTA=8790
AQUI="$(cd "$(dirname "$0")" && pwd)"
node "$AQUI/dados/gerar.js"
bash "$AQUI/montar.sh" "$DEST" "$PORTA"
PD="$DEST/painel-dados"
mkdir -p "$PD/cache" "$DEST/public_html/app_painel/app/receitas"
printf 'webp' > "$DEST/public_html/app_painel/app/receitas/bolo.webp"
echo "{\"token\":\"chave-de-teste\",\"vence\":$(( $(date +%s) + 7200 ))}" > "$PD/cache/google-token.json"
PAINEL_DADOS="$PD" PAINEL_DRIVE_URL="http://127.0.0.1:$((PORTA + 1))/" nohup php -S 0.0.0.0:$PORTA -t "$DEST/public_html" > "$DEST/php.log" 2>&1 &
nohup php -S 127.0.0.1:$((PORTA + 1)) "$AQUI/imitacao/drive.php" > "$DEST/drive.log" 2>&1 &
sleep 1
API="http://127.0.0.1:$PORTA/app_painel/api"
ADM=(-H 'X-Sessao: teste-u-marlon' -H 'Content-Type: application/json')
curl -sf "${ADM[@]}" -X POST "$API/paineis.php?a=publicar&p=pn-celular" \
  -d '{"canais":[{"id":"inicio","n":"Início"}],"tarefas":[{"id":"tk2","titulo":"Comprar presente","canais":["inicio"]}],"receitas":[{"id":"rc1","titulo":"Bolo","imagem":"receitas/bolo.webp","canais":[]}],"lembrancas":[{"id":"lb2","arquivo":"lembrancas/praia.jpg","canais":[]}],"fundos":[]}' > /dev/null
curl -sf "${ADM[@]}" -X POST "$API/paineis.php?a=codigo" -d '{"painel":"principal","tipo":"tv"}' | php -r 'echo json_decode(stream_get_contents(STDIN))->codigo;' > "$DEST/codigo-tv"
curl -sf "${ADM[@]}" -X POST "$API/paineis.php?a=codigo" -d '{"painel":"pn-celular","tipo":"celular"}' | php -r 'echo json_decode(stream_get_contents(STDIN))->codigo;' > "$DEST/codigo-celular"
curl -sf "$API/aparelho.php?a=pacote&tipo=tv" | php -r '$j=json_decode(stream_get_contents(STDIN)); echo count($j->arquivos), " arquivos de tela\n";'
echo "códigos: TV $(cat "$DEST/codigo-tv"), celular $(cat "$DEST/codigo-celular")"
