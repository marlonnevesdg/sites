# Painéis · apps Android (TV e Celular)

Dois apps do mesmo código (sabores do Gradle):

| App | Pacote | Para | Abre |
|---|---|---|---|
| **Painéis TV** | `online.lifedev.paineis.tv` | Android TV, TV box, projetor (controle remoto) | `/app_painel/tela/` (16:9) |
| **Painéis** | `online.lifedev.paineis.celular` | celular Android (toque, vertical) | `/app_painel/tela/celular.html` |

O app é uma casca: um WebView que abre as telas do painel **guardadas no aparelho**.
Mudou algo no Admin e publicou? O aparelho baixa sozinho (sem reinstalar). Sem internet, mostra a última versão.

## Como funciona

- **Pareamento**: o aparelho pareia com um painel por código (o Admin mostra um código e o aparelho digita, ou o aparelho mostra e o Admin aprova). Recebe um *token só de leitura* daquele painel, que fica só no app (nunca na página). Nunca recebe o login do Supabase nem a chave do Google Drive.
- **Sincronização** (`Sincronizador`): telas (`api/aparelho.php?a=pacote`, por md5), publicado (`?a=publicado`, ETag/304) e mídias (`?a=midias` e `?a=midia&c=`, só as novas; apaga as que saíram; continua download pela metade). Ao abrir, a cada 5 min com o app aberto e de 15 em 15 min em segundo plano (WorkManager).
- **ServidorLocal**: responde à página com o que está guardado (telas, publicado, mídias com Range para vídeo/áudio) e guarda fontes do Google para abrir sem internet.
- **Ponte** (`window.PaineisNativo`): pareamento, sair, sincronizar, ajustes, atualizar app. Eventos para a página por `window.PaineisEvento(tipo, dados)`.
- **TV**: Leanback + banner, tela cheia, tela sempre ligada, Voltar duas vezes para sair, MENU abre os ajustes, abre sozinho ao ligar (dá para desligar). WebView mais velho que o Chrome 80 mostra aviso.
- **Atualização do app**: lê `life-dev.online/baixar/paineis.json` (ou o da Release), baixa o APK, confere SHA-256 e abre o instalador.

## Compilar

Pelo GitHub Actions (`.github/workflows/paineis-android.yml`), a cada mudança em `paineis-android/` ou nas telas do painel:
compila, testa no emulador (pareia com um servidor de teste e confere a sincronização) e, com a chave nos segredos,
publica `Paineis-TV.apk`, `Paineis-Celular.apk` e `paineis.json` na Release **paineis-ultima**.

Segredos (Settings > Secrets and variables > Actions): `PAINEIS_KEYSTORE_B64`, `PAINEIS_KEYSTORE_SENHA`, `PAINEIS_CHAVE_ALIAS`, `PAINEIS_CHAVE_SENHA`.
**A chave nunca vai para o repositório nem para o servidor.** Se ela se perder, nenhum app instalado aceita mais atualização: por isso a cópia fica no backup do Interativos (só com o login do dono).

No PC (com Android SDK): `./gradlew assembleTvDebug assembleCelularDebug`.
Versão: `paineis.versao` em `gradle.properties` + número da compilação do CI (`1.0.<n>`; versionCode `100 + n`).
