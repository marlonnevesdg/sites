# integris-servidor

Cópia dos arquivos do servidor life-dev.online que foram mexidos a partir daqui.
O que vale é o que está no servidor: antes de mexer de novo, baixe a versão do ar.

- `app_memoria/ia.php`: entrada da IA na Memor.ia, com a chave gerada nas Configurações (09/12/2026).
- `app_memoria/memoria.js`, `index.html`, `memoria.css`: versão no ar com a seção "Chave da IA" (09/12/2026).
  As versões anteriores ficaram no servidor como `*.bak-20261209-chave-ia`.
- `integris-apps/api.php`: o que o Integris Launcher instala, a versão e os arquivos de cada pacote, e nome, grupo, ícone e descrição de cada app (do apps.js). Apps novos entram com `launcher: true` na linha deles no apps.js (09/12/2026). Versões anteriores: `api.php.bak-20261209-catalogo` e `api.php.bak-20261209-launcher-true`.
- `integris-apps/launcher.json` (só no servidor): versão e endereço dos instaladores do Launcher, lido por `api.php?a=launcher` e pela página de download.
- `baixar/index.html`: página de download do Integris Launcher (Windows e Mac). Os instaladores ficam na mesma pasta (09/12/2026).
- `inicio/js/integris-nativo.js`: `IntegrisLocal`, as pastas dos perfis no computador para os apps abertos no Launcher (09/12/2026).
- `app_explorer/js/integris.js` e `app_explorer/css/integris.css` (novos) e `app_explorer/index.html` (só as duas linhas que carregam esses arquivos, antes do `app.js`): no Integris Launcher 0.2.0 ou mais novo, o Explorer mostra os perfis do Integris no Início, com a troca **Unificado** (os locais juntos, com o selo de origem em cada arquivo) e **Por origem** (uma pasta por local), igual à do Integris Drive. Fora do Launcher nada muda. Pelo Explorer os arquivos do Integris só são lidos; as miniaturas vão para o `<nome>.player` ao lado de cada arquivo (formato do Player) e as configurações ficam no armazenamento do próprio app (OPFS `explorer/`), sem pasta "Explorer" dentro dos perfis (09/12/2026). Versão anterior: `index.html.bak-20261209-integris`.
- `app_drive/` (novo, ainda não está no site, ver `pendente/LEIA.md`): o Integris Drive online, com a mesma tela do app do PC (copiada do Integris Drive por `_gerar/copiar-ui.js`) e os originais no Google Drive em `Integris/Integris Drive/<nome da conta>/<perfil>`, pela chave do Painel (`painel-dados/google.json`; o navegador nunca recebe a chave). Pastas ocultas, `#`, `#Arquivados`, `≈ Backup` e arquivos internos (`.player`, `_thumb.jpg`) não são lidos, listados nem abertos. Apagar manda para a « Lixeira do perfil com o mesmo caminho; apagar de vez só no Integris Drive do PC. Fotos e vídeos abrem por endereço assinado que vence no fim do dia seguinte (12/12/2026).
