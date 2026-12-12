<?php
/* Painéis (12/12/2026): rotas dos aparelhos pareados (app da TV, app do celular, navegador da TV Samsung, iPhone).
   O aparelho nunca recebe o login do Integris nem a chave do Drive: só um token dele, só de leitura, preso a um painel,
   que o Admin corta em Publicar › Aparelhos. Token no cabeçalho X-Aparelho-Token.
   Sem token:
     POST ?a=pedir {nome, tipo, app, versao}   código para mostrar na tela; o Marlon aprova no Admin   {codigo, segredo, vence}
     POST ?a=esperar {codigo, segredo}          {pronto: false} | {pronto: true, token, aparelho, painel} (o token sai uma vez só)
     POST ?a=parear {codigo, nome, tipo, app, versao}  com o código que o Admin gerou                {token, aparelho, painel}
     GET  ?a=pacote&tipo=tv|celular             as telas (arquivos e hash) para guardar no aparelho  {versao, arquivos: [{c, t, h}]}
   Com token:
     GET  ?a=info                               {aparelho, painel, versao, publicadoEm, apps}
     GET  ?a=publicado                          o publicado do painel (ETag; If-None-Match → 304)
     GET  ?a=midias                             {midias: [{c, tamanho, tipo}]} o que guardar para tocar sem internet
     GET  ?a=midia&c=lembrancas/x.jpg           o arquivo (do Drive, em pedaços com Range; ou do servidor)
     POST ?a=sair                               o próprio aparelho se desconecta */
declare(strict_types=1);
require __DIR__ . '/_paineis.php';
header('X-Robots-Tag: noindex, nofollow');

$a = (string)($_GET['a'] ?? '');
$post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';

function ap_info(array $c): array {
  return ['nome' => pn_texto($c['nome'] ?? '', 40), 'tipo' => in_array($c['tipo'] ?? '', PN_APARELHOS, true) ? $c['tipo'] : 'navegador',
    'app' => pn_texto($c['app'] ?? '', 30), 'versao' => pn_texto($c['versao'] ?? '', 20)];
}
// muitas tentativas erradas de código: 10 por endereço ou 40 no total a cada 15 minutos
function ap_bloqueado(array $ap): bool {
  $ip = pn_ip();
  return count(array_filter($ap['tentativas'], fn($t) => ($t['ip'] ?? '') === $ip)) >= 10 || count($ap['tentativas']) >= 40;
}
function ap_painelPublico(string $id): array { $p = pn_paineis()[$id] ?? ['id' => $id, 'nome' => 'Painel', 'tipo' => 'tv']; return ['id' => $p['id'], 'nome' => $p['nome'], 'tipo' => $p['tipo']]; }

/* ---------- pareamento ---------- */
if ($a === 'pedir' && $post) {
  $t = pn_travar();
  $ap = pn_aparelhos();
  if (count(array_filter($ap['codigos'], fn($x) => ($x['origem'] ?? '') === 'aparelho')) >= 30) pn_erro('Muitos aparelhos esperando agora. Tente daqui a pouco.', 429);
  $segredo = bin2hex(random_bytes(16));
  $cod = ['codigo' => pn_novoCodigo($ap['codigos']), 'origem' => 'aparelho', 'segredo' => hash('sha256', $segredo), 'info' => ap_info(pn_corpo()) + ['ip' => pn_ip()],
    'criado' => time(), 'vence' => time() + 10 * 60];
  $ap['codigos'][] = $cod;
  pn_gravar(pn_arqAparelhos(), $ap);
  pn_json(['codigo' => $cod['codigo'], 'segredo' => $segredo, 'vence' => date('c', $cod['vence'])]);
}

if ($a === 'esperar' && $post) {
  $c = pn_corpo();
  $codigo = (string)($c['codigo'] ?? ''); $seg = hash('sha256', (string)($c['segredo'] ?? ''));
  $t = pn_travar();
  $ap = pn_aparelhos();
  foreach ($ap['codigos'] as $k => $x) {
    if (($x['origem'] ?? '') !== 'aparelho' || (string)$x['codigo'] !== $codigo || !hash_equals((string)($x['segredo'] ?? ''), $seg)) continue;
    if (empty($x['token'])) pn_json(['pronto' => false, 'vence' => date('c', (int)$x['vence'])]);
    $token = $x['token'];
    array_splice($ap['codigos'], $k, 1);     // o token sai uma vez só
    pn_gravar(pn_arqAparelhos(), $ap);
    $novo = current(array_filter($ap['aparelhos'], fn($y) => $y['id'] === ($x['aparelho'] ?? ''))) ?: [];
    pn_json(['pronto' => true, 'token' => $token, 'aparelho' => ['id' => $novo['id'] ?? '', 'nome' => $novo['nome'] ?? ''], 'painel' => ap_painelPublico((string)($novo['painel'] ?? PN_PRINCIPAL))]);
  }
  pn_erro('Código vencido. Peça outro.', 404, ['vencido' => true]);
}

if ($a === 'parear' && $post) {
  $c = pn_corpo();
  $codigo = preg_replace('/\D+/', '', (string)($c['codigo'] ?? ''));
  $t = pn_travar();
  $ap = pn_aparelhos();
  if (ap_bloqueado($ap)) { pn_gravar(pn_arqAparelhos(), $ap); pn_erro('Muitas tentativas. Espere 15 minutos.', 429); }
  foreach ($ap['codigos'] as $k => $x) {
    if (($x['origem'] ?? '') !== 'admin' || strlen($codigo) !== 6 || !hash_equals((string)$x['codigo'], $codigo)) continue;
    $painel = (string)$x['painel'];
    if (!isset(pn_paineis()[$painel])) break;
    $info = ap_info($c);
    if (($info['tipo'] === 'navegador') && !empty($x['tipo'])) $info['tipo'] = $x['tipo'];
    array_splice($ap['codigos'], $k, 1);     // cada código serve uma vez
    [$token, $novo] = pn_criarAparelho($ap, $painel, $info);
    pn_gravar(pn_arqAparelhos(), $ap);
    pn_json(['token' => $token, 'aparelho' => ['id' => $novo['id'], 'nome' => $novo['nome']], 'painel' => ap_painelPublico($painel)]);
  }
  $ap['tentativas'][] = ['ip' => pn_ip(), 'em' => time()];
  pn_gravar(pn_arqAparelhos(), $ap);
  usleep(400000);
  pn_erro('Código não encontrado ou vencido. Gere outro no Admin, em Publicar.', 404);
}

/* ---------- as telas do aparelho (públicas como no site): para o app guardar e abrir sem internet ---------- */
if ($a === 'pacote') {
  $pastas = ['tela', 'app/js', 'app/css', 'online'];
  $ext = '/\.(html|js|css|svg|png|webp|jpg|woff2?|json|webmanifest)$/i';
  $arqs = [];
  foreach ($pastas as $p) {
    $dir = PN_APP . '/' . $p;
    if (!is_dir($dir)) continue;
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $f) {
      $rel = $p . '/' . str_replace('\\', '/', substr($f->getPathname(), strlen($dir) + 1));
      if (!$f->isFile() || !preg_match($ext, $rel) || preg_match('#(^|/)[.\#_]|\.bak|antes#i', $rel)) continue;
      if ($p === 'online' && !preg_match('#^online/(aparelho\.js|dados-online\.js)$#', $rel)) continue;   // o resto do online/ é do login
      $arqs[] = ['c' => $rel, 't' => $f->getSize(), 'h' => md5_file($f->getPathname())];
    }
  }
  $qr = PN_APP . '/admin/js/qrcode.js';   // o QR da tela de parear (a mesma biblioteca do Admin)
  if (is_file($qr)) $arqs[] = ['c' => 'admin/js/qrcode.js', 't' => filesize($qr), 'h' => md5_file($qr)];
  usort($arqs, fn($x, $y) => strcmp($x['c'], $y['c']));
  header('Cache-Control: no-cache');
  pn_json(['versao' => md5(implode("\n", array_map(fn($x) => $x['c'] . ':' . $x['h'], $arqs))), 'arquivos' => $arqs]);
}

/* ---------- daqui para baixo, só com o token de um aparelho ---------- */
$token = (string)($_SERVER['HTTP_X_APARELHO_TOKEN'] ?? '');
$hash = hash('sha256', $token);
$ap = pn_aparelhos();
$eu = null;
foreach ($ap['aparelhos'] as $k => $x) if ($token !== '' && !empty($x['hash']) && hash_equals((string)$x['hash'], $hash)) { $eu = $k; break; }
if ($eu === null) { usleep(300000); pn_erro('Este aparelho foi desconectado. Pareie de novo.', 401, ['desconectado' => true]); }
$aparelho = $ap['aparelhos'][$eu];
$painel = (string)$aparelho['painel'];
$paineis = pn_paineis();
if (!isset($paineis[$painel])) pn_erro('O painel deste aparelho não existe mais.', 410, ['semPainel' => true]);

// última vez que sincronizou e a versão do app (no máximo uma gravação por minuto)
$versaoApp = pn_texto($_SERVER['HTTP_X_APP_VERSAO'] ?? '', 20);
if (in_array($a, ['info', 'publicado'], true) && (strtotime((string)$aparelho['visto']) < time() - 60 || ($versaoApp !== '' && $versaoApp !== ($aparelho['versao'] ?? '')))) {
  $t = pn_travar();
  $ap = pn_aparelhos();
  foreach ($ap['aparelhos'] as &$x) if ($x['id'] === $aparelho['id']) { $x['visto'] = date('c'); $x['ip'] = pn_ip(); if ($versaoApp !== '') $x['versao'] = $versaoApp; }
  unset($x);
  pn_gravar(pn_arqAparelhos(), $ap);
  unset($t);
}

if ($a === 'info') {
  $arq = pn_arqPublicado($painel);
  $apps = pn_ler(PN_APP . '/../baixar/paineis.json');   // versões dos apps Android (publicadas junto com os .apk)
  pn_json(['aparelho' => ['id' => $aparelho['id'], 'nome' => $aparelho['nome'], 'tipo' => $aparelho['tipo']], 'painel' => ap_painelPublico($painel),
    'versao' => pn_versao($painel), 'publicadoEm' => is_file($arq) ? date('c', (int)filemtime($arq)) : '', 'apps' => $apps ?: null, 'agora' => date('c')]);
}

if ($a === 'publicado') {
  $arq = pn_arqPublicado($painel);
  if (!is_file($arq)) pn_json(null);
  $etag = '"' . md5_file($arq) . '"';
  header('ETag: ' . $etag);
  header('Cache-Control: no-cache');
  if (trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? '')) === $etag) { http_response_code(304); exit; }
  $db = pn_ler($arq);
  $db['painel'] = ap_painelPublico($painel);
  pn_json($db);
}

if ($a === 'midias') {
  $mapa = pn_mapaMidias();
  $out = [];
  foreach (array_keys(pn_midiasDe(pn_ler(pn_arqPublicado($painel)))) as $c) {
    $m = $mapa[$c] ?? null;
    if ($m) $out[] = ['c' => $c, 'tamanho' => (int)($m['tamanho'] ?? 0), 'tipo' => (string)($m['tipo'] ?? ''), 'drive' => true];
    elseif (is_file(PN_APP . '/app/' . $c)) $out[] = ['c' => $c, 'tamanho' => filesize(PN_APP . '/app/' . $c), 'tipo' => (string)(@mime_content_type(PN_APP . '/app/' . $c) ?: ''), 'drive' => false];
  }
  pn_json(['midias' => $out, 'versao' => pn_versao($painel)]);
}

if ($a === 'midia') {
  $c = (string)($_GET['c'] ?? '');
  $usadas = pn_midiasDe(pn_ler(pn_arqPublicado($painel)));
  if (!isset($usadas[$c])) pn_erro('Arquivo fora deste painel.', 404);
  $item = pn_mapaMidias()[$c] ?? null;
  if ($item && !empty($item['id'])) pn_servirDrive($item);
  if (is_file(PN_APP . '/app/' . $c)) { header('Cache-Control: private, max-age=86400'); header('Location: ../app/' . implode('/', array_map('rawurlencode', explode('/', $c))), true, 302); exit; }
  pn_erro('Arquivo não encontrado.', 404);
}

if ($a === 'sair' && $post) {
  $t = pn_travar();
  $ap = pn_aparelhos();
  foreach ($ap['aparelhos'] as &$x) if ($x['id'] === $aparelho['id']) { $x['hash'] = ''; $x['revogado'] = date('c'); }
  unset($x);
  pn_gravar(pn_arqAparelhos(), $ap);
  pn_json(['ok' => true]);
}

pn_erro('Ação desconhecida.');
