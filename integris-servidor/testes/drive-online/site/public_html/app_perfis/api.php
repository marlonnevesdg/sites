<?php require __DIR__ . '/../inicio/_comum.php'; usuario(); header('Content-Type: application/json');
echo json_encode([['id' => 'p-pessoal', 'nome' => 'Pessoal', 'cor' => '#4a8', 'papel' => 'dono'], ['id' => 'p-prolife', 'nome' => 'ProLife', 'cor' => '#a48', 'papel' => 'dono'], ['id' => 'p-cnr', 'nome' => 'Crescer na Real', 'sigla' => 'CNR', 'cor' => '#48a', 'papel' => 'dono']]);
