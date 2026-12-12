# Falta subir para o site (12/12/2026)

Parado porque o conector da Hostinger está sem login. Antes de trocar cada arquivo: backup do que está no site
e baixar de novo a versão do site (outras sessões mexem no DEV e no apps.js).

1. `integris-apps/api.php` (deste repositório): rota `?a=versoes`, apps espelho (Assistidos e Leitor, em `APPS_ESPELHO`)
   e os apps novos no Launcher (Mídias, Inspirações, Lembranças, Escritor, Anotar, Bateria, PhotoEdit, VideoEdit).
   Também diz que tipos de arquivo cada app abre (`APPS_ABREM`: PhotoEdit fotos, VideoEdit vídeos, Player os dois),
   para o app virar o padrão do computador. Só com ele no site os apps aparecem no Launcher.
2. (Opcional) `inicio/js/apps.js`: não precisa mais marcar o Assistidos (já está no api.php). `marcar-espelho.py` fica
   para apps espelho novos.
3. DEV (`app_dev/js/dev.js` e `app_dev/css/dev.css`): versões Online, PC/Mac e Mobile e o Player em Downloads:
   `python3 dev-versoes-aplicar.py dev.js dev.css <pasta de saída>`; conferir com `node dev-versoes-testar.js <pasta>`;
   subir o `?v=` no `app_dev/index.html`.
4. Abrir arquivo do computador no PhotoEdit, no Player e no VideoEdit (Launcher 0.4.0): baixar de novo do site
   `app_videos/comum/fs.js`, `app_videos/photoedit/js/pe-app.js` e `app_videos/js/app.js`, backup, e
   `python3 abrir-do-computador-aplicar.py <pasta app_videos baixada> <pasta de saída>` (pode rodar duas vezes, não duplica).
   Conferir com `node --check` em cada um e subir o `?v=` deles no `index.html` do Player e do PhotoEdit.
   Fora do Launcher nada muda (só age quando existe `IntegrisNativo.aoAbrirArquivo`).
5. Launcher 0.4.0 (Windows e Mac) do GitHub Releases `integris-launcher-ultima` para `/baixar`.
6. Depois: atualizar a nota "Versões dos apps" na Memor.ia (tirar os avisos de "ainda não está no site").
7. Integris Drive online (`app_drive/`, deste repositório): subir `api.php`, `index.html`, `css/`, `js/` e `img/`
   para `public_html/app_drive/`. A pasta `_gerar/` NÃO vai (é só para gerar a tela a partir do Integris Drive do PC:
   `node app_drive/_gerar/copiar-ui.js`). Antes: conferir no servidor que existe `painel-dados/google.json`
   (ao lado de `integris-dados`, a mesma chave do Painel) e que `pn_driveToken` do Painel lê os mesmos campos
   (`client_id` e `client_secret` direto ou dentro de `installed`/`web`/`cliente`/`client`; `refresh_token` direto
   ou em `tokens`). Se o formato for outro, ajustar `dr_token()` no `api.php`.
   Depois, em `inicio/js/apps.js` (baixar de novo do site e fazer backup), a linha do app:
   `{ id: 'drive', nome: 'Integris Drive', url: '/app_drive/', grupo: 'sistema' }` (copiar ícone e campos de uma
   linha vizinha). Testar logado: a tela abre, os perfis aparecem e "Criar pasta" cria
   `Integris/Integris Drive/<nome da conta>/<perfil>` no Google Drive. Testes locais:
   `node testes/drive-online/testar-api.js` e `node testes/drive-online/testar-tela.js`.
