<?php header('Content-Type: application/json'); echo json_encode(['token' => 'drive-teste', 'vence' => time() + 3600, 'raiz' => 'raiz-teste']);
