# Integris Launcher

App do computador (Windows e Mac) que reúne o Integris: entra uma vez com a conta do life-dev.online e essa conta vale para o Integris Drive e para todos os apps instalados por ele.

## Como funciona

Os apps do life-dev são instalados dentro do Launcher. Instalar copia os arquivos de tela de cada app (html, js, css, imagens, wasm) para o computador; os dados continuam no servidor, pelas mesmas APIs. A lista dos apps, as versões e os arquivos de cada pacote vêm de `/integris-apps/api.php` (em `integris-servidor/`). A versão de um pacote sobe sozinha (1.N) quando o conteúdo muda no site, e o Launcher confere ao abrir e a cada 30 minutos, baixando só o que mudou.

Cada app abre numa janela própria no endereço `integris://apps/<caminho do site>`. Arquivo instalado sai do computador; o resto (api.php, páginas não instaladas) vai para o life-dev.online. As janelas dos apps ficam numa sessão separada, que não enxerga o servidor de arquivos do Drive.

Login único: ao entrar, o Launcher abre uma segunda sessão no Supabase só para os apps e grava onde o supabase-js das páginas procura. Ao sair da conta, ela é apagada.

O Integris Drive vem junto: `npm run preparar` copia o núcleo (`motor/`), a interface e a ponte do `integris-drive-app` para `drive/`. Quem já usava o Drive sozinho começa com as mesmas pastas escolhidas.

## Ponte com o computador (IntegrisNativo)

Os apps abertos no Launcher têm `window.IntegrisNativo`, sempre pelo perfil e por um caminho dentro da pasta do perfil, nunca um caminho do computador: `perfis()`, `listar(perfil, pasta)`, `info`, `lerTexto`, `lerBytes`, `url(perfil, caminho)` (para img/vídeo/PDF), `gravar(perfil, caminho, conteúdo, { substituir })`, `criarPasta`, `paraLixeira`, `abrir` e `revelar`. Valem as regras do Drive: só os perfis da conta, oculto e #Arquivados não existem, nada é apagado (apagar e gravar por cima mandam para a « Lixeira do perfil, com o caminho), nada é gravado direto na « Lixeira e programas não são abertos. No site, `/inicio/js/integris-nativo.js` diz se o app está no Launcher.

## Comandos

- `npm test`: testes rápidos dos caminhos
- `npm run fumaca`: abre o app com um life-dev e um Supabase de mentira e confere tudo (no Linux, com `xvfb-run -a`)
- `npm run dist:win` / `npm run dist:mac`: instaladores (sem assinatura)

O CI (`.github/workflows/integris-launcher.yml`) gera o Windows e o Mac, roda a fumaça no app empacotado e publica em Releases (`integris-launcher-ultima`). Os instaladores vão para `life-dev.online/baixar/`.
