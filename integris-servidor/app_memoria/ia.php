<?php
// Integris · Memor.ia · porta da IA (09/12/2026, pedido do Marlon).
// A IA que não tem o login do Marlon (o Claude na nuvem) lê o manual e as orientações e grava só na parte da IA
// (Orientações e Logs). Nunca grava no manual (oficial), nunca exclui, nunca força por cima de uma mudança.
//
// Entra com a chave da IA no cabeçalho X-Memoria-Token. Quem gera a chave é o Marlon, nas Configurações da Memor.ia;
// ela aparece uma vez só e o servidor guarda só o SHA-256 dela em integris-dados/memoria-ia.json.
// Gerar de novo troca a chave (a antiga para de funcionar); Apagar corta o acesso da IA.
//
// Com a chave:
//   GET  ?a=lista                  {notas: [{id, grupo, item, lado, nome, mudado, palavras, resumo}]}
//   GET  ?a=nota&id=               {nota, md, versao}
//   GET  ?a=busca&q=               [{id, trechos}]
//   GET  ?a=skills                 o skills.json
//   POST ?a=salvar {id?, grupo, item, lado, nome, md, versao?}
//                                  só lado ia | log; nota que já existe precisa da versao certa (409 se mudou)
//   POST ?a=registrar {lugar, assunto, texto}
//                                  lugar = integris | memor | <id do app>; acrescenta o texto ao log do dia
//                                  "AAAA.MM.DD Assunto" (cria se não existe)
// Antes de gravar por cima (ou renomear), a versão anterior vai para integris-dados/memoria-historico/.
// Toda gravação da IA fica em integris-dados/memoria-ia-log.json (as últimas 1000).
//
// Com o login do Marlon (X-Sessao), para a tela de Configurações:
//   GET  ?a=chave                  {existe, criada, usada, gravacoes}
//   POST ?a=chave {acao: 'gerar'}  {chave} (só agora) · {acao: 'apagar'} {ok}
require __DIR__ . '/../inicio/_comum.php';

$BASE = $RAIZ . '/memoria';
$HIST = $RAIZ . '/memoria-historico';
$ARQ_CHAVE = $RAIZ . '/memoria-ia.json';
$ARQ_LOG = $RAIZ . '/memoria-ia-log.json';
const GRUPOS = ['geral', 'perfil', 'app'];
const LADOS = ['oficial', 'ia', 'log'];
const LADOS_IA = ['ia', 'log'];
const MAX_NOTA = 2 * 1024 * 1024;

function nomeOk($v): string {
  $n = preg_replace('/[\\\\\/:*?"<>|\x00-\x1f]+/u', ' ', (string)$v);
  $n = trim(preg_replace('/\s+/u', ' ', $n), " .\t");
  return mb_substr($n, 0, 120);
}
function itemOk($v): string { $v = (string)$v; return preg_match('/^[a-z0-9][a-z0-9_-]{0,60}$/', $v) ? $v : ''; }
function partes(string $id): ?array {
  $p = explode('/', $id);
  if (count($p) !== 4) return null;
  [$g, $i, $l, $n] = $p;
  if (!in_array($g, GRUPOS, true) || !in_array($l, LADOS, true) || itemOk($i) === '' || $n === '' || nomeOk($n) !== $n) return null;
  if ($g === 'geral' && $i !== 'geral') return null;
  return [$g, $i, $l, $n];
}
function arquivo(string $id): string { global $BASE; return $BASE . '/' . $id . '.md'; }
function semMd(string $s): string {
  $s = preg_replace('/^---\n[\s\S]*?\n---[ \t]*\n?/', '', str_replace(["\r\n", "\r"], "\n", $s));
  $s = preg_replace('/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?(\n\1[ \t]*(?=\n|$)|$)/m', '', $s);
  $s = preg_replace('/!\[\[[^\]]*\]\]/u', '', $s);
  $s = preg_replace_callback('/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/u', fn($m) => $m[2] ?? $m[1], $s);
  $s = preg_replace('/\[([^\]]+)\]\([^)]*\)/u', '$1', $s);
  $s = preg_replace('/<[^>]+>/u', '', $s);
  $s = preg_replace('/(\*\*|__|~~|==|`)/u', '', $s);
  $s = preg_replace('/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)/m', '', $s);
  $s = preg_replace('/^\s*\|?[\s:|-]+\|?\s*$/m', '', $s);
  return html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}
function resumo(string $md): array {
  $plano = semMd($md);
  $r = '';
  foreach (explode("\n", $plano) as $ln) {
    $ln = trim(preg_replace('/\s+/u', ' ', str_replace('|', ' ', $ln)));
    if ($ln === '' || preg_match('/^#\S+$/u', $ln) || $ln === '---') continue;
    $r .= ($r === '' ? '' : ' ') . $ln;
    if (mb_strlen($r) > 220) break;
  }
  preg_match_all('/[\p{L}\p{N}]+(?:[\'’-][\p{L}\p{N}]+)*/u', $plano, $pal);
  return ['resumo' => mb_substr($r, 0, 220), 'palavras' => count($pal[0])];
}
function meta(string $id, string $arq): array {
  [$g, $i, $l, $n] = partes($id);
  $md = (string)@file_get_contents($arq);
  return ['id' => $id, 'grupo' => $g, 'item' => $i, 'lado' => $l, 'nome' => $n, 'mudado' => date('c', (int)filemtime($arq))] + resumo($md);
}
function todas(): array {
  global $BASE;
  $out = [];
  foreach (glob($BASE . '/*/*/*/*.md') ?: [] as $arq) {
    $id = substr($arq, strlen($BASE) + 1, -3);
    if (partes($id)) $out[] = meta($id, $arq);
  }
  return $out;
}
// a versão anterior de uma nota, antes da IA gravar por cima ou renomear
function guardarAnterior(string $id, string $md): void {
  global $HIST;
  if (!is_dir($HIST)) @mkdir($HIST, 0700, true);
  @file_put_contents($HIST . '/' . date('Y-m-d His') . ' ' . str_replace('/', ' · ', $id) . '.md', $md, LOCK_EX);
}
function registrarUso(string $acao, string $id): void {
  global $ARQ_LOG, $ARQ_CHAVE;
  $log = ler($ARQ_LOG);
  $log[] = ['quando' => date('c'), 'acao' => $acao, 'id' => $id, 'ip' => (string)($_SERVER['REMOTE_ADDR'] ?? '')];
  if (count($log) > 1000) $log = array_slice($log, -1000);
  gravar($ARQ_LOG, $log);
  $c = ler($ARQ_CHAVE);
  if ($c) { $c['gravacoes'] = (int)($c['gravacoes'] ?? 0) + 1; gravar($ARQ_CHAVE, $c); }
}
// lugar da IA (como na tela): integris = geral/geral · memor = app/memoria · <app> = app/<id>
function grupoItem(string $lugar): ?array {
  if ($lugar === 'integris') return ['geral', 'geral'];
  if ($lugar === 'memor') return ['app', 'memoria'];
  return itemOk($lugar) !== '' ? ['app', $lugar] : null;
}
function gravarNota(string $novo, string $md): void {
  $dir = dirname(arquivo($novo));
  if (!is_dir($dir) && !@mkdir($dir, 0700, true)) falha('Não consegui criar a pasta da nota.', 500);
  if (file_put_contents(arquivo($novo), $md, LOCK_EX) === false) falha('Não consegui gravar a nota.', 500);
}

$a = (string)($_GET['a'] ?? '');

/* ---------- a chave (tela de Configurações, com o login do Marlon) ---------- */
if ($a === 'chave') {
  $uid = usuario();
  if (!in_array($uid, ADMINS, true)) falha('A Memor.ia é só do Marlon.', 403);
  if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $acao = (string)(corpo()['acao'] ?? '');
    $t = travar();
    if ($acao === 'gerar') {
      $chave = 'mia_' . bin2hex(random_bytes(24));
      gravar($ARQ_CHAVE, ['hash' => hash('sha256', $chave), 'criada' => date('c'), 'usada' => '', 'gravacoes' => 0]);
      @chmod($ARQ_CHAVE, 0600);
      resp(['chave' => $chave]);
    }
    if ($acao === 'apagar') { @unlink($ARQ_CHAVE); resp(['ok' => true]); }
    falha('Ação desconhecida.');
  }
  $c = ler($ARQ_CHAVE);
  resp(['existe' => !empty($c['hash']), 'criada' => (string)($c['criada'] ?? ''), 'usada' => (string)($c['usada'] ?? ''), 'gravacoes' => (int)($c['gravacoes'] ?? 0)]);
}

/* ---------- a IA, com a chave ---------- */
$chave = (string)($_SERVER['HTTP_X_MEMORIA_TOKEN'] ?? '');
$c = ler($ARQ_CHAVE);
if ($chave === '' || empty($c['hash']) || !hash_equals((string)$c['hash'], hash('sha256', $chave))) { usleep(300000); falha('Chave da IA inválida.', 401); }
if (substr((string)($c['usada'] ?? ''), 0, 13) !== date('Y-m-d\TH')) { $t = travar(); $c = ler($ARQ_CHAVE); if ($c) { $c['usada'] = date('c'); gravar($ARQ_CHAVE, $c); } unset($t); }

if ($a === 'lista') resp(['notas' => todas()]);

if ($a === 'nota') {
  $id = (string)($_GET['id'] ?? '');
  if (!partes($id) || !is_file(arquivo($id))) falha('Nota não encontrada.', 404);
  $md = (string)file_get_contents(arquivo($id));
  resp(['nota' => meta($id, arquivo($id)), 'md' => $md, 'versao' => md5($md)]);
}

if ($a === 'busca') {
  $q = trim((string)($_GET['q'] ?? ''));
  if (mb_strlen($q) < 2) resp([]);
  $norm = fn($s) => mb_strtolower(preg_replace('/\p{Mn}/u', '', \Normalizer::normalize((string)$s, \Normalizer::FORM_D)));
  $termos = array_filter(preg_split('/\s+/u', $norm($q)));
  $out = [];
  foreach (todas() as $n) {
    $plano = preg_replace('/[ \t]+/u', ' ', semMd((string)file_get_contents(arquivo($n['id']))));
    $pn = $norm($plano); $nn = $norm($n['nome']);
    $ok = true;
    foreach ($termos as $t) if (mb_strpos($pn, $t) === false && mb_strpos($nn, $t) === false) { $ok = false; break; }
    if (!$ok) continue;
    $trechos = [];
    foreach (explode("\n", $plano) as $ln) {
      $ln = trim($ln); if ($ln === '') continue;
      $ln2 = $norm($ln);
      foreach ($termos as $t) if (($p = mb_strpos($ln2, $t)) !== false) { $ini = max(0, $p - 60); $trechos[] = ($ini ? '…' : '') . mb_substr($ln, $ini, 200); break; }
      if (count($trechos) >= 3) break;
    }
    $out[] = ['id' => $n['id'], 'trechos' => $trechos];
  }
  resp($out);
}

if ($a === 'skills') {
  $s = ler($BASE . '/skills.json');
  resp($s ?: ['gerado' => '', 'skills' => []]);
}

if ($a === 'salvar' && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  $cp = corpo();
  $t = travar();
  $id = (string)($cp['id'] ?? '');
  $antes = '';
  if ($id !== '') {
    $pp = partes($id);
    if (!$pp || !is_file(arquivo($id))) falha('Nota não encontrada.', 404);
    [$g, $i, $l, $n] = $pp;
    if (!in_array($l, LADOS_IA, true)) falha('A IA só grava em Orientações e Logs.', 403);
    $antes = (string)file_get_contents(arquivo($id));
    if ((string)($cp['versao'] ?? '') !== md5($antes)) resp(['erro' => 'A nota mudou em outro lugar.', 'mudou' => true, 'md' => $antes, 'versao' => md5($antes)], 409);
  } else {
    $g = (string)($cp['grupo'] ?? ''); $i = $g === 'geral' ? 'geral' : ($g === 'perfil' ? (itemOk($cp['item'] ?? '') ?: 'perfis') : itemOk($cp['item'] ?? '')); $l = (string)($cp['lado'] ?? ''); $n = '';
    if (!in_array($g, GRUPOS, true) || $i === '') falha('Lugar da nota inválido.');
    if (!in_array($l, LADOS_IA, true)) falha('A IA só grava em Orientações e Logs.', 403);
  }
  if (!isset($cp['md'])) falha('Falta o texto da nota.');
  $md = str_replace(["\r\n", "\r"], "\n", (string)$cp['md']);
  if (strlen($md) > MAX_NOTA) falha('A nota passou de 2 MB.');
  $nome = isset($cp['nome']) ? nomeOk($cp['nome']) : $n;
  if ($nome === '') $nome = $n !== '' ? $n : 'Sem título';
  $lado = isset($cp['lado']) ? (string)$cp['lado'] : $l;
  if (!in_array($lado, LADOS_IA, true)) falha('A IA só grava em Orientações e Logs.', 403);
  $novo = "$g/$i/$lado/$nome";
  if ($novo !== $id) for ($k = 2, $base = $nome; is_file(arquivo($novo)); $k++) { $nome = "$base $k"; $novo = "$g/$i/$lado/$nome"; }
  if ($id !== '' && $antes !== $md) guardarAnterior($id, $antes);
  gravarNota($novo, $md);
  if ($id !== '' && $novo !== $id) { if ($antes === $md) guardarAnterior($id, $antes); @unlink(arquivo($id)); }
  registrarUso($id === '' ? 'criou' : ($novo !== $id ? 'renomeou' : 'gravou'), $novo);
  resp(['nota' => meta($novo, arquivo($novo)), 'versao' => md5($md), 'antes' => $id]);
}

if ($a === 'registrar' && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  $cp = corpo();
  $gi = grupoItem((string)($cp['lugar'] ?? ''));
  if (!$gi) falha('Lugar inválido (integris, memor ou o id do app).');
  $assunto = nomeOk($cp['assunto'] ?? '');
  $texto = trim(str_replace(["\r\n", "\r"], "\n", (string)($cp['texto'] ?? '')));
  if ($assunto === '' || $texto === '') falha('Falta o assunto ou o texto.');
  $t = travar();
  [$g, $i] = $gi;
  $id = "$g/$i/log/" . nomeOk(date('Y.m.d') . ' ' . $assunto);
  $antes = is_file(arquivo($id)) ? (string)file_get_contents(arquivo($id)) : '';
  $md = $antes === '' ? $texto . "\n" : rtrim($antes) . "\n\n" . $texto . "\n";
  if (strlen($md) > MAX_NOTA) falha('O log passou de 2 MB.');
  if ($antes !== '') guardarAnterior($id, $antes);
  gravarNota($id, $md);
  registrarUso($antes === '' ? 'criou' : 'acrescentou', $id);
  resp(['nota' => meta($id, arquivo($id)), 'versao' => md5($md)]);
}

falha('Ação desconhecida.');
