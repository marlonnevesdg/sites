<?php
// Confere, depois do teste no emulador, que os dois apps parearam, leram o painel e baixaram as mídias.
// uso: php conferir-ci.php <pasta painel-dados> <php.log>
$ap = json_decode((string)@file_get_contents($argv[1] . '/aparelhos.json'), true) ?: [];
$falhas = 0;
foreach (['tv' => 'principal', 'celular' => 'pn-celular'] as $tipo => $painel) {
  $x = current(array_filter($ap['aparelhos'] ?? [], fn($a) => ($a['painel'] ?? '') === $painel && empty($a['revogado']))) ?: null;
  $ok = $x && !empty($x['visto']) && preg_match('/^1\.0\.\d+/', (string)($x['versao'] ?? ''));
  echo ($ok ? '  ok ' : '  FALHOU ') . "app $tipo pareado no painel $painel" . ($x ? " (visto {$x['visto']}, versão {$x['versao']})" : '') . "\n";
  if (!$ok) $falhas++;
}
// o que os apps pediram ao servidor (o php -S anota cada pedido)
$log = (string)@file_get_contents($argv[2] ?? '');
foreach (['a=pacote' => 'baixou as telas', 'a=info' => 'leu o painel', 'a=publicado' => 'leu o publicado', 'a=midias' => 'leu a lista de mídias', 'a=midia&' => 'baixou mídia'] as $k => $o) {
  $ok = preg_match('/\[(200|206|302|304)\]: GET \/app_painel\/api\/aparelho\.php\?' . preg_quote($k, '/') . '/', $log);
  echo ($ok ? '  ok ' : '  FALHOU ') . "$o ($k)\n";
  if (!$ok) $falhas++;
}
exit($falhas ? 1 : 0);
