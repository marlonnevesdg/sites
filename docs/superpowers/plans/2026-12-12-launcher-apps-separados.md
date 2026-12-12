# Launcher: apps como aplicativos separados · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada app instalado pelo Integris Launcher vira um aplicativo próprio do computador (processo, nome, ícone e atalho próprios), com login e regras de arquivo centralizados no Launcher.

**Architecture:** O mesmo executável roda em dois modos: Launcher (barra de menus, dono do login, da ponte e dos pacotes) e app (`--app=<id>` / `INTEGRIS_APP`), que serve a cópia instalada e fala com o Launcher por um canal local. Atalhos por plataforma: bundle clonado no Mac, .lnk no Windows, .desktop no Linux.

**Tech Stack:** Electron 33, Node `net` (socket Unix / pipe), `plutil`/`sips`/`codesign`/`cp -c` no Mac, `shell.writeShortcutLink` no Windows.

**Spec:** `docs/superpowers/specs/2026-12-12-launcher-apps-separados-design.md`

## Global Constraints
- Mensagens, nomes e comentários em português, padrão do repositório.
- Regras da ponte (oculto, #, ≈ Backup, Lixeira) só no processo do Launcher.
- Bundle id dos apps: `online.life-dev.integris.app.<id>`; AppUserModelID igual no Windows.
- Pasta dos apps no Mac: `/Applications/Integris` (reserva `~/Applications/Integris`); Windows: `Menu Iniciar/Programas/Integris`.
- Canal: arquivo de chave `canal.chave` (0600) em `<dados>`; socket `<dados>/canal.sock` (Mac/Linux) ou `\\.\pipe\integris-launcher-<hash de <dados>>` (Windows).
- Nada de credencial em log; testes com `xvfb-run -a` no Linux.

## Review Focus
- App aberto sem o Launcher rodando: liga o Launcher escondido e abre (teste: matar o Launcher na fumaça e abrir o app).
- Dois apps renovando o login ao mesmo tempo: uma renovação só no Supabase (teste: duas renovações paralelas → 1 pedido no site falso).
- Launcher saiu da conta com app aberto: o app fecha (teste na fumaça).
- App desinstalado com a janela aberta: o processo fecha e o atalho some (teste na fumaça).
- Mac com Launcher fora de Aplicativos (dmg/Downloads): não cria apps e avisa (teste de unidade em `atalhos`).

---

### Task 1: Canal local Launcher ⇄ app
**Files:** Create `integris-launcher/motor/canal.js`; Test `integris-launcher/build/testar-canal.js` (entra no `npm test`).
**Interfaces — Produces:**
- `criarServidorCanal({ pasta, tratar(tipo, dados, cliente) -> Promise<valor> }) -> { endereco, fechar(), enviarA(filtro(cliente)->bool, tipo, dados), clientes }`
- `conectarCanal({ pasta, aoReceber(tipo, dados) }) -> Promise<{ pedir(tipo, dados) -> Promise<valor>, fechar() }>` (rejeita se não houver servidor)
- Mensagens com Buffer/Uint8Array/ArrayBuffer em qualquer lugar dos dados (moldura: 4 bytes tamanho do JSON + JSON + buffers com 8 bytes de tamanho).
- [ ] Teste: servidor e cliente na mesma pasta temporária; `pedir('eco', {a:1, b: Buffer})` volta igual; erro do tratador vira rejeição com a mensagem; cliente com chave errada é recusado; `enviarA` chega no `aoReceber`; 20 MB ida e volta.
- [ ] Rodar: `node build/testar-canal.js` → falha (módulo não existe).
- [ ] Implementar; chave aleatória 32 bytes em `canal.chave` (mode 0o600), primeira mensagem do cliente `{chave}`.
- [ ] Rodar → "Canal OK". Commit.

### Task 2: Sessão dos apps no Launcher (arquivo + renovação em fila)
**Files:** Modify `integris-launcher/motor/sessao-apps.js`; Test `integris-launcher/build/testar-sessao.js`.
**Interfaces — Produces:** `criarSessaoApps({ pasta, cofre, buscar }) -> { abrir(email, senha), fechar(), temSessao(), obter() -> sessao|null, renovar(refreshTokenDoApp) -> sessao, CHAVE_SB }`. `sessao` no formato do supabase-js (`access_token, refresh_token, expires_at, expires_in, token_type, user`).
- [ ] Teste com `buscar` falso: `abrir` grava `sessao-apps.bin`; `renovar(rt atual)` pede ao Supabase uma vez e devolve a nova; duas `renovar` paralelas com o mesmo rt → 1 pedido; `renovar(rt antigo)` devolve a atual sem pedir; `fechar` apaga.
- [ ] Rodar → falha. Implementar (cofre de `drive/motor/cofre.js`). Rodar → OK. Commit.

### Task 3: Modo app (processo separado)
**Files:** Create `integris-launcher/motor/app-sozinho.js`; Modify `main.js` (início: decidir o modo antes da trava; Launcher: servidor do canal, `abrirApp` liga processo, `launcher.json`), `motor/ponte.js` (`servirArquivo` aceita um `resolverCaminho` remoto), `motor/servidor.js` (sem mudança de contrato).
**Interfaces — Consumes:** Task 1, Task 2. **Produces (canal, tipos):** `ola {id}`, `app {id} -> {id,nome,entrada,tipo,siteDir,instalado}`, `sessao -> sessao|null`, `renovar {rt} -> sessao`, `ponte {acao,args} -> {valor}|{erro}`, `caminho {perfil,c,l} -> {abs}|{erro}`, `abrirApp {id,url}`, `apps -> [{id,entrada}]`; do Launcher para o app: `mostrar`, `navegar {url}`, `sair`.
- Fumaça (`motor/fumaca.js` + `build/fumaca-ci.js`): `Launcher.abrir("teste")` liga outro processo; o processo do app grava `window.RESULTADO` em `INTEGRIS_FUMACA_APP` (arquivo) — os mesmos checks de ponte/sessão de hoje passam lendo esse arquivo; renovação do supabase-js do app chega ao Launcher (site falso conta 1 refresh); `Launcher.sair()` fecha o processo do app; reabrir com app aberto não cria segundo processo.
- [ ] Ajustar a fumaça para o processo separado → rodar → falha.
- [ ] Implementar. Interceptar `https://*.supabase.co/auth/v1/token?grant_type=refresh_token` e `/auth/v1/logout` com `ses.protocol.handle('https', …)` (o resto segue com `net.fetch(req, { bypassCustomProtocolHandlers: true })`).
- [ ] Rodar `xvfb-run -a npm run fumaca` → OK. Commit.

### Task 4: Link entre apps (Player → PhotoEdit)
**Files:** Modify `motor/app-sozinho.js`; fumaça.
**Interfaces:** `appDoEndereco(apps, pathname) -> id|null` (entrada mais longa que casa) em `motor/app-sozinho.js`, exportada.
- [ ] Teste: site falso tem `app_teste/editor/` como app `editor`; página do teste navega para `/app_teste/editor/?f=1` → abre processo `editor` com essa URL e a janela do teste continua na própria página. Não instalado → navega na mesma janela.
- [ ] Falha → implementar → OK. Commit.

### Task 5: Atalhos (Mac, Windows, Linux)
**Files:** Create `integris-launcher/motor/atalhos.js`; Test `build/testar-atalhos.js`; Modify `main.js` (instalar/desinstalar/refazer ao iniciar), `.github/workflows/integris-launcher.yml` (Mac: fumaça abre um app pelo bundle clonado).
**Interfaces — Produces:** `criarAtalhos({ plataforma, execPath, dados, versao, sh, iconePng(id)->Buffer }) -> { criar(app), remover(id), refazerTodos(apps), onde(id) -> caminho|null, problema() -> texto|null }`.
- [ ] Teste Linux: `criar` escreve `~/.local/share/applications/integris-<id>.desktop` (HOME temporário) com `Exec=… --app=<id>` e ícone PNG; `remover` apaga; Mac com `execPath` em `/AppTranslocation/` ou em `/Volumes/` → `problema()` diz para mover para Aplicativos e `criar` não faz nada; os comandos do Mac montados (com `sh` falso): `cp -cR`, `plutil -replace CFBundleIdentifier … online.life-dev.integris.app.<id>`, `CFBundleName`, `LSEnvironment`, `sips -s format icns`, `xattr -dr com.apple.quarantine`, `codesign --force --deep -s -`.
- [ ] Falha → implementar (Windows: `shell.writeShortcutLink` com `appUserModelId`, ícone .ico com PNG dentro) → OK.
- [ ] CI Mac: depois do .dmg, rodar a fumaça empacotada com `INTEGRIS_FUMACA_BUNDLE=1` (cria o bundle do app de teste em pasta temporária e abre por ele). Commit.

### Task 6: Interface, versão e publicação
**Files:** Modify `ui/launcher.js` (sem mudança de botões; "Abrir" liga o app), `main.js` (menu da barra abre os apps), `package.json` (0.4.0), Memor.ia (nota "Versões dos apps" + log).
- [ ] `npm test` e fumaça verdes; CI Windows e Mac verdes; links do Releases para o Marlon. Commit e push.
