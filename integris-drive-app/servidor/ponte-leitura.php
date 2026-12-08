<?php
/* Ponte de LEITURA para o Claude (sessão na nuvem) ler o código e as orientações do Integris por HTTPS.
   - Só lê: não grava, não apaga, não executa nada.
   - Só responde com o cabeçalho X-Ponte-Token certo (o token não fica neste arquivo: só o hash SHA-256).
   - Esconde .env, chaves, .git, vendor e node_modules, e troca senhas/tokens no texto por [omitido].
   - Para desligar: apague este arquivo.
   Uso: ler.php?a=listar&p=pasta | ler.php?a=ler&p=pasta/arquivo.php | ler.php?a=buscar&q=texto&p=pasta */

const TOKEN_SHA256 = 'COLE_AQUI_O_HASH_SHA256_DO_TOKEN';
const MAX_LER = 1048576;      // 1 MB por arquivo
const MAX_BUSCA = 200;        // resultados por busca

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

function sair($cod, $dados) { http_response_code($cod); echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'GET') sair(405, ['erro' => 'só GET']);
$token = $_SERVER['HTTP_X_PONTE_TOKEN'] ?? '';
if (strlen(TOKEN_SHA256) !== 64 || $token === '' || !hash_equals(TOKEN_SHA256, hash('sha256', $token))) { usleep(300000); sair(404, ['erro' => 'não encontrado']); }

// raiz: a pasta acima de onde este arquivo está (ex.: public_html/_ponte/ler.php -> public_html)
$RAIZ = realpath(__DIR__ . '/..');

function bloqueado($nome) {
  return (bool) preg_match('/^(\.env.*|\.git|\.ssh|\.htpasswd|vendor|node_modules|_ponte)$|\.(pem|key|p12|pfx|crt|sqlite|db|sql|zip|gz|tar|bak)$|id_rsa|id_ed25519|credenciais|credentials|secrets?\b/i', $nome);
}
function caminho($rel) {
  global $RAIZ;
  $rel = str_replace('\\', '/', (string) $rel);
  foreach (explode('/', $rel) as $parte) if ($parte === '..' || ($parte !== '' && bloqueado($parte))) return null;
  $abs = realpath($RAIZ . '/' . ltrim($rel, '/'));
  if ($abs === false || ($abs !== $RAIZ && strpos($abs, $RAIZ . DIRECTORY_SEPARATOR) !== 0)) return null;
  return $abs;
}
function limpar($txt) {
  // valores de senha/chave/token em código e JSON viram [omitido]
  $txt = preg_replace('/((?:pass(?:word)?|senha|secret|segredo|api[_-]?key|apikey|token|service[_-]?role|private[_-]?key|client[_-]?secret|smtp[_-]?pass|db[_-]?pass)[\w-]*["\']?\s*(?:=>|=|:)\s*)(["\'])[^"\']{4,}\2/i', '$1$2[omitido]$2', $txt);
  $txt = preg_replace('/eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/', '[jwt omitido]', $txt);
  $txt = preg_replace('/\b(sk|rk|pk)_(live|test)_[\w]{10,}|\bsb_secret_[\w-]{10,}|\bghp_[\w]{20,}|\bAKIA[0-9A-Z]{16}\b/', '[chave omitida]', $txt);
  return $txt;
}
function relativo($abs) { global $RAIZ; return ltrim(str_replace('\\', '/', substr($abs, strlen($RAIZ))), '/'); }

$a = $_GET['a'] ?? 'listar';
$p = $_GET['p'] ?? '';
$abs = caminho($p);
if ($abs === null) sair(403, ['erro' => 'caminho não permitido']);

if ($a === 'listar') {
  if (!is_dir($abs)) sair(400, ['erro' => 'não é pasta']);
  $itens = [];
  foreach (scandir($abs) as $n) {
    if ($n === '.' || $n === '..' || bloqueado($n)) continue;
    $f = $abs . '/' . $n;
    $itens[] = ['nome' => $n, 'pasta' => is_dir($f), 'tamanho' => is_file($f) ? filesize($f) : null, 'modificado' => date('c', filemtime($f))];
  }
  sair(200, ['pasta' => relativo($abs), 'itens' => $itens]);
}
if ($a === 'ler') {
  if (!is_file($abs)) sair(400, ['erro' => 'não é arquivo']);
  if (filesize($abs) > MAX_LER) sair(413, ['erro' => 'arquivo grande demais', 'tamanho' => filesize($abs)]);
  $txt = file_get_contents($abs);
  if (!mb_check_encoding($txt, 'UTF-8') && preg_match('/[\x00-\x08\x0E-\x1F]/', $txt)) sair(415, ['erro' => 'arquivo binário']);
  sair(200, ['arquivo' => relativo($abs), 'tamanho' => strlen($txt), 'modificado' => date('c', filemtime($abs)), 'conteudo' => limpar($txt)]);
}
if ($a === 'buscar') {
  $q = (string) ($_GET['q'] ?? '');
  if (mb_strlen($q) < 3) sair(400, ['erro' => 'busca com 3 letras ou mais']);
  if (!is_dir($abs)) sair(400, ['erro' => 'não é pasta']);
  $achados = [];
  $it = new RecursiveIteratorIterator(new RecursiveCallbackFilterIterator(new RecursiveDirectoryIterator($abs, FilesystemIterator::SKIP_DOTS),
    function ($f) { return !bloqueado($f->getFilename()); }));
  foreach ($it as $f) {
    if (!$f->isFile() || $f->getSize() > MAX_LER || !preg_match('/\.(php|js|json|md|txt|html|css|sql)$/i', $f->getFilename())) continue;
    $nome = relativo($f->getPathname());
    if (stripos($nome, $q) !== false) $achados[] = ['arquivo' => $nome, 'linha' => 0, 'texto' => '(nome do arquivo)'];
    foreach (file($f->getPathname()) ?: [] as $i => $linha) {
      if (stripos($linha, $q) !== false) $achados[] = ['arquivo' => $nome, 'linha' => $i + 1, 'texto' => limpar(mb_substr(trim($linha), 0, 240))];
      if (count($achados) >= MAX_BUSCA) break 2;
    }
  }
  sair(200, ['busca' => $q, 'achados' => $achados, 'cortado' => count($achados) >= MAX_BUSCA]);
}
sair(400, ['erro' => 'ação desconhecida (use listar, ler ou buscar)']);
