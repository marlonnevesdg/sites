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

# Painéis (12/12/2026)

O antigo Painel TV, agora com vários painéis (TV, PC e celular), a página Publicar e os apps Android. Pronto e testado
aqui (Chrome headless nos dois temas, PC e celular de 390 px; APIs com PHP local; apps no emulador do GitHub Actions),
mas **nada subiu**: esta sessão não tem `ssh hostinger` nem a pasta do PC. O id `painel`, o endereço `/app_painel/`,
a etiqueta `PainelTV` do Tarefas e os dados de hoje não mudaram; a TV que está no ar continua igual até subir.

**Antes de tudo:** o projeto do Painel no PC (`2026-11-18 DEV - Painel Info`) ainda não tem estas mudanças. Trazer
`integris-servidor/app_painel/` deste repositório (branch `claude/paineis`) para as pastas `app/`, `admin/` e `online/`
de lá **antes** de rodar o `publicar-online.js`, senão ele troca a pasta do site pela versão velha (e o `--dados`
continua proibido: apaga o que o Marlon fez no Admin).

1. **GitHub › Settings › Secrets › Actions**: os 4 segredos da chave de assinatura (`PAINEIS_KEYSTORE_B64`,
   `PAINEIS_KEYSTORE_SENHA`, `PAINEIS_CHAVE_ALIAS`, `PAINEIS_CHAVE_SENHA`), do arquivo
   `2026.12.12 - Painéis - chave de assinatura.zip` (o `LEIA.txt` de dentro diz o valor de cada um). Depois, em
   Actions › "Painéis · apps Android", **Re-run all jobs** no último build: ele assina e cria a Release `paineis-ultima`
   (`Paineis-TV.apk`, `Paineis-Celular.apk`, `paineis.json`). Re-run mantém o número do build (versão `1.0.<build>`).
2. **Subir `app_painel/`** (scp, com backup em `~/backups/` antes). Novos: `api/_paineis.php`, `api/paineis.php`,
   `api/aparelho.php`, `admin/js/multi.js`, `admin/js/publicar.js`, `admin/css/paineis.css`,
   `admin/css/visual-ponte.css`, `app/js/celular.js`, `online/aparelho.js` e a pasta `tela/` inteira. Mudados:
   `index.html`, `sw.js`, `admin/index.html`, `admin/controle.html`, `admin/js/app.js`, `editor.js`, `gerar.js`,
   `telas.js`, `app/index.html`, `app/js/ajustes.js`, `app/js/app.js`, `online/boot.js`. Os dados novos
   (`painel-dados/paineis/` e `painel-dados/aparelhos.json`) são criados sozinhos, fora da área pública.
   Conferir depois: `/app_painel/api/_paineis.php` responde 403; a TV de hoje abre igual.
3. **`/baixar`**: `baixar/index.html` (seção Painéis) e, quando a Release existir, o `paineis.json` dela copiado para
   `/baixar/paineis.json` (como o `launcher.json`). Sem ele, os botões dos Painéis ficam "Em breve". Os apps instalados
   também procuram a atualização nesse arquivo (e, sem ele, na Release).
4. **Catálogo** (`inicio/js/apps.js`, baixar o do ar): `python3 paineis-catalogo.py apps.js <pasta de saída>` (nome
   Painéis, `launcher: true`, descrição e nota do DEV). Rodar de novo não muda nada.
5. **DEV**: `php api.php log painel "Painéis: vários painéis (TV, PC, celular), Publicar e apps Android 1.0.<build>"`.
6. **Memor.ia, lado oficial** (a chave da IA só grava em Orientações e Logs): renomear o manual Painel TV para Painéis
   e criar a página Painéis - Publicar. O texto proposto está no log `2026.12.12 Painéis - manual proposto`. Também
   "Versões e plataformas" (Android passa a existir). As Orientações e os logs já foram atualizados.
7. **Interativos** (o código está no PC, `app_interativos/`; não está neste repositório):
   - Tipo novo **App** (`app`, rota `#apps`), para apps com código próprio, como os de Android.
   - Parte **Arquivos** no painel do item, embaixo do HTML, com as mesmas peças do `htmlSecao` (`.it-acoes` com
     "Enviar arquivo" e a lista em `details.it-versoes`: nome, data, tamanho, baixar).
   - Os arquivos vão para o Google Drive, em `Integris/Interativos/<nome do item>/`, pela mesma permissão do Drive dos
     outros apps (`google.json`, `drive.file`). No item: `arquivos: [{nome, drive, tam, criado, privado}]`.
   - Nada se apaga: arquivo com o mesmo nome faz o anterior virar `<nome> (antes AAAA.MM.DD hhmmss).<ext>`, como a capa.
   - Rotas: `?a=arquivos&id=`, `POST ?a=arquivo&id=&nome=` (o corpo vai direto para o Drive, sem gravar no servidor)
     e `?a=arquivo-baixar&id=&n=` (repassa do Drive).
   - **Arquivo privado** (a chave de assinatura; nome com "chave de assinatura" é sempre privado): só com o login e
     `papelPerfil` = dono do perfil do item, só por essa rota. Nunca pelo `ver.php` (abre sem login), nunca gravado no
     servidor (nem em cache ou tmp), nunca no repositório.
   - Itens no perfil Integris, tipo App: **Painéis** (`/app_painel/`, código `marlonnevesdg/sites` › `integris-servidor/app_painel`),
     **Painéis – TV (Android)** e **Painéis – Celular (Android)** (código `marlonnevesdg/sites` › `paineis-android`).
   - Arquivos para pôr em cada um (entregues junto, nunca no repositório): `AAAA.MM.DD - Painéis - <versão>.zip`
     (código do site), `AAAA.MM.DD - Painéis – TV (Android) - <versão>.zip` e `... – Celular (Android) - <versão>.zip`
     (o `paineis-android` inteiro), e `2026.12.12 - Painéis - chave de assinatura.zip` (privado) nos dois apps Android.
   - Não é o Backup do DEV (≈ Backup, só no HD, nunca na nuvem): as regras dele não mudam. A diferença está na nota
     Serviços e backup.
