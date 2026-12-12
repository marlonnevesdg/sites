#!/bin/bash
# Uso: bash integris-servidor/testes/testar-versoes.sh integris-servidor/integris-apps/api.php  (não vai para o site)
# Testa ?a=versoes do integris-apps/api.php num site de mentira (sem servidor: php direto).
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
function usuario() { if (getenv('LOGADO') !== '1') falha('Sem login', 401); return ['id' => 'x']; }
PHP
cat > "$S/inicio/js/apps.js" <<'JS'
const APPS = [
  { id: 'videos',     nome: 'Player',        grupo: 'criadores', estado: 'online', url: '/app_videos/', icone: 'x',
    desc: 'Player' },
  { id: 'videoedit',  nome: 'VideoEdit',     grupo: 'criadores', estado: 'online', url: '/app_videos/videoedit/', icone: 'x',
    desc: 'VideoEdit' },
  { id: 'biblia',     nome: 'Bíblia',        grupo: 'criadores', estado: 'online', url: '/app_biblia/', icone: 'x',
    desc: 'Bíblia' },
  { id: 'produtos',   nome: 'Produtos',      grupo: 'vida', estado: 'online', url: '/app_produtos/produtos.html', icone: 'x',
    desc: 'Produtos' },
  { id: 'semsite',    nome: 'Sem site',      grupo: 'vida', estado: 'pc', icone: 'x',
    desc: 'Só no PC' },
  { id: 'fantasma',   nome: 'Fantasma',      grupo: 'vida', estado: 'online', url: '/app_fantasma/', icone: 'x',
    desc: 'Pasta não existe' },
];
JS
mkdir -p "$S/app_videos/videoedit" "$S/app_biblia" "$S/app_produtos"
echo '<p>player</p>' > "$S/app_videos/index.html"; echo 'x' > "$S/app_videos/videoedit/a.js"
echo '<p>biblia</p>' > "$S/app_biblia/index.html"; echo '<p>p</p>' > "$S/app_produtos/produtos.html"
rodar() { (cd "$S/integris-apps" && DADOS="$T/dados" LOGADO="$1" php -r '$_GET=["a"=>"versoes"]; $_SERVER["HTTP_X_MEMORIA_TOKEN"]=""; include "api.php";'); }
falhas=0
ok() { if [ "$1" = 1 ]; then echo "✓ $2"; else echo "✗ $2  → $3"; falhas=$((falhas+1)); fi; }
R=$(rodar 0); ok "$(echo "$R" | grep -c 'Sem login')" "sem login não vê as versões" "$R"
R=$(rodar 1)
v() { echo "$R" | python3 -c "import json,sys; d=json.load(sys.stdin); print(json.dumps(d.get('versoes',{}).get('$1')))"; }
ok "$([ "$(v videos)" = '{"online": "1.0", "mudado": '"$(echo "$R" | python3 -c "import json,sys; print(json.dumps(json.load(sys.stdin)['versoes']['videos']['mudado']))")"', "pc": "1.0", "mobile": null}' ] && echo 1)" "Player: online e PC/Mac (vai pelo Launcher), sem mobile" "$(v videos)"
ok "$(v biblia | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(d['online']=='1.0' and d['pc'] is None and d['mobile'] is None))")" "Bíblia: só online (não está no Launcher)" "$(v biblia)"
ok "$([ "$(v videoedit)" = null ] && echo 1)" "VideoEdit (pasta de dentro do Player) fica de fora" "$(v videoedit)"
ok "$([ "$(v semsite)" = null ] && [ "$(v fantasma)" = null ] && echo 1)" "app sem endereço ou sem pasta no site fica de fora" "$(v semsite) $(v fantasma)"
ok "$(v produtos | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(d['online']=='1.0'))")" "app com página no endereço (produtos.html) tem versão" "$(v produtos)"
sleep 1; echo '<p>player novo</p>' > "$S/app_videos/index.html"
R=$(rodar 1)
ok "$(v videos | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(d['online']=='1.1' and d['pc']=='1.1'))")" "mudou um arquivo do Player: versão sobe para 1.1" "$(v videos)"
ok "$(v biblia | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(d['online']=='1.0'))")" "a Bíblia não mudou: continua 1.0" "$(v biblia)"
rm -rf "$T"
[ $falhas = 0 ] && echo "Versões OK" || { echo "$falhas falharam"; exit 1; }
