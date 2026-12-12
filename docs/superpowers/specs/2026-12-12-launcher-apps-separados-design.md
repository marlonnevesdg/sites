# Launcher: cada app vira um aplicativo do computador (como o Creative Cloud)

12/12/2026 · aprovado pelo Marlon na conversa.

## Por quê
Os apps abriam como janelas do próprio Integris Launcher: para o Mac era um aplicativo só. Não apareciam no
Launchpad, no Dock nem no Cmd+Tab (nem no Alt+Tab / Menu Iniciar do Windows) e não abriam sem o Launcher.
O Marlon quer o modelo do Creative Cloud: o Launcher instala, atualiza e desinstala; cada app é um aplicativo
próprio, que abre direto. PhotoEdit e VideoEdit são apps separados do Player (instalação e acesso), mas o
"editar" do Player continua abrindo o editor (agora o app PhotoEdit / VideoEdit).

## Objetivos
- Cada app instalado aparece como aplicativo: Mac em Aplicativos › Integris (Launchpad, Dock, Cmd+Tab, Spotlight);
  Windows no Menu Iniciar › Integris, com ícone e grupo próprios na barra de tarefas; Linux com .desktop (testes).
- Abre sozinho, sem a janela do Launcher. O Launcher fica na barra de menus (já fica) e guarda o login.
- Um login só; os apps nunca se derrubam ao renovar o login.
- Atualizar e desinstalar continuam pelo Launcher. Desinstalar tira o aplicativo do Launchpad / Menu Iniciar.
- PhotoEdit e VideoEdit: cartões e aplicativos próprios. Link de um app para a página de outro app instalado abre o outro app.

## Fora (por enquanto)
- Mobile. Espelhos continuam abrindo do site (também viram aplicativo próprio).
- Separar os arquivos do PhotoEdit da pasta do Player no site (o pacote continua app_videos).

## Abordagens
1. **Escolhida:** cada app roda num processo próprio do mesmo motor do Launcher (`--app=<id>`). No Mac, o Launcher
   cria um bundle por app (clone APFS do próprio Launcher.app, quase sem ocupar disco) com nome, ícone e
   identificador próprios e `LSEnvironment INTEGRIS_APP=<id>`, assinado ad-hoc. No Windows, atalho .lnk com
   AppUserModelID próprio. O Launcher é o dono do login e das regras de arquivo (ponte); os apps falam com ele por
   um canal local (socket Unix / pipe do Windows, com chave em arquivo só do usuário).
2. Só atalhos para o Launcher: no Mac o Cmd+Tab continuaria "Integris Launcher". Descartada.
3. Cada app como Electron completo e independente: ~300 MB por app e um login por app. Descartada.

## Como (decisões)
- **Processo do app** (`motor/app-sozinho.js`): userData próprio (`<dados>/janelas/<id>`, trava de instância por app),
  serve `integris://apps` da cópia instalada (mesmo `servidor.js`), ponte por RPC ao Launcher, abre a janela do app.
  Fechou a janela, o processo sai.
- **Login:** a sessão dos apps fica no Launcher (arquivo pelo cofre). O app recebe a sessão pelo canal e grava no
  próprio localStorage. A renovação (`/auth/v1/token?grant_type=refresh_token`) e o `logout` do supabase-js são
  interceptados no processo do app e respondidos pelo Launcher, que renova uma vez só (fila) e devolve a sessão
  atual a todos. Sair no Launcher fecha os apps.
- **Sem Launcher rodando:** o app liga o Launcher escondido (endereço em `launcher.json`, gravado pelo Launcher) e espera o canal.
- **Abrir pelo Launcher:** o cartão "Abrir" liga o processo do app (Mac: `open` no bundle; outros: o executável com `--app`).
  Se já estiver aberto, o Launcher pede pelo canal para ele aparecer.
- **Atalhos** (`motor/atalhos.js`): criados ao instalar, removidos ao desinstalar, refeitos ao abrir o Launcher se faltarem
  ou se o Launcher mudou de versão. Ícone do catálogo convertido para PNG (canvas numa janela escondida); Mac: `sips`
  para .icns; Windows: .ico com PNG dentro.
- **Mac:** Launcher rodando de dentro do .dmg ou de Downloads (App Translocation) não cria apps: avisa para mover para Aplicativos.
  Pasta: /Applications/Integris (se não der, ~/Applications/Integris).
- **Testes:** fumaça do Launcher abre o app em processo separado (Linux), confere sessão, renovação pelo Launcher, ponte,
  link entre apps e atalho .desktop; no CI do Mac, o mesmo com o bundle clonado de verdade.

## Para quem for construir
Nomes de arquivos e mensagens em português, no padrão do repositório. Manter as regras da ponte (oculto, #, ≈ Backup,
Lixeira) só no Launcher.
