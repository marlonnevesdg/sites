# Falta subir para o site (12/12/2026)

Parado porque o conector da Hostinger está sem login. Antes de trocar cada arquivo: backup do que está no site
e baixar de novo a versão do site (outras sessões mexem no DEV e no apps.js).

1. `integris-apps/api.php` (deste repositório): rota `?a=versoes`, apps espelho (Assistidos e Leitor, em `APPS_ESPELHO`)
   e os apps novos no Launcher (Mídias, Inspirações, Lembranças, Escritor, Anotar, Bateria, PhotoEdit, VideoEdit).
   Só com ele no site os apps aparecem no Launcher.
2. (Opcional) `inicio/js/apps.js`: não precisa mais marcar o Assistidos (já está no api.php). `marcar-espelho.py` fica
   para apps espelho novos.
3. DEV (`app_dev/js/dev.js` e `app_dev/css/dev.css`): versões Online, PC/Mac e Mobile e o Player em Downloads:
   `python3 dev-versoes-aplicar.py dev.js dev.css <pasta de saída>`; conferir com `node dev-versoes-testar.js <pasta>`;
   subir o `?v=` no `app_dev/index.html`.
4. Launcher 0.3.3 (Windows e Mac) do GitHub Releases `integris-launcher-ultima` para `/baixar`.
5. Depois: atualizar a nota "Versões dos apps" na Memor.ia (tirar os avisos de "ainda não está no site").
