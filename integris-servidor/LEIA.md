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
