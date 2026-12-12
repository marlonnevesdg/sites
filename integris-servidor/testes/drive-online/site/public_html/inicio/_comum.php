<?php
// Teste local: só o que o app_drive/api.php usa do _comum.php (login falso: X-Sessao "marlon" e "outro").
declare(strict_types=1);
date_default_timezone_set('America/Sao_Paulo');
$RAIZ = dirname(__DIR__, 2) . '/integris-dados';
function usuario(): string {
  $t = $_SERVER['HTTP_X_SESSAO'] ?? '';
  if ($t === 'marlon') return '526c922e-ca40-4af4-aa89-fee503d48012';
  if ($t === 'outro') return '11111111-1111-1111-1111-111111111111';
  http_response_code(401); header('Content-Type: application/json'); echo '{"erro":"Faça login de novo."}'; exit;
}
