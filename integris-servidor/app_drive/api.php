<?php
/* Integris Drive online (12/12/2026): o mesmo app do PC, funcionando no life-dev.online.
   Os arquivos ficam no Google Drive, na pasta Integris que o próprio sistema criou (a chave é a do Painel:
   painel-dados/google.json, escopo drive.file, então só aparece o que o Integris criou):
     Integris › Integris Drive › <nome da conta> › <perfil> › » Triagem, « Lixeira, Imagens, Videos...
   No Google Drive as pastas não levam o LOCAL no nome (Memor.ia: Organização das pastas).
   - Oculto (começa com ponto), # (#Arquivados, #Particular...) e ≈ Backup não existem aqui: não são listados,
     não abrem e não dá para chegar neles pelo caminho, nem por endereço assinado.
   - Apagar leva para a « Lixeira do perfil com o caminho de onde saiu. Apagar de vez só no Integris Drive do PC.
   - Os arquivos chegam ao navegador por endereço assinado (HMAC, vale até o fim do dia seguinte), com Range.
   No servidor só ficam: integris-dados/drive-online.json (ids das pastas e ajustes de cada login) e drive-online-chave. */
declare(strict_types=1);
require __DIR__ . '/../inicio/_comum.php';

const DR_PASTA = 'application/vnd.google-apps.folder';
const DR_TRIAGEM = '» Triagem';
const DR_LIXEIRA = '« Lixeira';
const DR_BACKUP = '≈ Backup';
const DR_MAX_ITENS = 20000;
const DR_ESTRUTURA = [
  'Anotações' => ['Diário' => [], 'Louvores' => [], 'Músicas' => [], 'Receitas' => ['Doces' => [], 'Salgados' => []], 'Studios' => []],
  'Armazém' => [],
  'Áudios' => ['Louvores' => [], 'Músicas' => ['Clássicas' => [], 'Para sonorizar' => []], 'Partituras' => [], 'Sons' => [],
    'Vozes' => ['Aulas' => [], 'Narrações' => [], 'Outros' => [], 'Palestras' => [], 'Sermões' => []]],
  'Contatos' => [],
  'Desenvolvedor' => [],
  'Diagramas' => [],
  'Estudos' => ['Bíblicos' => []],
  'Financeiro' => [],
  'Fontes' => [],
  'Gráficos' => ['Aplicativos' => [], 'Design' => ['BrandKit' => [], 'Compartilhar' => [], 'PostDesign' => [], 'SlideDesign' => [], 'VideoDesign' => []]],
  'IA' => ['Arquivos' => [], 'Logs' => [], 'Skills' => []],
  'Imagens' => ['Anexos' => ['Receitas' => []], 'Conteúdos' => [], 'Estoque' => [], 'Ícones' => [], 'Inspirações' => [], 'Memórias' => [], 'Outros' => [], 'Prints' => [], 'Wallpapers' => []],
  'Informações' => [],
  'Interativos' => ['Artefatos' => [], 'Jogos' => [], 'Programas' => [], 'Sites' => []],
  'Links' => [],
  'Planilhas' => [],
  'Produtos' => [],
  'Projetos' => [],
  'Publicações' => ['Apostilas' => [], 'Contos' => [], 'HQs' => [], 'Livros' => [], 'Outros' => [], 'Revistas' => [], 'Roteiros' => []],
  'Saúde' => [],
  'Subs' => ['Perfis' => []],
  'Videos' => ['Anexos' => ['Receitas' => []], 'Aulas' => [], 'Composições' => [], 'Conteúdos' => [], 'Footages' => [], 'Inspirações' => [], 'Memórias' => []],
];

/* ---------- respostas e dados ---------- */
function dr_json($dados, int $cod = 200): void {
  http_response_code($cod);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function dr_erro(string $msg, int $cod = 400): void { dr_json(['erro' => $msg], $cod); }
function dr_corpo(): array { $c = json_decode((string)file_get_contents('php://input'), true); return is_array($c) ? $c : []; }
function dr_arq(): string { global $RAIZ; return $RAIZ . '/drive-online.json'; }
function dr_ler(): array { $d = is_file(dr_arq()) ? json_decode((string)file_get_contents(dr_arq()), true) : null; return is_array($d) ? $d : []; }
function dr_gravar(array $d): void {
  $tmp = dr_arq() . '.tmp' . bin2hex(random_bytes(3));
  if (file_put_contents($tmp, json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), LOCK_EX) === false || !rename($tmp, dr_arq())) { @unlink($tmp); dr_erro('Não consegui gravar.', 500); }
  @chmod(dr_arq(), 0600);
}
function dr_travar() {
  global $RAIZ;
  $f = fopen($RAIZ . '/.trava-drive-online', 'c');
  if (!$f || !flock($f, LOCK_EX)) dr_erro('Não consegui travar os dados.', 500);
  return $f;
}

/* ---------- as regras dos nomes (as mesmas do regras.js) ---------- */
function dr_semAcento(string $s): string {
  $s = class_exists('Normalizer') ? (string)Normalizer::normalize($s, Normalizer::FORM_D) : $s;
  $s = preg_replace('/\p{Mn}+/u', '', $s);
  return trim(preg_replace('/\s+/u', ' ', mb_strtolower($s)));
}
function dr_oculto(string $n): bool {
  return $n === '' || $n[0] === '.' || in_array(mb_strtolower($n), ['thumbs.db', 'desktop.ini'], true);
}
function dr_arquivado(string $n): bool { return $n !== '' && ($n[0] === '#' || stripos($n, '#arquivados') !== false || $n === DR_BACKUP); }
function dr_interno(string $n): bool { return (bool)preg_match('/\.player$|_thumb\.jpg$|\.crswap$/i', $n); }
/* nada disso existe para o Drive online: não lista, não abre, não chega pelo caminho */
function dr_bloqueado(string $n): bool { return dr_oculto($n) || dr_arquivado($n) || dr_interno($n); }
function dr_nomesDoPerfil(array $p): array { return array_values(array_filter([trim((string)($p['sigla'] ?? '')), trim((string)($p['nome'] ?? ''))], 'strlen')); }
function dr_localDoNome(string $n): string {
  return preg_match('/^(.+?) ([^ ]+)$/u', trim($n), $m) && preg_match('/^[A-Z0-9]{2,12}$/', $m[2]) && preg_match('/[A-Z]/', $m[2]) ? $m[2] : '';
}
function dr_ehPastaDoPerfil(string $nome, array $p): bool {
  $alvo = array_map('dr_semAcento', dr_nomesDoPerfil($p));
  if (!$alvo) return false;
  if (in_array(dr_semAcento($nome), $alvo, true)) return true;
  $l = dr_localDoNome($nome);
  return $l !== '' && in_array(dr_semAcento(substr(trim($nome), 0, -strlen($l))), $alvo, true);
}
function dr_areaDaPasta(string $nome, array $p): string {
  foreach (dr_nomesDoPerfil($p) as $pre) {
    if (dr_semAcento(mb_substr($nome, 0, mb_strlen($pre) + 3)) !== dr_semAcento($pre . ' - ')) continue;
    $resto = trim(mb_substr($nome, mb_strlen($pre) + 3));
    $l = dr_localDoNome($resto);
    if ($l !== '') $resto = trim(substr($resto, 0, -strlen($l)));
    if ($resto !== '') return $resto;
  }
  return $nome;
}
function dr_nomeLimpo($v, int $max = 80): string {
  $s = trim(preg_replace('/[\\\\\/:*?"<>|\x00-\x1f\x7f]+/u', ' ', (string)$v));
  $s = ltrim(preg_replace('/\s+/u', ' ', $s), '#. ');
  return mb_substr($s, 0, $max);
}
function dr_perfilDoCorpo(array $c): array {
  $p = is_array($c['perfil'] ?? null) ? $c['perfil'] : [];
  $out = ['nome' => dr_nomeLimpo($p['nome'] ?? ''), 'sigla' => dr_nomeLimpo($p['sigla'] ?? '', 20)];
  if ($out['nome'] === '') dr_erro('Perfil sem nome.');
  return $out;
}

/* ---------- Google Drive (a permissão do Painel: google.json, drive.file; o navegador nunca recebe a chave) ---------- */
function dr_dadosPainel(): string {
  global $RAIZ;
  if ($p = getenv('PAINEL_DADOS')) return $p;
  return dirname($RAIZ) . '/painel-dados';   // ~/domains/life-dev.online/painel-dados
}
function dr_lerJson(string $arq): array { $d = is_file($arq) ? json_decode((string)file_get_contents($arq), true) : null; return is_array($d) ? $d : []; }
function dr_token(): string {
  global $RAIZ;
  static $t = null;
  if ($t !== null) return $t;
  $vale = function (array $c): string {
    $tk = (string)($c['token'] ?? $c['access_token'] ?? '');
    $v = (int)($c['vence'] ?? $c['expires_at'] ?? $c['expira'] ?? $c['expiry_date'] ?? 0);
    if ($v > 100000000000) $v = intdiv($v, 1000);   // em milissegundos
    return ($tk !== '' && $v > time() + 120) ? $tk : '';
  };
  $pd = dr_dadosPainel();
  foreach ([$pd . '/cache/google-token.json', $pd . '/cache/aparelhos-token.json', $RAIZ . '/drive-online-token.json'] as $arq) if ($x = $vale(dr_lerJson($arq))) return $t = $x;
  $g = dr_lerJson($pd . '/google.json');
  $cli = $g['installed'] ?? $g['web'] ?? $g['cliente'] ?? $g['client'] ?? $g;
  $id = (string)($cli['client_id'] ?? $g['client_id'] ?? '');
  $seg = (string)($cli['client_secret'] ?? $g['client_secret'] ?? '');
  $rt = (string)($g['refresh_token'] ?? ($g['tokens']['refresh_token'] ?? '') ?: ($cli['refresh_token'] ?? ''));
  if ($id === '' || $seg === '' || $rt === '') return $t = '';
  $ch = curl_init(getenv('DRIVE_OAUTH') ?: 'https://oauth2.googleapis.com/token');
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20,
    CURLOPT_POSTFIELDS => http_build_query(['client_id' => $id, 'client_secret' => $seg, 'refresh_token' => $rt, 'grant_type' => 'refresh_token'])]);
  $r = json_decode((string)curl_exec($ch), true);
  curl_close($ch);
  if (empty($r['access_token'])) return $t = '';
  // cache próprio (não regrava o do Painel)
  $tmp = $RAIZ . '/drive-online-token.json.tmp';
  file_put_contents($tmp, json_encode(['token' => $r['access_token'], 'vence' => time() + (int)($r['expires_in'] ?? 3000)]), LOCK_EX);
  @chmod($tmp, 0600); rename($tmp, $RAIZ . '/drive-online-token.json');
  return $t = (string)$r['access_token'];
}
function dr_base(): string { return getenv('DRIVE_API') ?: 'https://www.googleapis.com/drive/v3/'; }
/* Uma chamada à API do Drive. Devolve a resposta (array) ou para com o erro. */
function dr_api(string $metodo, string $rota, array $q = [], ?array $corpo = null, bool $parar = true): array {
  $tk = dr_token();
  if ($tk === '') dr_erro('O Google Drive do Integris está sem permissão. Refaça a autorização do Painel.', 503);
  $url = dr_base() . $rota . ($q ? '?' . http_build_query($q) : '');
  $ch = curl_init($url);
  $cab = ['Authorization: Bearer ' . $tk];
  $op = [CURLOPT_CUSTOMREQUEST => $metodo, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 40, CURLOPT_CONNECTTIMEOUT => 15];
  if ($corpo !== null) { $op[CURLOPT_POSTFIELDS] = json_encode($corpo, JSON_UNESCAPED_UNICODE); $cab[] = 'Content-Type: application/json; charset=utf-8'; }
  $op[CURLOPT_HTTPHEADER] = $cab;
  curl_setopt_array($ch, $op);
  $txt = curl_exec($ch);
  $cod = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  $r = json_decode((string)$txt, true);
  if ($cod >= 200 && $cod < 300) return is_array($r) ? $r : [];
  if (!$parar) return ['_erro' => $cod];
  if ($cod === 401 || $cod === 403) dr_erro('O Google Drive recusou o pedido (' . $cod . ').', 503);
  if ($cod === 404) dr_erro('Não achei no Google Drive.', 404);
  dr_erro('O Google Drive não respondeu (' . ($cod ?: 'sem conexão') . ').', 502);
}
function dr_aspas(string $s): string { return "'" . str_replace(["\\", "'"], ["\\\\", "\\'"], $s) . "'"; }
/* Os filhos (não excluídos) de várias pastas de uma vez: [idDaPasta => [itens]] */
function dr_filhos(array $pais): array {
  $out = array_fill_keys($pais, []);
  foreach (array_chunk($pais, 40) as $grupo) {
    $q = '(' . implode(' or ', array_map(fn($id) => dr_aspas($id) . ' in parents', $grupo)) . ') and trashed = false';
    $pg = null;
    do {
      $r = dr_api('GET', 'files', array_filter(['q' => $q, 'pageSize' => 1000, 'pageToken' => $pg, 'spaces' => 'drive',
        'fields' => 'nextPageToken,files(id,name,mimeType,size,modifiedTime,parents,hasThumbnail)'], fn($v) => $v !== null));
      foreach ((array)($r['files'] ?? []) as $f) foreach ((array)($f['parents'] ?? []) as $p) if (isset($out[$p])) $out[$p][] = $f;
      $pg = $r['nextPageToken'] ?? null;
    } while ($pg);
  }
  return $out;
}
function dr_criarPasta(string $nome, string $pai): array {
  return dr_api('POST', 'files', ['fields' => 'id,name,mimeType,modifiedTime'], ['name' => $nome, 'mimeType' => DR_PASTA, 'parents' => [$pai]]);
}
function dr_pastaViva(string $id): bool {
  if ($id === '') return false;
  $r = dr_api('GET', 'files/' . rawurlencode($id), ['fields' => 'id,trashed,mimeType'], null, false);
  return !isset($r['_erro']) && empty($r['trashed']) && ($r['mimeType'] ?? '') === DR_PASTA;
}
function dr_acharPasta(string $nome, string $pai): ?array {
  $r = dr_api('GET', 'files', ['q' => 'name = ' . dr_aspas($nome) . ' and mimeType = ' . dr_aspas(DR_PASTA) . ' and ' . dr_aspas($pai) . ' in parents and trashed = false',
    'orderBy' => 'createdTime', 'pageSize' => 10, 'fields' => 'files(id,name)', 'spaces' => 'drive']);
  return $r['files'][0] ?? null;
}

/* A pasta da conta deste login: Integris › Integris Drive › <nome>. Cria o que faltar (só cria). */
function dr_pastaDaConta(string $uid, string $nomeConta, bool $criar = true): array {
  $trava = dr_travar();
  $d = dr_ler();
  $mudou = false;
  if (!dr_pastaViva((string)($d['integris'] ?? ''))) {
    $p = dr_acharPasta('Integris', 'root');
    if (!$p) { if (!$criar) return []; $p = dr_criarPasta('Integris', 'root'); }
    $d['integris'] = $p['id']; $d['drive'] = ''; $mudou = true;
  }
  if (!dr_pastaViva((string)($d['drive'] ?? ''))) {
    $p = dr_acharPasta('Integris Drive', $d['integris']);
    if (!$p) { if (!$criar) { if ($mudou) dr_gravar($d); return []; } $p = dr_criarPasta('Integris Drive', $d['integris']); }
    $d['drive'] = $p['id']; $mudou = true;
  }
  $c = is_array($d['contas'][$uid] ?? null) ? $d['contas'][$uid] : [];
  if (!dr_pastaViva((string)($c['pasta'] ?? ''))) {
    $nome = dr_nomeLimpo($nomeConta, 60) ?: 'Conta';
    $p = dr_acharPasta($nome, $d['drive']);
    if ($p && dr_contaDeOutro($d, $uid, $p['id'])) $p = null;
    if (!$p) { if (!$criar) { if ($mudou) dr_gravar($d); return []; } $p = dr_criarPasta(dr_nomeLivre($nome, $d['drive']), $d['drive']); }
    $c = ['pasta' => $p['id'], 'nome' => $p['name'] ?? $nome, 'criada' => date('c')];
    $d['contas'][$uid] = $c; $mudou = true;
  }
  if ($mudou) dr_gravar($d);
  unset($trava);
  return ['id' => $c['pasta'], 'nome' => $c['nome']];
}
function dr_contaDeOutro(array $d, string $uid, string $id): bool {
  foreach ((array)($d['contas'] ?? []) as $u => $c) if ($u !== $uid && ($c['pasta'] ?? '') === $id) return true;
  return false;
}
function dr_nomeLivre(string $nome, string $pai): string {
  for ($i = 1; $i < 50; $i++) { $n = $i === 1 ? $nome : $nome . ' ' . $i; if (!dr_acharPasta($n, $pai)) return $n; }
  return $nome . ' ' . bin2hex(random_bytes(2));
}

/* ---------- endereços assinados (o <img> e o <video> não mandam o login) ---------- */
function dr_chave(): string {
  global $RAIZ;
  $arq = $RAIZ . '/drive-online-chave';
  if (!is_file($arq)) { file_put_contents($arq, bin2hex(random_bytes(32)), LOCK_EX); @chmod($arq, 0600); }
  return trim((string)file_get_contents($arq));
}
function dr_assinar(string $a, string $id, int $e): string { return substr(hash_hmac('sha256', $a . '|' . $id . '|' . $e, dr_chave()), 0, 32); }
function dr_url(string $a, string $id, array $extra = []): string {
  $e = strtotime('tomorrow 23:59:59');
  return 'api.php?' . http_build_query(['a' => $a, 'id' => $id, 'e' => $e, 'k' => dr_assinar($a, $id, $e)] + $extra);
}
function dr_conferirAssinatura(string $a): string {
  $id = (string)($_GET['id'] ?? ''); $e = (int)($_GET['e'] ?? 0); $k = (string)($_GET['k'] ?? '');
  if (!preg_match('/^[A-Za-z0-9_-]{5,200}$/', $id) || $e < time() || !hash_equals(dr_assinar($a, $id, $e), $k)) { http_response_code(404); exit; }
  return $id;
}
/* O arquivo ainda está numa pasta que pode ser vista (nada oculto, # ou ≈ Backup no caminho até a pasta da conta). */
function dr_aindaVisivel(string $id): bool {
  $d = dr_ler();
  $contas = array_flip(array_map(fn($c) => (string)($c['pasta'] ?? ''), (array)($d['contas'] ?? [])));
  $atual = $id;
  for ($i = 0; $i < 40; $i++) {
    $r = dr_api('GET', 'files/' . rawurlencode($atual), ['fields' => 'id,name,parents,trashed'], null, false);
    if (isset($r['_erro']) || !empty($r['trashed'])) return false;
    if (isset($contas[$atual])) return true;
    if (dr_bloqueado((string)($r['name'] ?? ''))) return false;
    $atual = (string)(($r['parents'] ?? [])[0] ?? '');
    if ($atual === '') return false;
  }
  return false;
}

/* ---------- a árvore da conta (o mesmo formato do disco.lerArvore do PC) ---------- */
function dr_arvore(array $conta): array {
  $raiz = ['nome' => $conta['nome'], 'c' => '', 'pasta' => true, 'filhos' => []];
  $nos = [$conta['id'] => &$raiz];
  $nivel = [$conta['id']];
  $total = 0;
  for ($prof = 0; $nivel && $prof < 30 && $total < DR_MAX_ITENS; $prof++) {
    $filhos = dr_filhos($nivel);
    $proximo = [];
    foreach ($nivel as $pai) {
      $lista = $filhos[$pai] ?? [];
      usort($lista, fn($a, $b) => strnatcasecmp((string)$a['name'], (string)$b['name']));
      foreach ($lista as $f) {
        $nome = (string)($f['name'] ?? '');
        if (dr_bloqueado($nome) || strpos($nome, '/') !== false) continue;
        if (++$total > DR_MAX_ITENS) break;
        $c = ($nos[$pai]['c'] === '' ? '' : $nos[$pai]['c'] . '/') . $nome;
        $no = ['nome' => $nome, 'c' => $c, 'mod' => $f['modifiedTime'] ?? null];
        if (($f['mimeType'] ?? '') === DR_PASTA) {
          $no['pasta'] = true; $no['filhos'] = [];
          $nos[$pai]['filhos'][] = $no;
          $nos[$f['id']] = &$nos[$pai]['filhos'][count($nos[$pai]['filhos']) - 1];
          $proximo[] = $f['id'];
          continue;
        }
        $mime = (string)($f['mimeType'] ?? '');
        $no['tamanho'] = (int)($f['size'] ?? 0);
        if (strpos($mime, 'application/vnd.google-apps.') === 0) $no['google'] = true;
        else {
          if (preg_match('#^(image|video|audio)/|^application/pdf$#', $mime)) $no['midia'] = dr_url('arquivo', $f['id']);
          if (!empty($f['hasThumbnail'])) $no['previa'] = dr_url('previa', $f['id']);
        }
        $nos[$pai]['filhos'][] = $no;
      }
    }
    $nivel = $proximo;
  }
  // pasta antes de arquivo, como no PC
  $ordenar = function (array &$n) use (&$ordenar) {
    if (empty($n['filhos'])) return;
    usort($n['filhos'], fn($a, $b) => (empty($b['pasta']) <=> empty($a['pasta'])) ?: strnatcasecmp($a['nome'], $b['nome']));
    foreach ($n['filhos'] as &$f) $ordenar($f);
  };
  $ordenar($raiz);
  $raiz['contados'] = $total;
  return $raiz;
}

/* Acha um item pelo caminho dentro da pasta da conta ("Pessoal/Imagens/foto.jpg"). Nenhum pedaço pode ser oculto, # ou ≈ Backup. */
function dr_caminho(string $c): array {
  $c = trim(str_replace('\\', '/', $c), '/');
  $partes = $c === '' ? [] : explode('/', $c);
  foreach ($partes as $p) if ($p === '' || $p === '.' || $p === '..' || dr_bloqueado($p)) dr_erro('Caminho recusado.', 403);
  return $partes;
}
function dr_resolver(array $conta, array $partes): array {
  $atual = ['id' => $conta['id'], 'name' => $conta['nome'], 'mimeType' => DR_PASTA, 'parents' => []];
  $cadeia = [$atual];
  foreach ($partes as $p) {
    $r = dr_api('GET', 'files', ['q' => 'name = ' . dr_aspas($p) . ' and ' . dr_aspas($atual['id']) . ' in parents and trashed = false',
      'pageSize' => 5, 'fields' => 'files(id,name,mimeType,parents)', 'spaces' => 'drive']);
    $achado = null;
    foreach ((array)($r['files'] ?? []) as $f) if (($f['name'] ?? '') === $p) { $achado = $f; break; }
    if (!$achado) dr_erro('Não achei ' . $p . '.', 404);
    $atual = $achado; $cadeia[] = $atual;
  }
  return $cadeia;
}
/* acha ou cria a pasta "nome" dentro de pai */
function dr_garantir(string $nome, string $pai, ?array $existentes = null): array {
  $lista = $existentes ?? (dr_filhos([$pai])[$pai] ?? []);
  foreach ($lista as $f) if (($f['mimeType'] ?? '') === DR_PASTA && $f['name'] === $nome) return $f;
  return dr_criarPasta($nome, $pai);
}

/* ---------- rotas ---------- */
$a = (string)($_GET['a'] ?? '');

// os arquivos e as prévias: só com o endereço assinado que a árvore entregou
if ($a === 'arquivo' || $a === 'previa') {
  $id = dr_conferirAssinatura($a);
  if (!dr_aindaVisivel($id)) { http_response_code(404); exit; }
  $tk = dr_token();
  if ($tk === '') { http_response_code(503); exit; }
  @set_time_limit(0);
  while (ob_get_level()) ob_end_clean();
  if ($a === 'previa') {
    $info = dr_api('GET', 'files/' . rawurlencode($id), ['fields' => 'thumbnailLink'], null, false);
    $link = (string)($info['thumbnailLink'] ?? '');
    if ($link === '') { http_response_code(404); exit; }
    $tam = max(120, min(1600, (int)($_GET['s'] ?? 400)));
    $url = preg_replace('/=s\d+$/', '=s' . $tam, $link);
    $cab = ['Authorization: Bearer ' . $tk];
  } else {
    $url = dr_base() . 'files/' . rawurlencode($id) . '?alt=media';
    $cab = ['Authorization: Bearer ' . $tk];
    if (!empty($_SERVER['HTTP_RANGE']) && preg_match('/^bytes=\d*-\d*$/', $_SERVER['HTTP_RANGE'])) $cab[] = 'Range: ' . $_SERVER['HTTP_RANGE'];
  }
  $enviou = false;
  $ch = curl_init($url);
  curl_setopt_array($ch, [CURLOPT_HTTPHEADER => $cab, CURLOPT_FOLLOWLOCATION => true, CURLOPT_CONNECTTIMEOUT => 15,
    CURLOPT_HEADERFUNCTION => function ($ch, $linha) {
      if (preg_match('#^HTTP/\S+\s+(\d+)#', $linha, $m)) { http_response_code((int)$m[1]); return strlen($linha); }
      if (preg_match('/^(content-type|content-length|content-range|accept-ranges|etag|last-modified):/i', $linha)) header(trim($linha));
      return strlen($linha);
    },
    CURLOPT_WRITEFUNCTION => function ($ch, $pedaco) use (&$enviou) {
      if (!$enviou) { header('Cache-Control: private, max-age=86400'); header('X-Content-Type-Options: nosniff'); $enviou = true; }
      echo $pedaco; flush(); return strlen($pedaco);
    }]);
  curl_exec($ch);
  if (!$enviou && curl_errno($ch)) http_response_code(502);
  curl_close($ch);
  exit;
}

$uid = usuario();   // 401 sem login
$d = dr_ler();

if ($a === 'snapshot') {
  $conta = dr_pastaDaConta($uid, (string)($_GET['nome'] ?? ''));
  @set_time_limit(120);
  dr_json(['conta' => ['pasta' => $conta['nome']], 'arvore' => dr_arvore($conta), 'ajustes' => (object)($d['ajustes'][$uid] ?? [])]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') dr_erro('Use POST.', 405);
$c = dr_corpo();

if ($a === 'salvar') {
  $aj = is_array($c['ajustes'] ?? null) ? $c['ajustes'] : [];
  $limpo = [];
  foreach (['abrirComMac', 'manterAcordado'] as $k) if (array_key_exists($k, $aj)) $limpo[$k] = (bool)$aj[$k];
  if (isset($aj['limiteDownload'])) $limpo['limiteDownload'] = max(1, min(100000, (int)$aj['limiteDownload']));
  if (isset($aj['tema']) && in_array($aj['tema'], ['claro', 'escuro', 'sistema', 'auto'], true)) $limpo['tema'] = $aj['tema'];
  $trava = dr_travar();
  $d = dr_ler();
  $d['ajustes'][$uid] = $limpo;
  dr_gravar($d);
  dr_json(['ok' => true]);
}

$conta = dr_pastaDaConta($uid, (string)($c['nome'] ?? ''));

if ($a === 'criarPerfil' || $a === 'criarEstrutura') {
  $p = dr_perfilDoCorpo($c);
  @set_time_limit(180);
  $criadas = 0; $erros = [];
  $daConta = dr_filhos([$conta['id']])[$conta['id']] ?? [];
  $pasta = null;
  foreach ($daConta as $f) if (($f['mimeType'] ?? '') === DR_PASTA && !dr_bloqueado($f['name']) && dr_ehPastaDoPerfil($f['name'], $p)) { $pasta = $f; break; }
  if (!$pasta) {
    $nome = dr_nomesDoPerfil($p)[0];
    foreach ($daConta as $f) if (mb_strtolower($f['name']) === mb_strtolower($nome)) dr_erro('Já existe um arquivo com o nome ' . $nome . '.', 409);
    $pasta = dr_criarPasta($nome, $conta['id']); $criadas++;
  }
  $dentro = dr_filhos([$pasta['id']])[$pasta['id']] ?? [];
  foreach ([DR_TRIAGEM, DR_LIXEIRA] as $esp) {
    $tem = false;
    foreach ($dentro as $f) if (($f['mimeType'] ?? '') === DR_PASTA && $f['name'] === $esp) $tem = true;
    if (!$tem) { dr_criarPasta($esp, $pasta['id']); $criadas++; }
  }
  if ($a === 'criarEstrutura') {
    // nível por nível: lista o que já existe de uma vez e cria só o que falta (nunca move, renomeia nem apaga)
    $fila = [];
    foreach (DR_ESTRUTURA as $area => $sub) {
      $achada = null;
      foreach ($dentro as $f) if (($f['mimeType'] ?? '') === DR_PASTA && !dr_bloqueado($f['name']) && dr_semAcento(dr_areaDaPasta($f['name'], $p)) === dr_semAcento($area)) { $achada = $f; break; }
      if (!$achada) {
        foreach ($dentro as $f) if (($f['mimeType'] ?? '') !== DR_PASTA && mb_strtolower($f['name']) === mb_strtolower($area)) { $erros[] = 'Já existe um arquivo com o nome ' . $area; continue 2; }
        $achada = dr_criarPasta($area, $pasta['id']); $criadas++; $achada['_nova'] = true;
      }
      if ($sub) $fila[] = [$achada, $sub];
    }
    while ($fila) {
      $ids = array_values(array_unique(array_map(fn($x) => $x[0]['id'], array_filter($fila, fn($x) => empty($x[0]['_nova'])))));
      $existentes = $ids ? dr_filhos($ids) : [];
      $prox = [];
      foreach ($fila as [$pai, $sub]) {
        $lista = $existentes[$pai['id']] ?? [];
        foreach ($sub as $nome => $netos) {
          $achada = null;
          foreach ($lista as $f) if (($f['mimeType'] ?? '') === DR_PASTA && dr_semAcento($f['name']) === dr_semAcento($nome)) { $achada = $f; break; }
          if (!$achada) {
            foreach ($lista as $f) if (($f['mimeType'] ?? '') !== DR_PASTA && mb_strtolower($f['name']) === mb_strtolower($nome)) { $erros[] = 'Já existe um arquivo com o nome ' . $nome; continue 2; }
            $achada = dr_criarPasta($nome, $pai['id']); $criadas++; $achada['_nova'] = true;
          }
          if ($netos) $prox[] = [$achada, $netos];
        }
      }
      $fila = $prox;
    }
  }
  dr_json(['ok' => true, 'pasta' => $pasta['name'], 'criadas' => $criadas, 'erros' => $erros]);
}

if ($a === 'lixeira') {
  // Apagar = levar para a « Lixeira do perfil (ou do sub-perfil), com o caminho de onde saiu
  $partes = dr_caminho((string)($c['caminho'] ?? ''));
  $base = 1;   // Perfil/...
  if (count($partes) > 4 && dr_semAcento($partes[2]) === 'perfis' && preg_match('/(^|\s-\s)subs(\s+[A-Z0-9]{2,12})?$/i', dr_semAcento($partes[1]))) $base = 4;   // Perfil/Subs/Perfis/Sub/...
  $resto = array_slice($partes, $base);
  if (!$resto) dr_erro('A pasta do perfil não vai para a Lixeira.', 403);
  if ($resto[0] === DR_LIXEIRA) dr_erro('Apagar de vez só no Integris Drive do PC, quando esvaziar a Lixeira.', 403);
  if (count($resto) === 1 && $resto[0] === DR_TRIAGEM) dr_erro('A » Triagem não vai para a Lixeira.', 403);
  $cadeia = dr_resolver($conta, $partes);
  $item = end($cadeia);
  $paiAtual = $cadeia[count($cadeia) - 2]['id'];
  $destino = dr_garantir(DR_LIXEIRA, $cadeia[$base]['id']);
  foreach (array_slice($resto, 0, -1) as $pasta) $destino = dr_garantir($pasta, $destino['id']);
  $nome = (string)$item['name'];
  $novo = $nome;
  foreach (dr_filhos([$destino['id']])[$destino['id']] ?? [] as $f) if ($f['name'] === $nome) {
    $novo = preg_replace('/(\.[^.\/]{1,10})?$/u', ' (' . date('Y.m.d H.i.s') . ')$1', $nome, 1);
    break;
  }
  dr_api('PATCH', 'files/' . rawurlencode($item['id']), ['addParents' => $destino['id'], 'removeParents' => $paiAtual, 'fields' => 'id,name,parents'], $novo !== $nome ? ['name' => $novo] : []);
  dr_json(['ok' => true, 'caminho' => implode('/', array_merge(array_slice($partes, 0, $base), [DR_LIXEIRA], array_slice($resto, 0, -1), [$novo]))]);
}

if ($a === 'link') {
  // abrir no Google Drive (Mostrar no Finder do PC)
  $cadeia = dr_resolver($conta, dr_caminho((string)($c['caminho'] ?? '')));
  $item = end($cadeia);
  $r = dr_api('GET', 'files/' . rawurlencode($item['id']), ['fields' => 'webViewLink']);
  dr_json(['ok' => true, 'link' => (string)($r['webViewLink'] ?? '')]);
}

dr_erro('Ação desconhecida.', 404);
