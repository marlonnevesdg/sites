# Integris Drive (prévia web)

Prévia, no navegador, do **Integris Drive**, o app de macOS que coloca no Integris as pastas escolhidas do Mac, dos HDs externos e do Google Drive. Simula a mesa do macOS: o ícone na barra de menus, a janela do app e o Explorer de quem abre o arquivo de fora. O painel **Simulador** à direita dispara eventos e pedidos de teste, incluindo um **Simular um dia** de 30 segundos que passa por tudo (fotos novas, acessos de fora, vídeo, oculto recusado, projeto no Drive e de volta, cópias vencendo). Ele não existe no app de verdade.

**Como abrir:** sirva a pasta (`python3 -m http.server`) e abra `index.html`. Para ir direto a uma tela, use `#perfil` (inicial), `#locais`, `#drive` etc.

**Testes das regras:** `node test/regras.test.js` (os mesmos casos rodam no botão "Rodar testes das regras" do simulador).

Fotos e vídeos de exemplo vieram da internet: fotos do Picsum (picsum.photos), vídeo e áudio de exemplo do MDN. As miniaturas leves em `midia/previas/` foram geradas com ffmpeg do mesmo jeito que o agente fará (WebP de 200 px, WebP animado para vídeo, forma de onda para áudio).

## Máquinas e acesso

- **Cada máquina roda o Integris Drive** (Hackintosh, Thinkpad, PC Branco, DELL16): publica as pastas escolhidas nela e enxerga as das outras. Locais mostra uma seção por máquina; só a máquina em que o app está pode ser editada.
- **Navegador (online):** o Integris pela web (life-dev.online) vê todo o Integris Drive, menos Downloads e o grupo "Esta máquina".
- **Como o arquivo chega:** da própria máquina, direto do disco; de outra máquina em casa, direto por ela pela rede de casa; de máquina fora de casa (DELL16) ou pelo navegador, pelo servidor (cópia temporária ou streaming). Máquina desligada: catálogo e prévias seguem, o original não abre.
- No simulador, "Ver como" escolhe a máquina ou o navegador, e dá para ligar e desligar cada máquina.

## Abas

- **Perfis** (inicial): cartões de todos os perfis, por usuário. Ao entrar em um, as pastas dele aparecem unificadas (ou por origem).
- **Locais:** as pastas escolhidas em cada lugar e de qual usuário e perfil elas são.
- **Tarefas:** o que o Integris Drive está fazendo no Mac (listar pastas, gerar prévias, enviar ao Drive).
- **Histórico:** o que foi aberto, baixado ou salvo pelo Integris, de qual aparelho, e o que foi recusado.
- **Arquivos Online:** arquivos e projetos mandados ao seu Google Drive; quando alguém altera lá, você escolhe aplicar no PC.
- **Cópias temporárias:** cópia no servidor do original aberto de fora, para abrir rápido de novo; some sozinha depois de alguns dias sem uso.
- **Segurança** e **Ajustes**.

## Como o Integris Drive funciona (o que a prévia mostra)

- **Só pastas escolhidas.** O Mac e os HDs nunca vão inteiros. Você escolhe a **pasta do usuário** num local (HD 5TB, HD 1TB, disco do Hackintosh, Google Drive); cada subpasta com o nome de um perfil vira aquele perfil. Subpasta sem perfil com esse nome não sobe. Também dá para ligar uma pasta a um perfil só.
- **Hierarquia:** Usuário › Perfil › Imagens (Inspirações, Estoque, Lembranças, Conteúdos) · Vídeos (as mesmas e Tutoriais) · Projetos · Documentos · Design · Desenvolvedor · Áudios · Diário. O Integris mostra nessa ordem.
- **Usuários e perfis:** Marlon (Ativação Integral, ProLife, Crescer na Real, Inteligência Analógica, LifeStudio, LifePrint, Pessoal, CameraLife, Projeto Levitas, Herdade, Marcos, Trabalho, Liven, Design, Integris), Débora (Pessoal) e Matteo (Pessoal).
- **Máquinas:** Hackintosh (com o agente: HD 5TB, HD 1TB, disco do sistema e Google Drive), PC Branco, Thinkpad e DELL16 (aparecem como "sem agente" até ele ser instalado nelas).
- **Unificado ou por origem.** Um perfil pode ter pastas em lugares diferentes. Por padrão o Integris mostra tudo unificado (em Imagens aparece o que está no HD de 5 TB e no de 1 TB, cada item com um selo do local). "Por origem" mostra cada pasta como ela está no disco. Arquivos iguais (mesmo hash) em dois locais aparecem como duplicados.
- **HD desligado:** o catálogo e as prévias continuam online. Só o original fica indisponível.
- **Perfis escolhidos por local:** na pasta do usuário você marca quais perfis entram (clicando nas etiquetas). Subpasta de perfil não marcada, pasta sem nome de perfil e arquivo solto aparecem riscados e não são lidos.
- **Espaço:** cada local mostra o total, o ocupado e quanto disso é do Integris, e tem o botão Abrir (Finder, ou navegador no caso da API).
- **HD reconhecido pelo UUID:** se o endereço mudar (por exemplo, `/Volumes/HD 5TB 1`), o app acha o mesmo HD e ajusta. Outro HD com o mesmo nome é ignorado. No Mac não existe letra de unidade; o equivalente ao `H:\` é `/Volumes/<nome do HD>/`.
- **Google Drive, duas formas:** *Drive para computador* (pasta no Mac: só gera prévia do que já está baixado, para não forçar o download) e *Conta Google pela API* (usa as miniaturas do Google, alcança "Compartilhados comigo", token no Keychain). A tela "Como funciona" compara as duas.
- **Pasta do sistema `Meu Drive/Integris`:** guarda Prévias, Temporários e Enviados. Nunca é listada nem escolhida como local, e só o app mexe nela.
- **Upload de casa:** medido automaticamente a cada 6 horas (e no botão "Medir agora"); é usado para estimar o tempo de abrir de fora.
- **Abrir:** foto e documento vão ao cache do servidor (apagado depois de X dias sem uso). Vídeo vai em streaming HLS. Em casa, vem direto do Mac. O tempo exibido é calculado pelo upload de casa (30 Mb/s na demonstração).
- **Editar:** PSD, AI, Excel, Word e similares não abrem dentro do Integris. O botão Editar pergunta onde: Google Docs/Planilhas/Apresentações (para arquivos de escritório) ou Baixar. O arquivo fica "em edição" e, ao voltar, vira nova versão, com a anterior guardada.
- **Enviar ao Google Drive:** o agente manda o arquivo, ou a pasta de um projeto, direto do disco para o seu Drive. O servidor não participa. A cópia fica ligada ao original: quando alguém altera no Drive, aparece "Alterado no Drive" com o que mudou, e você escolhe **Aplicar no PC** (grava no disco e guarda a versão anterior) ou **Manter o do PC**. Editar no Google Docs usa esse mesmo caminho.
- **Projeto** (pasta que começa com `2025.04.23` ou `2025-04-23`): cartão largo com capa, data e cliente.
- **Pacote DEV:** vira um item só, com a etiqueta DEV. Não há capa automática; se a pasta tiver um `capa.jpg` ou `capa.png`, ela aparece. Ações: Baixar ZIP e Abrir site (só site estático, um arquivo por pedido).
- **Biblioteca de fontes:** item próprio com amostras e ativação sob demanda (sem pacote de fontes e sem ativação automática por arquivo).

## Regras fixas de segurança (em `js/regras.js`, com testes)

- **#Arquivados:** qualquer pasta ou arquivo com `#Arquivados` no nome, e tudo dentro dele, fica bloqueado de vez. Não é lido, catalogado, enviado nem registrado.
- **Ocultos** (`.env`, `.git`, `.DS_Store`, `._arquivo`, `Thumbs.db`, flag de oculto): nunca aparecem e nunca saem do Mac, de lugar nenhum (internet, rede de casa ou o próprio Mac). Não existe opção para mostrá-los. Nunca entram no histórico nem nas cópias temporárias.
- Recusa `..`, caminho absoluto e link simbólico que sai da pasta escolhida.
- `node_modules`, `vendor`, `build` e `dist` são ignorados.
- Nada se apaga (vai para a pasta Lixeira no mesmo lugar) e nada se move. Há um limite de arquivos por vez.
- Botão de pânico: corta a conexão, que só volta religando no próprio Mac.

Fora do escopo por enquanto: app de celular, IA dentro do app (a IA será o Claude Code conectado) e área de Saúde.

## Proposta para o app nativo de macOS

| Parte | Proposta |
| --- | --- |
| Linguagem | **Swift + SwiftUI** (`MenuBarExtra` para o ícone, janela de ajustes em SwiftUI). Acesso direto a FSEvents, QuickLookThumbnailing, Keychain, IOKit (SMART, impedir repouso) e DiskArbitration (UUID do volume, montar e desmontar). Pouca memória rodando o dia todo. |
| Iniciar sozinho | LaunchAgent pelo `SMAppService` (macOS 13+), que volta depois de reiniciar. |
| Vigiar | FSEvents por volume, com o último `eventId` salvo, para comparar só a diferença quando o HD volta. |
| Prévias | QuickLookThumbnailing (PSD, AI, PDF, imagens), `ffmpeg` embutido para vídeo (WebP animado e HLS), `pdftoppm` para carrossel de páginas. |
| Conexão | Só de saída. Recomendo começar com **long-polling HTTPS no `api.php`** da Hostinger (funciona em hospedagem compartilhada). Supabase Realtime fica como segunda opção. |
| Chave | Keychain, com login por passkey no primeiro uso. |
| Regras | As mesmas de `js/regras.js`, portadas para Swift, com os mesmos casos de teste. |

**MVP:** escolher uma pasta de um HD externo, catalogar e enviar as prévias, e abrir uma foto de fora de casa pelo Explorer, com as regras de oculto, #Arquivados e path traversal já valendo. Depois vêm vídeo em HLS, edição com nova versão, Enviar ao Google Drive com Aplicar no PC, pacote DEV e biblioteca de fontes.

## Estrutura

```
index.html
css/   base · componentes · janela · telas
js/    regras (regras puras) · casos (testes) · dados (fictícios) · agente (motor simulado)
       ui-base · ui-comum · ui-pastas (Locais) · ui-integris (Perfil) · ui-atividade · ui-drive · ui-seguranca
       ui-explorer · ui-menubar · simulador · app
midia/ fotos e vídeos de exemplo + previas/
test/  regras.test.js
```
