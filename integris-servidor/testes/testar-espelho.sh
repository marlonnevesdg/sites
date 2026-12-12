#!/bin/bash
# Uso: bash integris-servidor/testes/testar-espelho.sh integris-servidor/integris-apps/api.php  (não vai para o site)
# Testa o tipo espelho no ?a=apps do integris-apps/api.php (site de mentira, php direto).
set -u
API="$1"
T=$(mktemp -d); S="$T/public_html"; mkdir -p "$S/integris-apps" "$S/inicio/js" "$T/dados"
cp "$API" "$S/integris-apps/api.php"
cat > "$S/inicio/_comum.php" <<'PHP'
<?php
$RAIZ = getenv('DADOS');
function resp($d) { echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }
function falha($m, $c = 400) { echo json_encode(['erro' => $m]); exit; }
function ler($f) { return is_file($f) ? (json_decode(file_get_contents($f), true) ?: []) : []; }
function gravar($f, $d) { file_put_contents($f, json_encode($d)); }
function travar() { return true; }
function usuario() { return ['id' => 'x']; }
PHP
cat > "$S/inicio/js/apps.js" <<'JS'
const APPS = [
  { id: 'videos',     nome: 'Player',        grupo: 'criadores', estado: 'online', url: '/app_videos/', icone: 'x',
    desc: 'Player' },
  { id: 'janela',     nome: 'Janela',        grupo: 'vida', estado: 'online', url: '/app_janela/', launcher: 'espelho', icone: 'x',
    desc: 'Só o site' },
  { id: 'novo',       nome: 'Novo',          grupo: 'vida', estado: 'online', url: '/app_novo/', launcher: true, icone: 'x',
    desc: 'Novo instalável' },
];
JS
for p in app_videos app_janela app_novo inicio; do mkdir -p "$S/$p"; echo "<p>$p</p>" > "$S/$p/index.html"; done
R=$(cd "$S/integris-apps" && DADOS="$T/dados" php -r '$_GET=["a"=>"apps"]; $_SERVER["HTTP_X_MEMORIA_TOKEN"]=""; include "api.php";')
falhas=0
ok() { if [ "$1" = 1 ]; then echo "✓ $2"; else echo "✗ $2  → $3"; falhas=$((falhas+1)); fi; }
a() { echo "$R" | python3 -c "import json,sys; d=json.load(sys.stdin); print(json.dumps(next((x for x in d['apps'] if x['id']=='$1'), None)))"; }
ok "$(a janela | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and d.get('tipo')=='espelho' and d['pacotes']==[] and d['entrada']=='/app_janela/' and d['versao']=='1.0' and d['tamanho']==0 and d['nome']=='Janela'))")" "launcher: 'espelho' entra no Launcher como espelho (sem pacotes, com versão)" "$(a janela)"
ok "$(a novo | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and 'tipo' not in d and d['pacotes'][0]=='app_novo'))")" "launcher: true continua instalável" "$(a novo)"
ok "$(a videos | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and 'tipo' not in d and len(d['pacotes'])>0))")" "o Player continua instalável" "$(a videos)"
ok "$(echo "$R" | python3 -c "import json,sys; d=json.load(sys.stdin); print(int('app_janela' not in d['pacotes']))")" "o espelho não vira pacote para baixar" "$(echo "$R" | head -c 300)"
rm -rf "$T"
[ $falhas = 0 ] && echo "Espelho OK" || { echo "$falhas falharam"; exit 1; }
