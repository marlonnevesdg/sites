# Integris Drive · app do Mac e do Windows

App instalável do Integris Drive para o Mac (Hackintosh) e para o PC com Windows 10/11. Usa a mesma interface da prévia (`../integris-agente`), agora com as pastas de verdade.

**Só a pasta que você escolher vai para o Integris.** O app não deixa escolher o disco inteiro (C:\, D:\, `/Volumes/HD 5TB`), a pasta pessoal inteira nem pastas do sistema. A partir da pasta escolhida você marca os perfis.

## O que já funciona

- **Conta do Integris**: entra com o mesmo e-mail e senha do life-dev.online; o nome e os perfis vêm do app Perfis do Integris (as pastas já marcadas continuam marcadas). A sessão fica cifrada pelo sistema (DPAPI no Windows, Keychain no Mac); a senha não é guardada
- Janela do app (semáforo do macOS; no Windows, minimizar/maximizar/fechar à direita) e um ícone na barra de menus do Mac ou na bandeja do Windows (fechar a janela não fecha o app)
- Abre junto com o computador (Ajustes › Abrir com o Mac / Abrir com o Windows) e mantém o computador acordado
- **Escolher pasta** pelo Finder: pasta do usuário (cada subpasta com nome de perfil vira o perfil, você marca quais) ou pasta de um perfil
- Perfis, Unificado e Por origem, colunas, lista e miniaturas, com as pastas reais
- Miniaturas pelo Quick Look do macOS ou pelas miniaturas do Windows (as do Explorador), guardadas em cache
- Visor: setas, informações, **Abrir com** (apps instalados; no Windows também “Outro app…”), **Mostrar no Finder / Explorador**, **Lixeira** (pasta `Lixeira` no mesmo lugar) e **Excluir** (vai para a Lixeira do sistema)
- Downloads: lista os Downloads do Mac e copia um arquivo para a pasta certa do perfil
- HD reconhecido pelo UUID (Mac) ou pelo número de série do volume (Windows): se o endereço mudar (`/Volumes/HD 5TB 1`, ou a letra passar de D: para E:), o app acha e ajusta sozinho
- Pastas vigiadas: ao mudar algo no disco, a lista atualiza quando você volta para a janela

## Pastas (padrão de 11/12/2026)

`Integris Drive LOCAL › Conta - LOCAL › Perfil LOCAL › Perfil - Área LOCAL`, com LOCAL = nome curto do disco (PC, HD1TB, HD5TB) e o nome resumido do perfil (sigla) no lugar do nome, quando existir (`motor/pastas.js`, testado em `build/testar-pastas.js`).
- Escolher a pasta `Integris Drive HD1TB` entra na pasta da conta (`Seu Nome - HD1TB`), criando se ainda não existe
- A pasta do perfil é reconhecida pelo nome novo (`Pessoal HD1TB`, `CNR HD1TB`) ou pelo antigo (`Pessoal`); com as duas, vale a nova
- Perfil sem pasta: a pasta nova sai como `Perfil LOCAL`
- » Triagem e « Lixeira em cada perfil e em cada sub-perfil (`Perfil - Subs LOCAL › Perfis › Sub-perfil LOCAL`); a ≈ Backup não é criada nem lida
- Botão **Criar pastas** (tela do perfil e menu do perfil sem pasta): escolhe o local e cria a pasta do perfil, a » Triagem, a « Lixeira e todas as áreas e subpastas da Organização Exemplo do Memor.ia, com o nome do perfil e do local (`Pessoal - Áudios HD1TB/Vozes/Sermões`). Usa as pastas que já existem em qualquer formato, não duplica e nunca move nem apaga. Ficam de fora as sugestões (Photoshop, Illustrator, PowerPoint, Sketchup, Plataformas), os exemplos (ano, pessoa, projetos) e a ≈ Backup. A árvore está em `motor/pastas.js` (`ESTRUTURA`)

## Regras que o app nunca quebra

- Pasta ou arquivo **oculto**, que **começa com #** (pasta ignorada), **#Arquivados** e a **≈ Backup**: não são lidos, nem o nome chega à interface, e o servidor interno recusa (403). No Windows, oculto é também o **atributo** oculto ou de sistema (não só o nome com ponto), e o servidor só entrega o que a última leitura mostrou
- `node_modules`, `vendor`, `build` e `dist` não são lidos. Pacote DEV vira um item só
- Link simbólico (e junção do Windows) não é seguido. Nada fora das pastas escolhidas (e dos Downloads) é entregue
- A interface não tem acesso ao Node nem ao disco: só às ações do `preload.js`

Ainda não existe nesta versão: acesso pela rede de casa e pelo navegador (life-dev.online), Google Drive pela API, Arquivos Online e cópias temporárias.

## Instalar no Windows

1. Baixe `Integris-Drive-Instalar-….exe` em **Releases › Integris Drive (última versão)** (ou o `…-win-x64.zip`, que roda sem instalar).
2. Abra o instalador. Como o app ainda não é assinado, o Windows mostra “O Windows protegeu o computador”: clique em **Mais informações › Executar assim mesmo**.
3. O ícone fica na bandeja (perto do relógio). Clique nele para abrir a janela.

As configurações ficam em `%APPDATA%\Integris Drive\config.json`.

## Instalar no Mac

1. Baixe `Integris-Drive-…-mac-x64.dmg` em **Releases › Integris Drive (última versão)**. Também fica em **Actions**, no último build (artefato `Integris-Drive-mac`).
2. Abra o .dmg e arraste o **Integris Drive** para **Aplicativos**.
3. Na primeira vez, o macOS bloqueia (o app é assinado ad-hoc, mas não pela Apple). Vá em **Ajustes do Sistema › Privacidade e Segurança** e clique em **Abrir mesmo assim**.
   - Se aparecer “está danificado”, rode no Terminal:

     ```bash
     xattr -cr "/Applications/Integris Drive.app"
     ```
4. Quando o macOS pedir acesso a Documentos, Mesa, Downloads ou volumes removíveis, permita.

As configurações ficam em `~/Library/Application Support/Integris Drive/config.json`.

## Desenvolver

```bash
npm ci
```

```bash
npm start
```

```bash
npm test
```

```bash
npm run dist:mac
```

- `npm run ui` copia a interface de `../integris-agente` para `ui/`, em modo nativo (sem área de trabalho falsa, sem simulador, sem dados fictícios)
- `npm test` roda as 52 regras e testa a leitura real das pastas numa árvore de exemplo (oculto, #Arquivados, links, `../`)
- `npm run fumaca` abre o app numa pasta de exemplo e confere o servidor de arquivos (oculto, #Arquivados, link, fora da pasta)
- O .dmg e o instalador do Windows são gerados pelo GitHub Actions (`.github/workflows/integris-drive.yml`) num Mac e num Windows da nuvem, a cada push. No Windows o teste de fumaça roda no app já empacotado, com arquivos ocultos pelo atributo do Windows

## Estrutura

| Arquivo | O que faz |
| --- | --- |
| `main.js` | Janela, barra de menus, menus do macOS, servidor `integris://` e as ações no disco |
| `preload.js` | A ponte: as únicas ações que a interface pode pedir |
| `motor/disco.js` | Lê as pastas com as regras do Integris; UUID dos volumes; checagem de caminho; pastas proibidas |
| `motor/windows.js` | Só no Windows: discos e o atributo oculto/sistema (PowerShell), programas instalados |
| `motor/snapshot.js` | Monta os dados que a interface usa |
| `motor/integris.js` | Conta do Integris: login (Supabase do LifeDEV), sessão cifrada e perfis do app Perfis |
| `motor/previas.js` | Miniaturas (Quick Look no Mac, miniaturas do Windows), com cache |
| `motor/config.js` | Usuários, perfis, pastas escolhidas e ajustes |
