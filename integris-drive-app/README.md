# Integris Drive · app do Mac

Primeira versão instalável do Integris Drive para o Mac (Hackintosh). Usa a mesma interface da prévia (`../integris-agente`), agora com as pastas de verdade.

## O que já funciona

- Janela do app, com o semáforo do macOS, e um ícone na barra de menus (fechar a janela não fecha o app)
- Abre junto com o Mac (Ajustes › Abrir com o Mac) e mantém o Mac acordado
- **Escolher pasta** pelo Finder: pasta do usuário (cada subpasta com nome de perfil vira o perfil, você marca quais) ou pasta de um perfil
- Perfis, Unificado e Por origem, colunas, lista e miniaturas, com as pastas reais
- Miniaturas pelo Quick Look do macOS (fotos, vídeos, PDF, PSD, AI), guardadas em cache
- Visor: setas, informações, **Abrir com** (apps instalados), **Mostrar no Finder**, **Lixeira** (pasta `Lixeira` no mesmo lugar) e **Excluir** (vai para a Lixeira do macOS)
- Downloads: lista os Downloads do Mac e copia um arquivo para a pasta certa do perfil
- HD reconhecido pelo UUID: se o endereço mudar (ex.: `/Volumes/HD 5TB 1`), o app acha e ajusta sozinho
- Pastas vigiadas: ao mudar algo no disco, a lista atualiza quando você volta para a janela

## Regras que o app nunca quebra

- Pasta ou arquivo **oculto** e **#Arquivados**: não são lidos, nem o nome chega à interface, e o servidor interno recusa (403)
- `node_modules`, `vendor`, `build` e `dist` não são lidos. Pacote DEV vira um item só
- Link simbólico não é seguido. Nada fora das pastas escolhidas (e dos Downloads) é entregue
- A interface não tem acesso ao Node nem ao disco: só às ações do `preload.js`

Ainda não existe nesta versão: acesso pela rede de casa e pelo navegador (life-dev.online), Google Drive pela API, Arquivos Online e cópias temporárias.

## Instalar

1. Baixe `Integris-Drive-…-x64.dmg` em **Releases › Integris Drive (última versão)**. Também fica em **Actions**, no último build (artefato `Integris-Drive-mac`).
2. Abra o .dmg e arraste o **Integris Drive** para **Aplicativos**.
3. Na primeira vez, o macOS bloqueia (o app ainda não é assinado pela Apple). Vá em **Ajustes do Sistema › Privacidade e Segurança** e clique em **Abrir mesmo assim**.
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
- O .dmg é gerado pelo GitHub Actions (`.github/workflows/integris-drive-mac.yml`) num Mac da nuvem, a cada push

## Estrutura

| Arquivo | O que faz |
| --- | --- |
| `main.js` | Janela, barra de menus, menus do macOS, servidor `integris://` e as ações no disco |
| `preload.js` | A ponte: as únicas ações que a interface pode pedir |
| `motor/disco.js` | Lê as pastas com as regras do Integris; UUID dos volumes; checagem de caminho |
| `motor/snapshot.js` | Monta os dados que a interface usa |
| `motor/previas.js` | Miniaturas pelo Quick Look, com cache |
| `motor/config.js` | Usuários, perfis, pastas escolhidas e ajustes |
