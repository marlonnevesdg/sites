<?php
/* Drive de mentira para os testes: /<id>?alt=media com Range (206 + Content-Range), exige a chave de teste. */
if (($_SERVER['HTTP_AUTHORIZATION'] ?? '') !== 'Bearer chave-de-teste') { http_response_code(401); exit; }
$dados = str_repeat('0123456789', 100);   // 1000 bytes
header('Content-Type: image/jpeg');
if (preg_match('/bytes=(\d+)-(\d*)/', $_SERVER['HTTP_RANGE'] ?? '', $m)) {
  $ini = (int)$m[1]; $fim = $m[2] === '' ? 999 : min(999, (int)$m[2]);
  http_response_code(206); header("Content-Range: bytes $ini-$fim/1000"); header('Content-Length: ' . ($fim - $ini + 1));
  echo substr($dados, $ini, $fim - $ini + 1); exit;
}
header('Content-Length: 1000'); echo $dados;
