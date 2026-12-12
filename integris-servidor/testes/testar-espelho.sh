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
  { id: 'publish',    nome: 'Assistidos',    grupo: 'interativos', estado: 'online', url: '/app_publish/', icone: 'x',
    desc: 'Séries' },
  { id: 'leitor',     nome: 'Leitor',        grupo: 'criadores', estado: 'online', url: 'https://lifebooks.life-dev.online/leitor/', icone: 'y',
    desc: 'Livros' },
  { id: 'photoedit',  nome: 'PhotoEdit',     grupo: 'criadores', estado: 'online', url: '/app_videos/photoedit/', icone: 'x',
    desc: 'Fotos' },
  { id: 'bateria',    nome: 'Bateria',       grupo: 'criadores', estado: 'online', url: '/app_bateria/', icone: 'x',
    desc: 'Bateria' },
];
JS
for p in app_videos app_janela app_novo app_publish app_bateria inicio; do mkdir -p "$S/$p"; echo "<p>$p</p>" > "$S/$p/index.html"; done
R=$(cd "$S/integris-apps" && DADOS="$T/dados" php -r '$_GET=["a"=>"apps"]; $_SERVER["HTTP_X_MEMORIA_TOKEN"]=""; include "api.php";')
falhas=0
ok() { if [ "$1" = 1 ]; then echo "✓ $2"; else echo "✗ $2  → $3"; falhas=$((falhas+1)); fi; }
a() { echo "$R" | python3 -c "import json,sys; d=json.load(sys.stdin); print(json.dumps(next((x for x in d['apps'] if x['id']=='$1'), None)))"; }
ok "$(a janela | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and d.get('tipo')=='espelho' and d['pacotes']==[] and d['entrada']=='/app_janela/' and d['versao']=='1.0' and d['tamanho']==0 and d['nome']=='Janela'))")" "launcher: 'espelho' entra no Launcher como espelho (sem pacotes, com versão)" "$(a janela)"
ok "$(a novo | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and 'tipo' not in d and d['pacotes'][0]=='app_novo'))")" "launcher: true continua instalável" "$(a novo)"
ok "$(a videos | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and 'tipo' not in d and len(d['pacotes'])>0))")" "o Player continua instalável" "$(a videos)"
ok "$(echo "$R" | python3 -c "import json,sys; d=json.load(sys.stdin); print(int('app_janela' not in d['pacotes']))")" "o espelho não vira pacote para baixar" "$(echo "$R" | head -c 300)"
ok "$(a publish | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and d.get('tipo')=='espelho' and d['pacotes']==[] and d['nome']=='Assistidos'))")" "o Assistidos é espelho (pedido do Marlon)" "$(a publish)"
ok "$(a leitor | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and d.get('tipo')=='espelho' and d['entrada']=='https://lifebooks.life-dev.online/leitor/' and d['pacotes']==[] and d['nome']=='Leitor' and d['icone']=='y'))")" "o Leitor (em lifebooks.life-dev.online) é espelho com o endereço dele" "$(a leitor)"
ok "$(a photoedit | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and 'tipo' not in d and d['pacotes'][0]=='app_videos' and d['entrada']=='/app_videos/photoedit/'))")" "o PhotoEdit é instalável (vem com a pasta do Player)" "$(a photoedit)"
ok "$(a bateria | python3 -c "import json,sys; d=json.load(sys.stdin); print(int(bool(d) and 'tipo' not in d and d['pacotes'][0]=='app_bateria'))")" "a Bateria é instalável" "$(a bateria)"
# tipos de arquivo que cada app abre (o app pode virar o padrão do computador)
ok "$(a photoedit | python3 -c "import json,sys; d=json.load(sys.stdin); print(int('jpg' in d.get('abre',[]) and 'png' in d['abre'] and 'mp4' not in d['abre']))")" "o PhotoEdit abre fotos" "$(a photoedit)"
ok "$(a videos | python3 -c "import json,sys; d=json.load(sys.stdin); print(int('mp4' in d.get('abre',[]) and 'jpg' in d['abre'] and 'ts' not in d['abre']))")" "o Player abre vídeos e fotos (sem .ts)" "$(a videos)"
ok "$(a bateria | python3 -c "import json,sys; d=json.load(sys.stdin); print(int('abre' not in d))")" "app que não abre arquivos não tem tipos" "$(a bateria)"
rm -rf "$T"
[ $falhas = 0 ] && echo "Espelho OK" || { echo "$falhas falharam"; exit 1; }
