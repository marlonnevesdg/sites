<?php
/* Imitação do inicio/_comum.php do servidor, só para os testes locais dos Painéis (nunca sobe para o site).
   Login de teste: X-Sessao: teste-<id do usuário>. */
const ADMINS = ['u-marlon'];
$RAIZ = dirname(__DIR__, 2) . '/integris-dados';
function resp($d, int $c = 200) { http_response_code($c); header('Content-Type: application/json; charset=utf-8'); echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
function falha(string $m, int $c = 400) { resp(['erro' => $m], $c); }
function corpo(): array { return json_decode((string)file_get_contents('php://input'), true) ?: []; }
function usuario(): string {
  $t = (string)($_SERVER['HTTP_X_SESSAO'] ?? '');
  if (preg_match('/^teste-([a-z0-9-]+)$/', $t, $m)) return $m[1];
  falha('Entre no Integris.', 401);
}
