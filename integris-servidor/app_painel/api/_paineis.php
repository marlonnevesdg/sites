<?php
/* Painéis (12/12/2026): o que paineis.php (Admin) e aparelho.php (TV e celular pareados) usam em comum.
   - Os dados ficam fora da área pública, em painel-dados/ (o mesmo lugar do rascunho e do publicado de hoje).
   - O painel que já existe (a TV de hoje) é o "principal": continua em rascunho.json e publicado.json, gravados pelo
     dados.php como sempre. Os painéis novos publicam em painel-dados/paineis/<id>/publicado.json.
   - Aparelhos pareados e códigos de pareamento: painel-dados/aparelhos.json. Do token só fica o SHA-256.
   - Nada aqui grava no rascunho, no publicado do principal nem no mapa das mídias: só lê. */
declare(strict_types=1);
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(403); exit; }

define('PN_APP', realpath(__DIR__ . '/..'));                                         // public_html/app_painel
define('PN_DADOS', getenv('PAINEL_DADOS') ?: dirname(PN_APP, 2) . '/painel-dados');  // ~/domains/life-dev.online/painel-dados
const PN_PRINCIPAL = 'principal';
const PN_TIPOS = ['tv', 'pc', 'celular'];                                 // tipos de painel
const PN_APARELHOS = ['tv', 'samsung', 'celular', 'iphone', 'pc', 'navegador'];   // tipos de aparelho
const PN_PASTAS_MIDIA = 'conteudos|lembrancas|louvores|fundos|fundos-mini|receitas|tarefas|noticias';
const PN_CODIGO_MIN = 15;                                                 // minutos que um código de pareamento vale

function pn_json($dados, int $cod = 200): void {
  http_response_code($cod);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function pn_erro(string $msg, int $cod = 400, array $extra = []): void { pn_json(['erro' => $msg] + $extra, $cod); }
function pn_corpo(): array { $c = json_decode((string)file_get_contents('php://input'), true); return is_array($c) ? $c : []; }
function pn_ler(string $arq): array { $d = is_file($arq) ? json_decode((string)file_get_contents($arq), true) : null; return is_array($d) ? $d : []; }
function pn_gravar(string $arq, $dados): void {
  $dir = dirname($arq);
  if (!is_dir($dir) && !@mkdir($dir, 0700, true)) pn_erro('Não consegui criar a pasta dos dados.', 500);
  $tmp = $arq . '.tmp' . bin2hex(random_bytes(3));
  if (file_put_contents($tmp, json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), LOCK_EX) === false || !rename($tmp, $arq)) {
    @unlink($tmp); pn_erro('Não consegui gravar.', 500);
  }
  @chmod($arq, 0600);
}
// trava própria dos Painéis (não usa a painel.lock do dados.php e do Tarefas, para não esperar por eles)
function pn_travar() {
  if (!is_dir(PN_DADOS)) @mkdir(PN_DADOS, 0700, true);
  $f = fopen(PN_DADOS . '/paineis.lock', 'c');
  if (!$f || !flock($f, LOCK_EX)) pn_erro('Não consegui travar os dados.', 500);
  return $f;   // solta quando a variável sai de cena ou o script acaba
}
function pn_idOk($v): string { $v = (string)$v; return preg_match('/^[a-z0-9][a-z0-9-]{1,39}$/', $v) ? $v : ''; }
function pn_texto($v, int $max = 60): string { return mb_substr(trim(preg_replace('/[\x00-\x1f\x7f]+/u', ' ', (string)$v)), 0, $max); }
function pn_ip(): string { return (string)($_SERVER['REMOTE_ADDR'] ?? ''); }

/* ---------- os painéis (lidos do rascunho do Admin; o principal é a TV de hoje) ---------- */
function pn_rascunho(): array { return pn_ler(PN_DADOS . '/rascunho.json'); }
function pn_paineis(?array $r = null): array {
  $r = $r ?? pn_rascunho();
  $m = is_array($r['multi'] ?? null) ? $r['multi'] : [];
  $pr = is_array($m['principal'] ?? null) ? $m['principal'] : [];
  $out = [PN_PRINCIPAL => ['id' => PN_PRINCIPAL, 'nome' => pn_texto($pr['nome'] ?? '') ?: 'Painel TV', 'tipo' => in_array($pr['tipo'] ?? '', PN_TIPOS, true) ? $pr['tipo'] : 'tv', 'arquivado' => false]];
  foreach ((array)($m['paineis'] ?? []) as $p) {
    $id = pn_idOk($p['id'] ?? '');
    if ($id === '' || $id === PN_PRINCIPAL) continue;
    $out[$id] = ['id' => $id, 'nome' => pn_texto($p['nome'] ?? '') ?: 'Painel', 'tipo' => in_array($p['tipo'] ?? '', PN_TIPOS, true) ? $p['tipo'] : 'tv', 'arquivado' => !empty($p['arquivado'])];
  }
  return $out;
}
function pn_arqPublicado(string $painel): string {
  return $painel === PN_PRINCIPAL ? PN_DADOS . '/publicado.json' : PN_DADOS . '/paineis/' . $painel . '/publicado.json';
}
// versão do que foi publicado num painel: muda a cada publicação (o aparelho compara e baixa só se mudou)
function pn_versao(string $painel): string { $a = pn_arqPublicado($painel); return is_file($a) ? md5_file($a) : ''; }

/* ---------- mídias de um painel: os caminhos (lembrancas/x.jpg, fundos/y.webp...) que o publicado usa ---------- */
function pn_caminhosMidia($v, array &$out): void {
  if (is_array($v)) { foreach ($v as $x) pn_caminhosMidia($x, $out); return; }
  if (is_string($v) && preg_match('#^(' . PN_PASTAS_MIDIA . ')/[^\\\\]+$#u', $v) && strpos($v, '..') === false) $out[$v] = true;
}
function pn_midiasDe(array $db): array {
  $out = [];
  pn_caminhosMidia($db, $out);
  // wallpapers sem a lista no Admin: a TV usa os de partida (app/js/fundos-padrao.js)
  if (!isset($db['fundos']) || !is_array($db['fundos'])) {
    $js = (string)@file_get_contents(PN_APP . '/app/js/fundos-padrao.js');
    if (preg_match_all("#['\"](fundos/[^'\"]+)['\"]#", $js, $m)) foreach ($m[1] as $c) $out[$c] = true;
  }
  // a miniatura de cada wallpaper (fundos-mini/x.webp) também vale
  foreach (array_keys($out) as $c) if (strpos($c, 'fundos/') === 0) $out[preg_replace('#\.[a-z0-9]+$#i', '.webp', 'fundos-mini/' . substr($c, 7))] = true;
  return $out;
}
function pn_mapaMidias(): array { $m = pn_ler(PN_DADOS . '/midias.json'); return is_array($m['arquivos'] ?? null) ? $m['arquivos'] : []; }

/* ---------- aparelhos e códigos ---------- */
function pn_arqAparelhos(): string { return PN_DADOS . '/aparelhos.json'; }
function pn_aparelhos(): array {
  $a = pn_ler(pn_arqAparelhos());
  $a['aparelhos'] = array_values(array_filter((array)($a['aparelhos'] ?? []), 'is_array'));
  $agora = time();
  $a['codigos'] = array_values(array_filter((array)($a['codigos'] ?? []), fn($c) => is_array($c) && (int)($c['vence'] ?? 0) > $agora));
  $a['tentativas'] = array_values(array_filter((array)($a['tentativas'] ?? []), fn($t) => is_array($t) && (int)($t['em'] ?? 0) > $agora - 900));
  return $a;
}
function pn_novoCodigo(array $codigos): string {
  $usados = array_column($codigos, 'codigo');
  do { $c = (string)random_int(100000, 999999); } while (in_array($c, $usados, true));
  return $c;
}
function pn_novoToken(): string { return 'pn_' . rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '='); }
// o aparelho como o Admin vê (sem o hash do token)
function pn_aparelhoPublico(array $x): array {
  return ['id' => $x['id'], 'nome' => $x['nome'] ?? '', 'tipo' => $x['tipo'] ?? '', 'painel' => $x['painel'] ?? '', 'criado' => $x['criado'] ?? '',
    'visto' => $x['visto'] ?? '', 'versao' => $x['versao'] ?? '', 'app' => $x['app'] ?? '', 'revogado' => $x['revogado'] ?? ''];
}
// cria o aparelho e devolve o token (só desta vez); quem chama grava $a
function pn_criarAparelho(array &$a, string $painel, array $info): array {
  $token = pn_novoToken();
  $tipo = in_array($info['tipo'] ?? '', PN_APARELHOS, true) ? $info['tipo'] : 'navegador';
  $nomes = ['tv' => 'TV', 'samsung' => 'TV Samsung', 'celular' => 'Celular', 'iphone' => 'iPhone', 'pc' => 'PC', 'navegador' => 'Navegador'];
  $ap = ['id' => 'ap' . bin2hex(random_bytes(5)), 'nome' => pn_texto($info['nome'] ?? '', 40) ?: $nomes[$tipo], 'tipo' => $tipo, 'painel' => $painel,
    'hash' => hash('sha256', $token), 'criado' => date('c'), 'visto' => date('c'), 'versao' => pn_texto($info['versao'] ?? '', 20),
    'app' => pn_texto($info['app'] ?? '', 30), 'ip' => pn_ip(), 'revogado' => ''];
  $a['aparelhos'][] = $ap;
  return [$token, $ap];
}

/* ---------- Google Drive: a mesma permissão do Painel (google.json, drive.file). O aparelho nunca recebe a chave. ----------
   Lê a chave temporária que o token.php guarda (cache/google-token.json); vencida, pede outra ao Google com o refresh_token
   do google.json e guarda no cache próprio dos aparelhos (não regrava o do token.php). */
function pn_driveToken(): string {
  $vale = function (array $c): string {
    $t = (string)($c['token'] ?? $c['access_token'] ?? '');
    $v = (int)($c['vence'] ?? $c['expires_at'] ?? $c['expira'] ?? $c['expiry_date'] ?? 0);
    if ($v > 100000000000) $v = intdiv($v, 1000);   // em milissegundos
    return ($t !== '' && $v > time() + 120) ? $t : '';
  };
  foreach ([PN_DADOS . '/cache/google-token.json', PN_DADOS . '/cache/aparelhos-token.json'] as $arq) if ($t = $vale(pn_ler($arq))) return $t;
  $g = pn_ler(PN_DADOS . '/google.json');
  $cli = $g['installed'] ?? $g['web'] ?? $g['cliente'] ?? $g['client'] ?? $g;
  $id = (string)($cli['client_id'] ?? $g['client_id'] ?? '');
  $seg = (string)($cli['client_secret'] ?? $g['client_secret'] ?? '');
  $rt = (string)($g['refresh_token'] ?? ($g['tokens']['refresh_token'] ?? '') ?: ($cli['refresh_token'] ?? ''));
  if ($id === '' || $seg === '' || $rt === '') return '';
  $ch = curl_init('https://oauth2.googleapis.com/token');
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20,
    CURLOPT_POSTFIELDS => http_build_query(['client_id' => $id, 'client_secret' => $seg, 'refresh_token' => $rt, 'grant_type' => 'refresh_token'])]);
  $r = json_decode((string)curl_exec($ch), true);
  curl_close($ch);
  if (empty($r['access_token'])) return '';
  pn_gravar(PN_DADOS . '/cache/aparelhos-token.json', ['token' => $r['access_token'], 'vence' => time() + (int)($r['expires_in'] ?? 3000)]);
  return (string)$r['access_token'];
}

/* Repassa um arquivo do Drive em pedaços, com o Range do aparelho (206 + Content-Range: dá para continuar de onde parou). */
function pn_servirDrive(array $item): void {
  $token = pn_driveToken();
  if ($token === '') pn_erro('O Drive do Painel está sem permissão.', 503);
  @set_time_limit(0);
  while (ob_get_level()) ob_end_clean();
  $cab = ['Authorization: Bearer ' . $token];
  if (!empty($_SERVER['HTTP_RANGE']) && preg_match('/^bytes=\d*-\d*$/', $_SERVER['HTTP_RANGE'])) $cab[] = 'Range: ' . $_SERVER['HTTP_RANGE'];
  $ch = curl_init((getenv('PAINEL_DRIVE_URL') ?: 'https://www.googleapis.com/drive/v3/files/') . rawurlencode((string)$item['id']) . '?alt=media');   // PAINEL_DRIVE_URL: só nos testes
  $enviou = false;
  curl_setopt_array($ch, [CURLOPT_HTTPHEADER => $cab, CURLOPT_FOLLOWLOCATION => true, CURLOPT_CONNECTTIMEOUT => 15,
    CURLOPT_HEADERFUNCTION => function ($ch, $linha) use (&$enviou, $item) {
      if (preg_match('#^HTTP/\S+\s+(\d+)#', $linha, $m)) { http_response_code((int)$m[1]); return strlen($linha); }
      if (preg_match('/^(content-type|content-length|content-range|accept-ranges|etag|last-modified):/i', $linha)) header(trim($linha));
      return strlen($linha);
    },
    CURLOPT_WRITEFUNCTION => function ($ch, $pedaco) use (&$enviou) {
      if (!$enviou) { header('Cache-Control: private, max-age=86400'); $enviou = true; }
      echo $pedaco; flush(); return strlen($pedaco);
    }]);
  curl_exec($ch);
  if (!$enviou && curl_errno($ch)) { curl_close($ch); pn_erro('O Drive não respondeu.', 502); }
  curl_close($ch);
  exit;
}
