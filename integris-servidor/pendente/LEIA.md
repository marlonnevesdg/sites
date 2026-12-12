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
