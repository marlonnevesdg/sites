<?php
/* Imitação do app_painel/api/dados.php (rascunho, publicado e mapa das mídias), só para os testes locais. */
$PD = getenv('PAINEL_DADOS');
$t = preg_match('/^Bearer\s+teste-/', (string)($_SERVER['HTTP_AUTHORIZATION'] ?? '')) ? 1 : 0;
header('Content-Type: application/json; charset=utf-8');
if (!$t) { http_response_code(401); echo '{"erro":"sem login"}'; exit; }
$doc = $_GET['doc'] ?? '';
if (!in_array($doc, ['rascunho', 'publicado', 'midias'], true)) { http_response_code(400); exit; }
$arq = "$PD/$doc.json";
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $c = file_get_contents('php://input');
  if ($doc === 'midias') {
    $m = json_decode(@file_get_contents($arq) ?: '{}', true) ?: []; $b = json_decode($c, true); $op = $_GET['op'] ?? '';
    if ($op === 'pasta') $m['pastas'][$b['nome']] = $b['id'];
    if ($op === 'pôr') $m['arquivos'][$b['caminho']] = ['id' => $b['id'], 'tipo' => $b['tipo'], 'tamanho' => $b['tamanho']];
    if ($op === 'tirar') unset($m['arquivos'][$b['caminho']]);
    file_put_contents($arq, json_encode($m, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
  } else file_put_contents($arq, $c);
  echo '{"ok":true}'; exit;
}
echo is_file($arq) ? file_get_contents($arq) : 'null';
