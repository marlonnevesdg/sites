# Prompt para o Integris (life-dev.online): integrar o Integris Drive

> Copie tudo a partir da linha abaixo e mande para a sessão que tem acesso total ao Integris (servidor da Hostinger + Supabase LifeDEV).

---

Você vai preparar o **Integris** (life-dev.online, PHP na Hostinger, dados em `integris-dados/`, login pelo Supabase do projeto **LifeDEV** `liwbuoosxtzjuogphkwn`) para se integrar ao **Integris Drive**. O Integris Drive é um app instalável (Electron) para Windows e Mac, já pronto na parte local. Ele coloca no Integris **só as pastas que o usuário escolher** do computador e dos HDs externos, organizadas em **Conta › Perfis › pastas padrão**. O código do app está no GitHub `marlonnevesdg/sites`, branch `claude/stoic-wright-f994zp`, pastas `integris-drive-app/` (o app) e `integris-agente/` (a interface, que também roda no navegador).

Antes de começar, **leia no Memor.ia**:

- as Orientações gerais (Oficial e Só IA);
- as Orientações de perfis;
- as orientações dos apps **Perfis**, **Contas**, **Explorer** e **Projetos**.

Siga a convenção de pastas do perfil que estiver lá. No fim, crie no Memor.ia a orientação do app **Integris Drive** (Oficial + Só IA) com o que for implementado.

Trabalhe em fases, na ordem abaixo. Não pule as regras da seção 1 em nenhum momento.

## 1. Regras que nunca podem ser quebradas

1. **Só a pasta escolhida vai para o Integris.** Nunca o disco inteiro (C:\, D:\, `/Volumes/HD 5TB`), a pasta pessoal inteira (`C:\Users\Marlon`, `/Users/marlon`) ou pastas do sistema. Quem escolhe a pasta no disco é sempre o app no computador. A versão online só escolhe entre as pastas que o app já informou.
2. **Ocultos e #Arquivados não existem para o Integris.**
   - Oculto é qualquer parte do caminho que comece com `.`, os lixos do sistema (`.DS_Store`, `Thumbs.db`, `desktop.ini`…) e, no Windows, o atributo oculto ou sistema.
   - #Arquivados é qualquer parte com `#arquivados`, sem diferenciar maiúsculas.
   - O app já não envia nada disso. **Mesmo assim, o servidor deve recusar** qualquer dado que traga esses nomes:
     - não grava;
     - não registra no histórico;
     - responde erro `oculto` ou `arquivado`.
   - Não pode existir opção para "mostrar ocultos".
3. **Nada é apagado nem movido pelo Integris.** Pelo Integris (online) só se pode:
   - **criar pasta**;
   - **pedir uma cópia temporária** (fase 2).
   - "Apagar" sempre significa mover para uma pasta `Lixeira` no mesmo lugar. Quem faz isso é o app no computador, nunca o servidor.
   - "Excluir de vez" existe só no próprio computador.
4. **Pânico:** um botão no Integris (online) e no app corta a conexão de **todos** os aparelhos da conta na hora. Só volta religando no próprio computador.
5. **Cada perfil guarda o que é só dele.** Uma foto do Pessoal não aparece no Trabalho. Toda consulta filtra pela conta logada e pelos perfis a que ela tem acesso.
6. **Dono de tudo é a conta logada.**
   - Toda rota confere o `user_id` do token (`X-Sessao`).
   - A conta só vê e altera máquinas, locais, destinos e pedidos dela ou das contas que ela administra (ex.: o Matteo, que não tem login, administrado pelo Marlon).

## 2. O modelo

- **Conta** é o usuário do Integris.
  - É a mesma conta do Supabase Auth (LifeDEV), usada no `/login.html`.
  - A **mesma conta entra no Integris Drive**, como uma conta Google entra em todos os apps do Google.
  - Contas sem login (ex.: Matteo) continuam no app Contas, com responsáveis. Quem as administra vê e organiza o Drive delas.
- **Perfis** são **os perfis do app Perfis** (`/app_perfis/api.php?a=lista`), incluindo perfil dentro de perfil. O Integris Drive **não tem lista própria**: hoje o app usa uma lista fixa de teste, e ela vai ser trocada pela do Integris.
- **Máquina** é cada computador com o app instalado (ex.: "PC do escritório", Windows; "Hackintosh", macOS).
- **Estrutura no disco (exemplo real):**

  ```
  Integris Drive/            ← a pasta escolhida no app (o local)
    Marlon Neves/            ← a pasta da conta (nome da conta)
      Herdade/               ← pasta de perfil: entra no Integris
      Pessoal/               ← pasta de perfil: entra no Integris
      Trabalho/
      Coisas soltas/         ← pasta que não é de perfil: NÃO é listada, NÃO vai para o Integris
    Débora/                  ← outra conta (se esse local for compartilhado)
  ```

  Dentro da pasta da conta, só as pastas com nome de perfil daquela conta são listadas. Pastas avulsas não aparecem em lugar nenhum (nem o nome vai para o servidor).
- **Local** é uma pasta escolhida no app de uma máquina. Ela pode ser de dois tipos:
  - **pasta do usuário**: cada subpasta com nome de perfil vira aquele perfil, e o usuário marca quais entram;
  - **pasta de um perfil**: a pasta inteira é de um perfil só.
  - O local é reconhecido pelo volume (UUID no Mac, número de série no Windows), porque a letra ou o endereço do HD pode mudar.
- **Destino** diz onde cada perfil fica: em qual local e em qual subpasta. Também diz onde ficam as pastas padrão dele (ex.: Documentos do perfil Herdade em `HD 5TB › Marlon › Herdade › Documentos`).
  - **O destino é editável dos dois lados**: no app (PC/Mac) e no Integris Drive online.
  - O servidor é a fonte da verdade dos destinos. A máquina é a fonte da verdade dos locais (caminhos reais no disco).
- **Local online ("Armazenar online")** é para o perfil que ainda não tem pasta num computador.
  - Os arquivos dele ficam no armazenamento online do Integris.
  - Use a pasta `Integris/Perfis/<id do perfil>` do Google Drive, que os apps já usam. Se o Google Drive não for possível, use outro armazenamento do servidor e explique o motivo.
  - Mostre o espaço usado. Avise que isso ocupa o Google Drive e que o ideal é escolher uma pasta num computador.

## 3. Fase 1 · servidor (`/app_drive/`)

Crie o app **Integris Drive** no Integris:

- `app_drive/api.php`, usando `inicio/_comum.php` para o login, como os outros apps;
- a página `app_drive/index.html` (seção 5);
- os dados em `integris-dados/drive/`.

Coloque o app no catálogo `inicio/js/apps.js`, grupo `sistema`, com ícone. Em `INFO_DEV`, registre onde ficam os dados.

### 3.1 Arquivos de dados (JSON, um por conta, gravação atômica com arquivo temporário + rename)

`integris-dados/drive/<user_id>.json`:

```json
{
  "versao": 17,
  "panico": { "ligado": false, "em": null, "por": null },
  "maquinas": [
    { "id": "maq_8f2c…", "nome": "PC do escritório", "so": "Windows", "versao_app": "0.2.0",
      "registrada_em": "2026-12-04T19:00:00Z", "ultimo_sinal": "2026-12-04T19:10:00Z" }
  ],
  "locais": [
    { "id": "loc_51ab…", "maquina": "maq_8f2c…", "nome": "Marlon", "exibicao": "HD 5TB › Marlon",
      "volume": { "uuid": "A1B2-C3D4", "nome": "HD 5TB", "tipo": "hd" },
      "tipo": "usuario", "conta": "<user_id do dono da pasta>", "perfil": null,
      "subpastas": [ { "nome": "Herdade", "perfil": "herdade" }, { "nome": "Pessoal", "perfil": "pessoal" }, { "nome": "Solta", "perfil": null } ],
      "conectado": true, "desligado": false, "espaco": { "total": 5000000000000, "usado": 3100000000000 } },
    { "id": "loc_online_herdade", "maquina": null, "tipo": "online", "perfil": "herdade", "conta": "<user_id>",
      "armazenamento": "google-drive:Integris/Perfis/herdade" }
  ],
  "destinos": [
    { "conta": "<user_id>", "perfil": "herdade", "local": "loc_51ab…", "subpasta": "Herdade",
      "pastas": { "documentos": "Herdade/Documentos", "imagens": "Herdade/Imagens" },
      "atualizado_em": "…", "atualizado_por": "online|maq_8f2c…" }
  ],
  "pedidos": [ ]
}
```

- `versao` sobe a cada mudança. O app usa esse número para saber se precisa baixar a configuração de novo.
- `subpastas` contém **só as pastas de perfil** que existem no local (primeiro nível da pasta da conta), já sem ocultos e #Arquivados. Pastas avulsas não são enviadas.
- `pastas` usa as chaves da convenção de pastas do perfil.
- **A convenção está no Memor.ia:** o padrão dos nomes e a lista de pastas que **devem existir** e que **não devem existir** dentro de um perfil. Exponha essas regras na rota `a=convencao`, no formato abaixo, para o app e o online usarem exatamente as mesmas regras e nomes:

  ```json
  { "versao": 3,
    "pasta_da_conta": "{nome da conta}",
    "pasta_do_perfil": "{nome do perfil}",
    "devem_existir": [ { "chave": "documentos", "nome": "Documentos" }, … ],
    "nao_devem_existir": [ "…" ],
    "opcionais": [ { "chave": "…", "nome": "…" } ],
    "observacoes": "texto curto do Memor.ia, se houver" }
  ```

  Os campos podem mudar se o Memor.ia pedir outra forma; nesse caso, me diga o formato final.

### 3.2 Rotas (todas com `X-Sessao: <access_token do Supabase>`, JSON, erro sempre `{ "erro": "texto" }` com status HTTP certo)

| Rota | Quem chama | O que faz |
| --- | --- | --- |
| `GET a=eu` | app e online | `{ user_id, nome, email, admin, contas: [{ user_id/id, nome, tutela, perfis: [...] }] }`. A conta logada e as contas que ela administra, cada uma com seus perfis (mesmo formato de `/app_perfis/api.php?a=lista`: id, nome, cor, imagens, capa, pai). É daqui que o app tira usuários e perfis. |
| `GET a=convencao` | app e online | Regras das pastas do perfil, vindas do Memor.ia (formato na seção 3.1). |
| `GET a=config&versao=N` | app | Se `versao` do servidor == N: `{ igual: true }`. Senão, tudo o que a máquina precisa: `{ versao, panico, locais, destinos, convencao }`. |
| `POST a=maquina` | app | Registra ou atualiza a máquina: `{ id?, nome, so, versao_app }`. Sem `id`, cria `maq_<aleatório>` e devolve. |
| `POST a=sinal` | app (a cada 60 s) | `{ maquina, locais: [{ id, conectado, espaco }] }`. Atualiza `ultimo_sinal`. Responde `{ versao, panico, pedidos: <quantidade pendente> }`. Online mostra a máquina como ligada se o último sinal tiver menos de 3 min. |
| `POST a=locais` | app | Substitui **os locais daquela máquina** (a máquina é a fonte da verdade): `{ maquina, locais: [...] }`. O servidor mantém os `id` que já existiam, valida as regras (seção 3.3) e sobe `versao`. Local removido no app vira `removido: true` (não apaga destinos: marca o destino como "sem local"). |
| `POST a=destino` | app e online | `{ conta, perfil, local, subpasta, pastas }`. Define onde o perfil fica. Valida que o local é da conta e que a subpasta existe em `subpastas` (ou vai ser criada por um pedido `criar_pasta`). Sobe `versao`. |
| `POST a=online` | online | `{ conta, perfil }`. Cria o local `tipo: "online"` daquele perfil ("Armazenar online") e o destino dele. |
| `POST a=pedido` | online | Cria um pedido para a máquina (3.4). Devolve `{ id }`. |
| `GET a=pedidos&maquina=ID` | app (a cada 15 s; 3 s quando houver pedido recente) | Pedidos `pendente` dos locais daquela máquina. Marca cada um como `entregue`. |
| `POST a=pedido_resultado` | app | `{ id, ok, erro?, dados? }`. Marca `feito` ou `recusado`. |
| `GET a=pedido&id=` | online | Estado de um pedido (para a tela acompanhar). |
| `POST a=panico` | online e app | Liga o pânico da conta. Todas as rotas da conta, exceto `a=religar`, `a=eu` e `a=config`, passam a responder `423 { erro: "panico" }`. |
| `POST a=religar` | **só o app** | `{ maquina }`. Só aceita se a máquina estiver registrada. Desliga o pânico. |
| `GET a=destino&perfil=ID&pasta=documentos` | outros apps do Integris | `{ tem: true, onde: "HD 5TB › Marlon › Herdade › Documentos", tipo: "hd", maquina_ligada: true }`, ou `{ tem: false, online: <true se armazena online> }`. Usado pelo aviso da seção 4.3. |

### 3.3 Validações no servidor (todas as rotas que recebem nomes ou caminhos)

- Qualquer parte de caminho que comece com `.`, contenha `#arquivados`, seja um lixo do sistema (`.DS_Store`, `Thumbs.db`, `desktop.ini`, `$RECYCLE.BIN`, `System Volume Information`) ou seja `..` é **recusada**: `400 { erro: "oculto" }`, `{ erro: "arquivado" }` ou `{ erro: "caminho" }`. Não registre o nome em log.
- Caminhos são sempre **relativos ao local**, com `/`. Nunca aceite caminho absoluto (`C:\…`, `/Users/…`) vindo do online.
- O nome de pasta nova segue as regras de nome:
  - até 120 caracteres;
  - sem `/ \ : * ? " < > |`;
  - sem terminar com ponto ou espaço;
  - não pode ser um nome reservado do Windows (CON, PRN, AUX, NUL, COM1–9, LPT1–9).
- O local tem que ser da conta logada, ou de uma conta que ela administra.
- Limite de tamanho do corpo: 1 MB.

### 3.4 Pedidos (fila para a máquina)

```json
{ "id": "ped_…", "tipo": "criar_pasta", "local": "loc_51ab…", "caminho": "Herdade/Documentos",
  "perfil": "herdade", "motivo": "Pasta de Documentos do perfil Herdade",
  "estado": "pendente|entregue|feito|recusado|expirado", "criado_em": "…", "criado_por": "online",
  "resultado": null }
```

- **Fase 1 tem um tipo só: `criar_pasta`.** Escolher o local de um perfil gera, sozinho, os pedidos para criar a pasta da conta (se faltar), a pasta do perfil e todas as pastas que **devem existir** pela convenção. Nunca cria as que **não devem existir**.
  - A máquina confere tudo de novo:
    - está dentro do local;
    - não é oculto nem #Arquivados;
    - não sobe com `..`;
    - se a pasta já existe, só confirma.
  - Então ela cria a pasta, sem apagar nem mover nada, e devolve `{ ok: true, dados: { criada: true|false } }`.
  - Em seguida o servidor atualiza `subpastas` do local (se for primeiro nível) e o destino, quando o pedido veio da escolha de um destino.
- Pedido sem resposta em 7 dias vira `expirado`.
- Guarde só os últimos 200 pedidos por conta.
- Fase 2 (não fazer agora, só deixar o formato pronto): `copia_temporaria` (abrir um arquivo online: a máquina envia uma cópia temporária, que se apaga sozinha).

## 4. Fase 1 · mudanças nos apps que já existem

### 4.1 Perfis (`/app_perfis/`)

- **Notificação:** todo perfil **sem local físico** (sem pasta num computador) mostra no app Perfis uma notificação. Ela aparece na lista e na página do perfil, discreta e fixa, sem piscar, e fica até ser resolvida:

  > "Este perfil está usando só a memória do Google. Escolha um local físico para ele o quanto antes."

- O botão **Abrir no Integris Drive** leva para `/app_drive/#perfil/<id do perfil>`, que abre aquele perfil no Integris Drive online.
- A seção **Onde fica** na página do perfil mostra, só para ver:
  - o local atual. Por exemplo: "Integris Drive › Marlon Neves › Herdade · PC do escritório (ligado)", "Só no Google Drive · 1,2 GB" ou "Sem local";
  - onde ficam as pastas da convenção.
- A escolha do local é feita **dentro do Integris Drive** (seção 5), não no Perfis.

### 4.1b Escolher o local (no Integris Drive online e no app)

Faça como módulo compartilhado `inicio/js/drive-locais.js`, com o visual do Kit UI do DEV:

1. Mostra os locais da conta, de qualquer máquina, com ligado/desligado e espaço, e a opção "Armazenar online".
2. O usuário escolhe um local, e pronto: **a pasta é criada automaticamente.**
   - O caminho é `<local>/<pasta da conta>/<pasta do perfil>`, com os nomes da convenção.
   - Dentro dela ficam as pastas que **devem existir**.
   - São os pedidos `criar_pasta` da seção 3.4, e o destino é gravado com `a=destino`.
   - Se a pasta do perfil já existir no local (está em `subpastas`), só liga o destino e cria o que faltar.
3. A tela mostra o andamento: "aguardando o PC do escritório…", "pastas criadas".
   - Se a máquina estiver desligada, os pedidos ficam na fila e a tela avisa que serão criados quando ela ligar.
4. Trocar o local de um perfil que já tem local só muda o destino e cria as pastas no novo lugar. **Nada é movido nem apagado no local antigo.** Levar os arquivos é manual, no computador.

### 4.2 Contas (`/app_usuarios/`)

- Permita criar login para uma conta (ex.: a Débora), por convite do Supabase Auth. Assim ela entra no Integris e no Integris Drive com a conta dela.
- A rota que lista **as contas que eu administro** (com responsáveis) precisa estar disponível para o `a=eu` do Drive.

### 4.3 Aviso "escolha uma pasta" nos apps que guardam arquivos

Crie o módulo compartilhado `inicio/js/drive-destino.js`:

- `DriveDestino.aviso(elemento, perfilId, pasta)` consulta `/app_drive/api.php?a=destino…`.
- Se o perfil **não tem local físico**, mostra uma faixa discreta e fixa, que não pisca e fica até ser resolvida: "O perfil X está usando só a memória do Google. Escolha um local físico." O botão **Abrir no Integris Drive** leva para `/app_drive/#perfil/<id>`.
- Coloque esse aviso nos apps que guardam arquivos no Google Drive: Anotar, Receitas, Produtos, Lembranças, Saúde, Imagens e outros que existirem.
- Quando o perfil tiver pasta, os apps continuam como estão por enquanto. Levar os arquivos dos apps para a pasta do perfil é uma fase futura: deixe anotado no Memor.ia, sem fazer.

## 5. Fase 1 · Integris Drive online (`/app_drive/`)

É a versão online do mesmo app, com limitações. Use o visual da interface que já existe em `integris-agente/` (no GitHub), que tem o modo navegador. Se não der para reaproveitar agora, faça com o Kit UI do DEV, mantendo as mesmas telas e nomes.

- **Perfis:** os perfis da conta e das contas administradas, cada um com onde fica, o estado da máquina e o aviso "só na memória do Google". A rota `#perfil/<id>` abre direto o perfil, com o botão **Escolher local** (seção 4.1b).
- **Locais:** os locais de cada máquina (só leitura do caminho), com ligado/desligado, espaço e os perfis.
  - Lá se muda **em qual local cada perfil fica**, com o mesmo componente da seção 4.1b.
  - Também se cria pasta (pedido) e se escolhe "Armazenar online".
- **Máquinas:** nome, sistema, versão do app, último sinal.
- **Pânico:** o botão, com confirmação.
- **Limitações da versão online (mostrar claramente, sem textos longos):**
  - não escolhe pasta nova no disco (isso é só no app);
  - não apaga, não move, não renomeia;
  - lista de arquivos e prévias só na fase 2.

## 6. Como o app vai entrar com a conta (para você conferir o servidor)

- **Já está feito no app (versão 0.3.0):** login com a conta do Integris e leitura de `/inicio/api.php?a=tudo` (nome) e `/app_perfis/api.php?a=lista` (perfis, sem os arquivados). Não mude o formato dessas duas rotas sem me avisar.
- O app (Electron) faz login no Supabase Auth do LifeDEV com e-mail e senha. Usa `POST /auth/v1/token?grant_type=password` com a chave publicável, igual ao `/login.html`.
- Ele guarda o refresh token cifrado no computador (Keychain no Mac, DPAPI no Windows).
- O app chama as rotas do `/app_drive/api.php` do processo principal (não do navegador, então não precisa de CORS), com `X-Sessao: <access_token>`, como as páginas do Integris.
- **Confira e me diga:**
  - Como o `_comum.php` valida o token: localmente com o segredo JWT, ou consultando `/auth/v1/user`. E se ele aceita um token de qualquer origem.
  - Se existe limite de chamadas por minuto (`_contador.php`) que atrapalhe o sinal a cada 60 s e a consulta de pedidos a cada 15 s. Se atrapalhar, crie uma exceção para as rotas do Drive.

## 7. Testes que você deve fazer antes de me devolver

1. `a=eu` devolve a conta, as contas administradas e os perfis do app Perfis.
2. `a=locais` com uma subpasta `.segredo` ou `Fotos #Arquivados` é recusado inteiro e nada é gravado.
3. `a=pedido` com caminho `../fora`, `C:\Windows`, `Herdade/.oculta` ou `CON` é recusado.
4. Uma conta não vê nem altera máquina, local, destino ou pedido de outra conta que ela não administra (teste com dois usuários).
5. Pânico: depois de ligado, todas as rotas (menos `eu`, `config` e `religar`) respondem 423. `religar` sem máquina registrada é recusado.
6. A notificação do Perfis (4.1) e o aviso da seção 4.3 aparecem num perfil sem local físico. Escolher um local no Integris Drive cria os pedidos certos (pasta da conta, pasta do perfil e as que devem existir), e o aviso some quando o destino é definido.
7. `subpastas` com uma pasta que não é de perfil ("Coisas soltas") é ignorada: não é gravada nem mostrada.
8. Gravação atômica: duas gravações ao mesmo tempo não corrompem o JSON (use `flock`).

## 8. O que me devolver (para eu ligar o app)

1. A URL base final da API (ex.: `https://life-dev.online/app_drive/api.php`) e as rotas exatamente como ficaram, com um exemplo real de resposta de cada uma, sem dados pessoais.
2. O formato exato do perfil (campos) e de "contas que administro".
3. A convenção de pastas do perfil (`a=convencao`) como ficou.
4. Como o token é validado e se houve alguma exceção no contador.
5. Qualquer regra do Memor.ia que mude algo deste plano (ex.: nomes das pastas padrão, onde guardar o "Armazenar online").
