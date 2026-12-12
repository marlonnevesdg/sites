<?php
/* Integris Launcher: quais apps ele instala, a versão de cada um e os arquivos de cada pacote (09/12/2026).
   - Um pacote é uma pasta do site (app_tarefas_nova, inicio...). O Launcher baixa cada arquivo pelo endereço
     normal do site, então as regras do .htaccess continuam valendo; aqui só se lista o que já é público.
   - Só arquivos de tela (html, js, css, imagens, fontes, wasm). Nunca php, json, md, ocultos, # ou backups.
   - A versão (1.N) sobe sozinha quando o conteúdo de um pacote muda.
   Rotas: ?a=apps e ?a=pacote&p= (com o login, X-Sessao) · ?a=launcher (público: a página de download usa). */
declare(strict_types=1);
require __DIR__ . '/../inicio/_comum.php';

$SITE = realpath(__DIR__ . '/..');                       // public_html
$ARQ_VERSOES = $RAIZ . '/launcher-versoes.json';         // {pacote: {hash, n, mudado}}
$ARQ_CACHE = $RAIZ . '/launcher-cache.json';             // {caminho: [tamanho, mtime, md5]}

/* Os apps desta leva (Sistema, Vida e o Player). O endereço vem do catálogo (inicio/js/apps.js); este é o reserva. */
const APPS_LAUNCHER = [
  'memoria' => '/app_memoria/', 'explorer' => '/app_explorer/#inicio', 'projetos' => '/app_projetos_novo/',
  'usuarios' => '/app_usuarios/', 'perfis' => '/app_perfis/',
  'tarefas' => '/app_tarefas_nova/', 'calendario' => '/app_calendario/', 'habitos' => '/app_habitos_nova/',
  'timeline' => '/app_timeline_nova/', 'financas' => '/app_financas/', 'armazem' => '/app_armazem/',
  'receitas' => '/app_receitas/', 'produtos' => '/app_produtos/produtos.html', 'contatos' => '/app_contatos/',
  'locais' => '/app_locais/', 'saude' => '/app_saude/',
  'videos' => '/app_videos/',
  // 12/12/2026, pedido do Marlon: os apps de criar e os da tela inicial que faltavam
  'imagens' => '/app_midias/', 'inspiracoes' => '/app_inspiracoes/', 'lembrancas' => '/app_lembrancas/',
  'ebook' => '/app_ebook/editor-livros.html', 'anotar' => '/app_anotar/', 'bateria' => '/app_bateria/',
  'photoedit' => '/app_videos/photoedit/', 'videoedit' => '/app_videos/videoedit/',
];
/* Apps espelho (só uma janela do site no Launcher, nada instalado). Também dá para marcar no apps.js com launcher: 'espelho'.
   O endereço pode ser de outro subdomínio do Integris (o Leitor fica em lifebooks.life-dev.online). */
const APPS_ESPELHO = [
  'publish' => '/app_publish/',
  'leitor' => 'https://lifebooks.life-dev.online/leitor/',
];
/* Tipos de arquivo que cada app abre (12/12/2026, pedido do Marlon: o app instalado pode virar o padrão do computador
   para eles). O Launcher põe o app no "Abrir com" do Mac e do Windows; "Abrir … com o app" (no ⋯ do cartão) faz dele o padrão.
   Fora o .ts (é também código TypeScript). Mesmas listas do PhotoEdit (EXT_IMG) e do Player (EXT_VIDEO / EXT_FOTO_EDITAVEL). */
const ABRE_FOTOS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp'];
const ABRE_VIDEOS = ['mp4', 'm4v', 'mov', 'mkv', 'webm', 'avi', 'wmv', 'mpg', 'mpeg', 'flv', '3gp', 'ogv'];
const APPS_ABREM = [
  'photoedit' => ABRE_FOTOS,
  'videoedit' => ABRE_VIDEOS,
  'videos' => [...ABRE_VIDEOS, ...ABRE_FOTOS],
];
function enderecoDeFora(string $url): bool { return (bool)preg_match('#^https://([a-z0-9-]+\.)+life-dev\.online/#', $url); }
const EXTENSOES = ['html', 'htm', 'js', 'mjs', 'css', 'svg', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'ico', 'avif',
  'woff', 'woff2', 'ttf', 'otf', 'wasm', 'task', 'mp3', 'wav', 'ogg'];
const MAX_ARQUIVO = 40 * 1024 * 1024;
const MAX_PACOTE = 150 * 1024 * 1024;

function pacoteOk(string $p): bool { return (bool)preg_match('/^(inicio|app_[a-z0-9_]{1,40})$/', $p); }

/* Endereço de cada app no catálogo: { id: 'x', ... url: '/app_x/' } numa linha só.
   Entram os desta leva (APPS_LAUNCHER) e qualquer app com launcher: true na linha dele no apps.js (apps novos). */
function enderecos(): array {
  global $SITE;
  $saida = APPS_LAUNCHER + APPS_ESPELHO;
  $esp = espelhos();
  $js = @file_get_contents($SITE . '/inicio/js/apps.js');
  if ($js !== false && preg_match_all("/\\{\\s*id:\\s*'([a-z0-9_]+)'([^\\n]*)/", $js, $m, PREG_SET_ORDER)) {
    foreach ($m as [, $id, $linha]) {
      // espelho em outro subdomínio do Integris: o endereço vem inteiro
      if (isset($esp[$id]) && preg_match("/\\burl:\\s*'(https:[^']*)'/", $linha, $u) && enderecoDeFora($u[1])) { $saida[$id] = $u[1]; continue; }
      if (!preg_match("/\\burl:\\s*'(\\/[^']*)'/", $linha, $u) || !pacoteOk(explode('/', $u[1])[1] ?? '')) continue;
      if (isset($saida[$id]) || preg_match('/\\blauncher:\\s*(true|\'espelho\')/', $linha)) $saida[$id] = $u[1];
    }
  }
  return $saida;
}

/* Apps espelho: launcher: 'espelho' na linha do app em inicio/js/apps.js.
   No Launcher eles não instalam nada: a janela abre o site direto (sempre a versão do site). */
function espelhos(): array {
  global $SITE;
  $js = (string)@file_get_contents($SITE . '/inicio/js/apps.js');
  preg_match_all("/\\{\\s*id:\\s*'([a-z0-9_]+)'[^\\n]*\\blauncher:\\s*'espelho'/", $js, $m);
  return array_fill_keys(array_keys(APPS_ESPELHO), true) + array_fill_keys($m[1], true);
}

/* Nome, grupo, ícone, cor e descrição de cada app, e os nomes dos grupos, lidos do catálogo (inicio/js/apps.js).
   Cada app ocupa duas linhas: { id: 'x', nome: 'X', grupo: 'g', ... } e, na de baixo, desc: '...' */
function catalogo(): array {
  global $SITE;
  $js = (string)@file_get_contents($SITE . '/inicio/js/apps.js');
  $txt = fn($s) => stripslashes($s);
  $grupos = []; $apps = [];
  if (preg_match_all("/\\{\\s*id:\\s*'([a-z0-9_]+)',\\s*nome:\\s*'([^']+)'\\s*\\}/", $js, $m, PREG_SET_ORDER))
    foreach ($m as [, $id, $nome]) $grupos[$id] = $nome;
  if (preg_match_all("/\\{\\s*id:\\s*'([a-z0-9_]+)'([^\\n]*)\\n\\s*desc:\\s*'((?:[^'\\\\]|\\\\.)*)'/", $js, $m, PREG_SET_ORDER)) {
    foreach ($m as [, $id, $linha, $desc]) {
      $c = ['desc' => $txt($desc)];
      foreach (['nome', 'grupo', 'icone', 'cor'] as $k)
        if (preg_match("/\\b$k:\\s*'((?:[^'\\\\]|\\\\.)*)'/", $linha, $x)) $c[$k] = $txt($x[1]);
      $apps[$id] = $c;
    }
  }
  return [$grupos, $apps];
}

/* Os pacotes de um app: a pasta dele e o inicio (comum a todos). */
function pacotesDoApp(string $url): array {
  $pasta = explode('/', $url)[1] ?? '';
  return pacoteOk($pasta) ? [$pasta, 'inicio'] : [];
}
/* Arquivos de outras pastas de app que a página de entrada usa (ex.: /app_tarefas_nova/tarefas.css):
   entram no pacote do app um por um, sem trazer a outra pasta inteira. */
function extrasDoPacote(string $pacote): array {
  global $SITE;
  if ($pacote === 'inicio') return [];
  foreach (enderecos() as $url) {
    if ((explode('/', $url)[1] ?? '') !== $pacote) continue;
    $arq = parse_url($url, PHP_URL_PATH) ?: '/';
    if (substr($arq, -1) === '/') $arq .= 'index.html';
    $html = @file_get_contents($SITE . $arq);
    if ($html === false || !preg_match_all('/(?:src|href)\s*=\s*["\']\/((app_[a-z0-9_]+)\/[^"\'?#]+)/i', $html, $m, PREG_SET_ORDER)) return [];
    $saida = [];
    foreach ($m as [, $rel, $pasta]) {
      if ($pasta === $pacote || !pacoteOk($pasta) || strpos($rel, '..') !== false) continue;
      if (!in_array(strtolower(pathinfo($rel, PATHINFO_EXTENSION)), EXTENSOES, true) || !is_file("$SITE/$rel")) continue;
      $saida[$rel] = true;
    }
    return array_keys($saida);
  }
  return [];
}

/* Arquivos de tela de uma pasta: [[caminho, tamanho, md5], ...]. O md5 fica guardado enquanto o arquivo não muda. */
function arquivosDe(string $pacote, array &$cache, bool &$mudouCache): array {
  global $SITE;
  $base = "$SITE/$pacote";
  if (!is_dir($base)) return [];
  $saida = []; $total = 0;
  $it = new RecursiveIteratorIterator(new RecursiveCallbackFilterIterator(
    new RecursiveDirectoryIterator($base, FilesystemIterator::SKIP_DOTS),
    function ($f) {
      $n = $f->getFilename();
      if ($n[0] === '.' || $n[0] === '#' || $f->isLink()) return false;
      if (preg_match('/bak|backup|bkp|~$|^antigo|^old$|^teste/i', $n)) return false;
      if ($f->isDir()) return true;
      return in_array(strtolower($f->getExtension()), EXTENSOES, true) && $f->getSize() <= MAX_ARQUIVO;
    }), RecursiveIteratorIterator::LEAVES_ONLY);
  foreach ($it as $f) {
    $rel = $pacote . '/' . str_replace('\\', '/', substr($f->getPathname(), strlen($base) + 1));
    if (!preg_match('#^[\w\-./ ()\[\]À-ÿ+,]+$#u', $rel) || strpos($rel, '..') !== false) continue;
    $tam = $f->getSize(); $mt = $f->getMTime();
    $c = $cache[$rel] ?? null;
    if (!$c || $c[0] !== $tam || $c[1] !== $mt) { $c = [$tam, $mt, (string)md5_file($f->getPathname())]; $cache[$rel] = $c; $mudouCache = true; }
    $total += $tam;
    if ($total > MAX_PACOTE) break;
    $saida[] = [$rel, $tam, $c[2]];
  }
  foreach (extrasDoPacote($pacote) as $rel) {
    $abs = "$SITE/$rel"; $tam = (int)filesize($abs); $mt = (int)filemtime($abs);
    if ($tam > MAX_ARQUIVO) continue;
    $c = $cache[$rel] ?? null;
    if (!$c || $c[0] !== $tam || $c[1] !== $mt) { $c = [$tam, $mt, (string)md5_file($abs)]; $cache[$rel] = $c; $mudouCache = true; }
    $saida[] = [$rel, $tam, $c[2]];
  }
  usort($saida, fn($a, $b) => strcmp($a[0], $b[0]));
  return $saida;
}

/* Lê os pacotes pedidos, atualiza as versões e devolve {pacote: {versao, hash, mudado, arquivos, tamanho, lista}}. */
function pacotes(array $nomes): array {
  global $ARQ_VERSOES, $ARQ_CACHE;
  $t = travar();
  $cache = ler($ARQ_CACHE); $versoes = ler($ARQ_VERSOES);
  $mudouCache = false; $mudouVersao = false; $saida = [];
  foreach (array_unique($nomes) as $p) {
    $lista = arquivosDe($p, $cache, $mudouCache);
    if (!$lista) continue;
    $hash = md5(implode("\n", array_map(fn($a) => $a[0] . ':' . $a[2], $lista)));
    $v = $versoes[$p] ?? null;
    if (!$v) { $v = ['hash' => $hash, 'n' => 0, 'mudado' => date('c')]; $mudouVersao = true; }
    elseif ($v['hash'] !== $hash) { $v = ['hash' => $hash, 'n' => (int)$v['n'] + 1, 'mudado' => date('c')]; $mudouVersao = true; }
    $versoes[$p] = $v;
    $saida[$p] = ['versao' => '1.' . $v['n'], 'hash' => $hash, 'mudado' => $v['mudado'], 'arquivos' => count($lista),
      'tamanho' => array_sum(array_column($lista, 1)), 'lista' => $lista];
  }
  if ($mudouCache) gravar($ARQ_CACHE, $cache);
  if ($mudouVersao) gravar($ARQ_VERSOES, $versoes);
  unset($t);
  return $saida;
}

function launcher(): array {
  $l = ler(__DIR__ . '/launcher.json');
  return $l ?: ['versao' => '', 'windows' => null, 'mac' => null];
}

$a = (string)($_GET['a'] ?? '');
header('Cache-Control: no-store');

if ($a === 'launcher') resp(launcher());

// daqui para baixo, só com o login do Integris (ou a chave da IA da Memor.ia, só para conferir a lista)
$chaveIA = (string)($_SERVER['HTTP_X_MEMORIA_TOKEN'] ?? '');
$hashIA = (string)(ler($RAIZ . '/memoria-ia.json')['hash'] ?? '');
if (!($chaveIA !== '' && $hashIA !== '' && hash_equals($hashIA, hash('sha256', $chaveIA)))) usuario();

if ($a === 'apps') {
  $apps = []; $esp = espelhos(); $espelho = []; $saida = [];
  foreach (enderecos() as $id => $url) {
    if (isset($esp[$id])) {
      if (enderecoDeFora($url)) { $saida[] = ['id' => $id, 'tipo' => 'espelho', 'entrada' => $url, 'pacotes' => [], 'versao' => null, 'mudado' => null, 'tamanho' => 0]; continue; }
      $espelho[$id] = ['id' => $id, 'tipo' => 'espelho', 'entrada' => $url, 'pacotes' => [], 'pasta' => explode('/', $url)[1] ?? ''];
      continue;
    }
    $apps[$id] = ['id' => $id, 'entrada' => $url, 'pacotes' => pacotesDoApp($url)];
  }
  $todos = [];
  foreach ($apps as $ap) $todos = array_merge($todos, $ap['pacotes']);
  $pk = pacotes($todos);
  // espelho: a versão é a da pasta no site, mas nada vira pacote para baixar
  $pkE = $espelho ? pacotes(array_column($espelho, 'pasta')) : [];
  foreach ($espelho as $ap) {
    $p = $ap['pasta']; unset($ap['pasta']);
    if (!isset($pkE[$p])) continue;
    $saida[] = $ap + ['versao' => $pkE[$p]['versao'], 'mudado' => $pkE[$p]['mudado'], 'tamanho' => 0];
  }
  foreach ($apps as $id => $ap) {
    $principal = $ap['pacotes'][0] ?? '';
    if (!isset($pk[$principal])) continue; // pasta ainda não está no site (ex.: o Player antes de subir)
    $ap['pacotes'] = array_values(array_filter($ap['pacotes'], fn($p) => isset($pk[$p])));
    $ap['versao'] = $pk[$principal]['versao'];
    $ap['mudado'] = $pk[$principal]['mudado'];
    $ap['tamanho'] = array_sum(array_map(fn($p) => $pk[$p]['tamanho'], $ap['pacotes']));
    $saida[] = $ap;
  }
  [$grupos, $cat] = catalogo();
  foreach ($saida as &$ap) {
    $c = $cat[$ap['id']] ?? [];
    $ap += ['nome' => $c['nome'] ?? $ap['id'], 'grupo' => $c['grupo'] ?? '', 'icone' => $c['icone'] ?? '', 'cor' => $c['cor'] ?? '', 'desc' => $c['desc'] ?? ''];
    if (isset(APPS_ABREM[$ap['id']]) && ($ap['tipo'] ?? '') !== 'espelho') $ap['abre'] = APPS_ABREM[$ap['id']];
  }
  unset($ap);
  $resumo = [];
  foreach ($pk as $p => $info) { unset($info['lista']); $resumo[$p] = $info; }
  resp(['apps' => $saida, 'grupos' => $grupos, 'pacotes' => $resumo, 'launcher' => launcher(), 'agora' => date('c')]);
}

/* Versões de todos os apps do catálogo, por tipo (12/12/2026, pedido do Marlon: o DEV mostra a versão de cada app):
   online = a pasta do app no site (1.N, sobe quando os arquivos mudam); pc = a mesma, para os apps que vão pelo Launcher
   (PC e Mac são a mesma versão); mobile = null até existir. Fica de fora app sem pasta no site e app que mora numa pasta
   de dentro de outro (VideoEdit e PhotoEdit, dentro do Player). */
if ($a === 'versoes') {
  $js = (string)@file_get_contents($SITE . '/inicio/js/apps.js');
  $todos = [];
  if (preg_match_all("/\\{\\s*id:\\s*'([a-z0-9_]+)'([^\\n]*)/", $js, $m, PREG_SET_ORDER)) {
    foreach ($m as [, $id, $linha]) {
      if (!preg_match("/\\burl:\\s*'(\\/[^'?#]*)/", $linha, $u)) continue;
      $partes = explode('/', $u[1]);                       // ['', 'app_x', 'pagina.html' ou '' ou 'sub', ...]
      if (!pacoteOk($partes[1] ?? '') || count(array_filter(array_slice($partes, 2), 'strlen')) > 1) continue;
      if (count($partes) > 3 || (isset($partes[2]) && $partes[2] !== '' && !preg_match('/\\.[a-z0-9]+$/i', $partes[2]))) continue;
      $todos[$id] = $partes[1];
    }
  }
  $launcher = enderecos();
  $pk = pacotes(array_values($todos));
  $saida = [];
  foreach ($todos as $id => $pasta) {
    if (!isset($pk[$pasta])) continue;
    $v = $pk[$pasta]['versao'];
    $saida[$id] = ['online' => $v, 'mudado' => $pk[$pasta]['mudado'], 'pc' => isset($launcher[$id]) ? $v : null, 'mobile' => null];
  }
  resp(['versoes' => $saida, 'launcher' => launcher(), 'agora' => date('c')]);
}

if ($a === 'pacote') {
  $p = (string)($_GET['p'] ?? '');
  if (!pacoteOk($p)) falha('Pacote inválido.');
  $pk = pacotes([$p]);
  if (!isset($pk[$p])) falha('Pacote não encontrado.', 404);
  resp(['pacote' => $p] + $pk[$p]);
}

falha('Ação desconhecida.');
