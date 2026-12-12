<?php
/* Painéis (12/12/2026): rotas do Admin, com o login do Integris (X-Sessao ou Authorization: Bearer, o JWT do Supabase).
   O painel principal (a TV de hoje) continua publicando pelo dados.php?doc=publicado; aqui ficam os painéis novos e
   os aparelhos.
     GET  ?a=lista                         {paineis: [{id, nome, tipo, arquivado, versao, publicadoEm, aparelhos}]}
     GET  ?a=publicado&p=<painel>          o publicado do painel (TV de hoje = publicado.json)
     POST ?a=publicar&p=<painel> {db}      grava o publicado de um painel novo (a anterior fica em historico/)
     GET  ?a=aparelhos                     {aparelhos: [...], codigos: [{codigo, painel, tipo, vence, origem}]}
     POST ?a=codigo {painel, tipo}         código de 6 números para digitar no aparelho (vale 15 min)
     POST ?a=aprovar {codigo, painel, nome} aprova o código que o aparelho está mostrando
     POST ?a=aparelho {id, nome?, painel?} renomeia ou troca o painel de um aparelho
     POST ?a=desconectar {id}              corta o acesso do aparelho (o token deixa de valer na hora)
     POST ?a=cancelar {codigo}             apaga um código que ainda não foi usado */
declare(strict_types=1);
require __DIR__ . '/_paineis.php';

// o login é o do Integris (inicio/_comum.php): o Admin manda o JWT também em X-Sessao
if (empty($_SERVER['HTTP_X_SESSAO']) && preg_match('/^Bearer\s+(\S+)/', (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? ''), $m))
  $_SERVER['HTTP_X_SESSAO'] = $m[1];
require PN_APP . '/../inicio/_comum.php';
$uid = usuario();
if (!in_array($uid, ADMINS, true)) pn_erro('Só quem cuida do Painel mexe aqui.', 403);

$a = (string)($_GET['a'] ?? '');
$post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';

if ($a === 'lista') {
  $ap = pn_aparelhos();
  $out = [];
  foreach (pn_paineis() as $id => $p) {
    $arq = pn_arqPublicado($id);
    $n = count(array_filter($ap['aparelhos'], fn($x) => ($x['painel'] ?? '') === $id && empty($x['revogado'])));
    $out[] = $p + ['versao' => pn_versao($id), 'publicadoEm' => is_file($arq) ? date('c', (int)filemtime($arq)) : '', 'aparelhos' => $n];
  }
  pn_json(['paineis' => $out]);
}

if ($a === 'publicado') {
  $p = pn_idOk($_GET['p'] ?? '');
  if ($p === '' || !isset(pn_paineis()[$p])) pn_erro('Painel não encontrado.', 404);
  $arq = pn_arqPublicado($p);
  if (!is_file($arq)) pn_json(null);
  header('ETag: "' . md5_file($arq) . '"');
  pn_json(pn_ler($arq));
}

if ($a === 'publicar' && $post) {
  $p = pn_idOk($_GET['p'] ?? '');
  $paineis = pn_paineis();
  if ($p === '' || !isset($paineis[$p])) pn_erro('Painel não encontrado. Salve o rascunho antes de publicar.', 404);
  if ($p === PN_PRINCIPAL) pn_erro('O painel principal publica pelo dados.php.', 400);
  $db = pn_corpo();
  if (!isset($db['canais']) || !is_array($db['canais'])) pn_erro('Publicação sem canais.');
  $db['painel'] = ['id' => $p, 'nome' => $paineis[$p]['nome'], 'tipo' => $paineis[$p]['tipo']];
  $db['publicadoEm'] = date('c');
  $t = pn_travar();
  $arq = pn_arqPublicado($p);
  if (is_file($arq)) {
    $h = dirname($arq) . '/historico';
    if (!is_dir($h)) @mkdir($h, 0700, true);
    @copy($arq, $h . '/' . date('Y-m-d His') . ' publicado.json');
    $velhos = glob($h . '/*.json') ?: [];
    if (count($velhos) > 60) { sort($velhos); foreach (array_slice($velhos, 0, count($velhos) - 60) as $v) @unlink($v); }
  }
  pn_gravar($arq, $db);
  pn_json(['ok' => true, 'versao' => md5_file($arq), 'publicadoEm' => $db['publicadoEm']]);
}

if ($a === 'aparelhos') {
  $ap = pn_aparelhos();
  pn_json(['aparelhos' => array_map('pn_aparelhoPublico', $ap['aparelhos']),
    'codigos' => array_map(fn($c) => ['codigo' => $c['codigo'], 'painel' => $c['painel'] ?? '', 'tipo' => $c['tipo'] ?? '', 'vence' => date('c', (int)$c['vence']),
      'origem' => $c['origem'] ?? '', 'aparelho' => $c['info'] ?? null], array_values(array_filter($ap['codigos'], fn($c) => ($c['origem'] ?? '') === 'admin')))]);
}

if ($a === 'codigo' && $post) {
  $c = pn_corpo();
  $p = pn_idOk($c['painel'] ?? '');
  $paineis = pn_paineis();
  if ($p === '' || !isset($paineis[$p])) pn_erro('Escolha um painel salvo.', 404);
  if (!empty($paineis[$p]['arquivado'])) pn_erro('O painel está arquivado.');
  $tipo = in_array($c['tipo'] ?? '', PN_APARELHOS, true) ? $c['tipo'] : 'navegador';
  $t = pn_travar();
  $ap = pn_aparelhos();
  if (count(array_filter($ap['codigos'], fn($x) => ($x['origem'] ?? '') === 'admin')) >= 20) pn_erro('Códigos demais abertos. Espere alguns minutos.', 429);
  $cod = ['codigo' => pn_novoCodigo($ap['codigos']), 'painel' => $p, 'tipo' => $tipo, 'origem' => 'admin', 'por' => $uid, 'criado' => time(), 'vence' => time() + PN_CODIGO_MIN * 60];
  $ap['codigos'][] = $cod;
  pn_gravar(pn_arqAparelhos(), $ap);
  pn_json(['codigo' => $cod['codigo'], 'vence' => date('c', $cod['vence']), 'painel' => $p, 'tipo' => $tipo]);
}

if ($a === 'aprovar' && $post) {
  $c = pn_corpo();
  $codigo = preg_replace('/\D+/', '', (string)($c['codigo'] ?? ''));
  $p = pn_idOk($c['painel'] ?? '');
  $paineis = pn_paineis();
  if ($p === '' || !isset($paineis[$p])) pn_erro('Escolha um painel salvo.', 404);
  $t = pn_travar();
  $ap = pn_aparelhos();
  $i = null;
  foreach ($ap['codigos'] as $k => $x) if (($x['origem'] ?? '') === 'aparelho' && hash_equals((string)$x['codigo'], $codigo) && empty($x['token'])) $i = $k;
  if ($i === null) pn_erro('Código não encontrado ou vencido. Confira o número na tela do aparelho.', 404);
  $info = (array)($ap['codigos'][$i]['info'] ?? []);
  if (!empty($c['nome'])) $info['nome'] = $c['nome'];
  [$token, $novo] = pn_criarAparelho($ap, $p, $info);
  // o aparelho busca o token na próxima consulta (esperar); depois disso o código some
  $ap['codigos'][$i]['token'] = $token;
  $ap['codigos'][$i]['aparelho'] = $novo['id'];
  $ap['codigos'][$i]['vence'] = time() + 300;
  pn_gravar(pn_arqAparelhos(), $ap);
  pn_json(['ok' => true, 'aparelho' => pn_aparelhoPublico($novo)]);
}

if ($a === 'aparelho' && $post) {
  $c = pn_corpo();
  $t = pn_travar();
  $ap = pn_aparelhos();
  foreach ($ap['aparelhos'] as &$x) {
    if (($x['id'] ?? '') !== (string)($c['id'] ?? '')) continue;
    if (isset($c['nome'])) $x['nome'] = pn_texto($c['nome'], 40) ?: $x['nome'];
    if (isset($c['painel'])) { $p = pn_idOk($c['painel']); if ($p === '' || !isset(pn_paineis()[$p])) pn_erro('Painel não encontrado.', 404); $x['painel'] = $p; }
    pn_gravar(pn_arqAparelhos(), $ap);
    pn_json(['ok' => true, 'aparelho' => pn_aparelhoPublico($x)]);
  }
  pn_erro('Aparelho não encontrado.', 404);
}

if ($a === 'desconectar' && $post) {
  $id = (string)(pn_corpo()['id'] ?? '');
  $t = pn_travar();
  $ap = pn_aparelhos();
  foreach ($ap['aparelhos'] as &$x) {
    if (($x['id'] ?? '') !== $id) continue;
    $x['hash'] = '';                       // o token deixa de valer na hora
    $x['revogado'] = date('c');
    pn_gravar(pn_arqAparelhos(), $ap);
    pn_json(['ok' => true, 'aparelho' => pn_aparelhoPublico($x)]);
  }
  pn_erro('Aparelho não encontrado.', 404);
}

if ($a === 'cancelar' && $post) {
  $codigo = preg_replace('/\D+/', '', (string)(pn_corpo()['codigo'] ?? ''));
  $t = pn_travar();
  $ap = pn_aparelhos();
  $ap['codigos'] = array_values(array_filter($ap['codigos'], fn($x) => !(($x['origem'] ?? '') === 'admin' && (string)$x['codigo'] === $codigo)));
  pn_gravar(pn_arqAparelhos(), $ap);
  pn_json(['ok' => true]);
}

pn_erro('Ação desconhecida.');
