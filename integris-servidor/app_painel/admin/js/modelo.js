/* Modelo do Admin: as seções (canais, cada programa e os pedidos para a IA) e os campos de cada uma.
   Em todo item, "Onde aparece" escolhe os canais; o Início sempre mostra tudo.
   O Admin não diagrama as telas: o desenho das páginas de cada canal é feito pela IA no app. */
'use strict';

const PESSOAS = { marlon: ['Marlon', '#1f4bc0'], debora: ['Débora', '#f472b6'], matteo: ['Matteo', '#34d399'], todos: ['Família', '#86cfc0'] };
const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// programas que um canal pode ter no trilho (mesmos nomes do app da TV)
const PROGRAMAS = {
  agenda: ['Calendário', 'calendario'],
  fotos: ['Lembranças', 'foto'],
  lista: ['Compras e contas', 'carrinho'],
  conteudos: ['Conteúdos', 'video'],
  tarefas: ['Tarefas', 'tarefa'],
  receitas: ['Receitas', 'prato'],
  habitos: ['Hábitos', 'habito'],
  armazem: ['Armazém', 'caixa'],
  tempo: ['Tempo', 'nuvem'],
  louvores: ['Louvores', 'musica'],
};
const ICONES_CANAL = ['casa', 'sofa', 'cozinha', 'familia', 'crianca', 'tv', 'presente', 'foto', 'calendario', 'habito', 'video'];   // sem o jornal: notícias estão escondidas

/* campo: [chave, tipo, rótulo, extra]
   tipos: texto, area, data, hora, numero, pessoa, opcoes (extra = [[valor, nome]]), simnao, canais, icone, programas, link,
   situacao e leitura (só leitura: quem escreve é a IA), dataopc e horaopc (podem ficar vazias), midia (foto ou vídeo)
   extra: lista de opções (opcoes), valor de x.tipo para o campo valer, ou função (x) => o campo vale */
/* recorrência: o mesmo jeito em compras e contas, hábitos e calendário.
   Sem recorrência / Diário (a cada x dias; todo dia = 1) / Mensal (todo mês no mesmo dia da data da próxima vez) */
const RECORRENCIA = [['nao', 'Sem recorrência'], ['dias', 'Diário'], ['mes', 'Mensal'], ['ano', 'Anual']];
// hábitos e calendário também têm Semanal: toda semana no mesmo dia da semana da data
const RECORRENCIA_SEMANAL = [['nao', 'Sem recorrência'], ['dias', 'Diário'], ['semana', 'Semanal'], ['mes', 'Mensal'], ['ano', 'Anual']];
const camposRecorrencia = (dataK, rotulo, opcional = true, opcoes = RECORRENCIA) => [
  ['repete', 'recorrencia', 'Recorrência', opcoes],
  ['cada', 'numero', 'A cada quantos dias', x => x.repete === 'dias'],
  [dataK, opcional ? 'dataopc' : 'data', rotulo],
];
const diasDe = iso => iso ? Math.round((new Date(iso + 'T00:00') - new Date(hojeISO() + 'T00:00')) / 864e5) : null;

// popup do ícone do hábito (botão antes do nome): ícones do Streamline Flex Solid (ICONES_HAB em app/js/icones-habito.js), em grupos.
// Nada de emoji: hábito antigo com emoji aparece com o ícone equivalente (EMOJI_HAB) até o Marlon escolher outro.
// popup do ícone do evento do calendário (botão antes do título): ICONES_CAL em app/js/icones-png.js
const GRUPOS_ICONES_CAL = [
  ['Datas especiais', ['bolo', 'calendario-coracao', 'gift-2', 'party-popper', 'balloon', 'heart', 'star-badge', 'trophy']],
  ['Compromissos', ['calendar-mark', 'checkup-medical-report-clipboard', 'tooth', 'graduation-cap', 'user-collaborate-group', 'phone-ringing-1', 'bell', 'music-note-circle']],
  ['Casa e contas', ['home-2', 'pet-paw', 'shopping-basket-2', 'credit-card-4', 'piggy-bank', 'camera-1', 'rocket']],
];
// aba Emojis do popup do hábito
const GRUPOS_EMOJIS = [
  ['Saúde', ['💧', '💊', '🩸', '🌸', '🩺', '🦷', '🪥', '🧴', '🧼', '😴', '🛌', '🧘', '🙏', '❤️', '🫁', '🧠', '👁️', '🌡️']],
  ['Atividade', ['🏃', '🚶', '💪', '🚴', '🏊', '⚽', '🏀', '🎾', '🧗', '🤸', '🏋️', '🥾', '🛹', '🧎', '🕺', '💃']],
  ['Comida', ['🥗', '🍎', '🍌', '🥦', '🥕', '🥛', '🍳', '☕', '🍵', '🚰', '🥤', '🍽️', '🥣', '🍞', '🥚', '🍓']],
  ['Casa', ['🧹', '🧺', '🧽', '🪣', '🛏️', '🪴', '🌱', '🗑️', '🛒', '🐶', '🐱', '🐟', '🔧', '💡', '🚿', '🧦']],
  ['Mente e estudo', ['📖', '📚', '✏️', '📝', '💻', '🎹', '🎸', '🎨', '🧩', '🗣️', '🎧', '🌎', '🔤', '🔢', '♟️', '🎬']],
  ['Família e fé', ['👶', '🧒', '🍼', '🧸', '🎈', '🤱', '👨‍👩‍👦', '💑', '🎂', '🎁', '📞', '💌', '🏡', '🚗', '✈️', '🐾', '✝️', '📿']],
  ['Tempo e metas', ['☀️', '🌙', '⏰', '📅', '⭐', '✨', '🎯', '✅', '🔥', '🏆', '💰', '💳', '📈', '🧾', '⏳', '🌈']],
];
const GRUPOS_ICONES = [
  ['Saúde', ['gota', 'tablet-capsule', 'prescription-pills-drugs-healthcare', 'blood-donate-drop', 'flower', 'heart-rate', 'heart', 'health-care-2', 'heart-cross', 'tooth', 'thermometer', 'checkup-medical-report-clipboard', 'snooze', 'ear-speciality']],
  ['Atividade', ['user-full-body', 'bicycle-bike', 'ball', 'stairs-1', 'stopwatch', 'watch-circle-heartbeat-monitor-1', 'trophy', 'target', 'flash-3', 'tidal-wave', 'pine-tree', 'campfire']],
  ['Comida', ['salad-vegetable-diet', 'carrot', 'fried-egg-breakfast', 'tea-cup', 'soft-drink-can', 'ice-cream-2', 'cake-slice', 'fork-knife', 'chef-toque-hat', 'serving-dome-hand', 'allergens-fish', 'cocktail']],
  ['Casa', ['clean-broom-wipe', 'iron', 'shirt', 'recycle-bin', 'recycle-1', 'sofa', 'home-2', 'table-lamp-2', 'wrench-hand', 'cat-2', 'dog-1', 'pet-paw', 'shopping-basket-2', 'toilet-man-woman-1']],
  ['Mente e estudo', ['book-reading', 'dictionary-language-book', 'graduation-cap', 'feather-pen', 'notepad-text', 'laptop', 'lightbulb', 'critical-thinking-2', 'module-puzzle-2', 'chess-king', 'music-note-circle', 'paintbrush-2', 'earpods', 'typewriter']],
  ['Família e fé', ['user-collaborate-group', 'user-feedback-heart', 'smiley-blessed', 'happy-face', 'location-heart-pin', 'gift-2', 'balloon', 'party-popper', 'phone-ringing-1', 'mail-send-envelope', 'camera-1']],
  ['Tempo e metas', ['sun', 'dark-dislay-mode', 'hourglass', 'countdown-timer', 'calendar-mark', 'notification-alarm-snooze', 'bell', 'time-lapse', 'multiple-stars', 'star-badge', 'piggy-bank', 'wallet', 'credit-card-4', 'rocket']],
];

// partes do dia dos hábitos: na TV aparece primeiro o hábito da parte do dia de agora
const PERIODOS = [['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite']];

const SECOES = {
  canais: {
    n: 'Canais', icone: 'tv', lista: 'canais', sub: 'Abas da TV e os programas de cada uma',
    titulo: x => x.n, meta: x => `${(x.programas || []).length} programas`,
    campos: [['n', 'texto', 'Nome'], ['icone', 'icone', 'Ícone'], ['programas', 'programas', 'Programas no trilho']],
    novo: () => ({ n: 'Novo canal', icone: 'tv', programas: ['agenda', 'tarefas'] }),
    fixo: x => x.id === 'inicio',
  },
  // editor das telas: as páginas de cada canal, numa grade de 6 × 3, como widgets do Android (admin/js/telas.js)
  telas: { n: 'Telas', icone: 'telas', sub: 'Páginas de cada canal' },
  agenda: {
    n: 'Calendário', icone: 'calendario', lista: 'agenda', sub: 'Compromissos e eventos',
    titulo: x => x.titulo, meta: x => x.repete === 'ano' ? rotuloRecorrencia(x) : [dataBR(x.dia), x.hora, rotuloRecorrencia(x)].filter(Boolean).join(' · '), ordem: (a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora),
    campos: [['titulo', 'nomeicone', 'Título', 'icone'], ...camposRecorrencia('dia', 'Dia (a primeira ou a próxima vez)', false, RECORRENCIA_SEMANAL), ['hora', 'horaopc', 'Hora'], ['quem', 'pessoa', 'De quem'], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ titulo: '', repete: 'nao', dia: hojeISO(), hora: '09:00', quem: 'todos', canais: [] }),
  },
  // tarefa com ou sem dia (e hora). Na lista: caixinha de feita antes do nome e estrela de destaque (carrossel), clicáveis.
  tarefas: {
    n: 'Tarefas', icone: 'tarefa', lista: 'tarefas', sub: 'Com dia entram em Em breve e no calendário; a estrela vai para o carrossel',
    titulo: x => x.titulo, meta: x => [quandoTarefa(x), PESSOAS[x.quem]?.[0]].filter(Boolean).join(' · '),
    check: 'feita', estrela: 'destaque',
    // feita guarda quando (feitaEm): no registro do calendário a tarefa fica no dia em que foi feita
    aoMudar(x, campo){ if (campo === 'feita') x.feita ? x.feitaEm = agoraISO() : delete x.feitaEm; },
    bandeira: x => +x.prioridade >= 1 && +x.prioridade <= 3 ? +x.prioridade : 0,   // colada no fim do nome, na lista
    atrasada: x => !x.feita && x.dia && x.dia < hojeISO(),
    // ordens com sentido (Marlon, 21/11/2026): a seta ao lado troca; clicar na ordem escolhida inverte. Feitas sempre no fim.
    // data: mais perto primeiro (↓) ou mais longe primeiro (↑), sem data sempre embaixo; nome: A-Z ou Z-A; criação: recém-criadas ou mais antigas
    ordens: {
      data: ['Por data', (a, b, s) => (!!a.feita - !!b.feita) || (!a.dia - !b.dia) || s * ((a.dia || '') + (a.hora || '99')).localeCompare((b.dia || '') + (b.hora || '99')) || nomeAZ(a, b), 1],
      nome: ['Por nome', (a, b, s) => (!!a.feita - !!b.feita) || s * nomeAZ(a, b), 1],
      criacao: ['Por criação', (a, b, s) => (!!a.feita - !!b.feita) || s * (criadaEm(a) - criadaEm(b)) || nomeAZ(a, b), -1],
    },
    // no editor, feita e destaque ficam como na lista: caixinha antes do nome e estrela depois
    // cor e imagem (21/11/2026): só aparecem no cartão das tarefas em destaque; com imagem, ela ocupa o cartão
    campos: [['titulo', 'nomecheck', 'Tarefa', { check: 'feita', estrela: 'destaque' }], ['prioridade', 'prioridade', 'Prioridade'], ['dia', 'dataopc', 'Dia'], ['hora', 'horaopc', 'Hora', x => !!x.dia], ['quem', 'pessoa', 'Quem faz'],
      ['cor', 'corestarefa', 'Cor no destaque'], ['imagem', 'arquivo', 'Imagem (no destaque)', { pasta: 'tarefas', aceita: 'image/*', icone: 'foto', previa: true, tirar: true }], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ titulo: '', prioridade: 4, dia: '', hora: '', quem: 'todos', destaque: false, feita: false, canais: [], criadaEm: agoraISO() }),
  },
  // compras e contas: linha curta (ícone do tipo antes do nome, valor ao lado, quando à direita).
  // Na TV, o que tem data só aparece a partir de 5 dias antes. Marcado como comprado ou pago: ao publicar, sem repetição
  // é arquivado; com repetição vai para a próxima vez (todo mês no dia x, ou a cada x dias) — ver GERAR.preparar.
  produtos: {
    n: 'Compras e contas', icone: 'carrinho', lista: 'produtos', sub: 'Na TV a partir de 5 dias antes; pago ou comprado sai ao publicar',
    titulo: x => x.nome, compacta: true,
    iconeLinha: x => x.tipo === 'conta' ? 'conta' : 'carrinho',
    valor: x => x.valor || '',
    meta: x => repeticao(x),
    check: 'feito',
    ordem: (a, b) => (!!a.feito - !!b.feito) || (a.vence || '0').localeCompare(b.vence || '0') || (a.nome || '').localeCompare(b.nome || ''),
    // comprado ou pago = caixinha antes do nome; Mensal = todo mês no dia da próxima vez
    campos: [['nome', 'nomecheck', 'Nome', { check: 'feito' }], ['tipo', 'opcoes', 'Tipo', [['produto', 'Compra'], ['conta', 'Conta']]], ['valor', 'texto', 'Valor'],
      ...camposRecorrencia('vence', 'Próxima vez (vence)'), ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ nome: '', tipo: 'produto', valor: '', repete: 'nao', vence: '', feito: false, canais: ['cozinha'] }),
    // ao mudar: recorrência sem data começa hoje (Mensal) ou hoje + x (Diário); marcar guarda quando
    aoMudar(x, campo){
      delete x.diaMes;
      if ((campo === 'repete' || campo === 'cada') && !x.vence && x.repete !== 'nao') x.vence = x.repete === 'mes' ? hojeISO() : GERAR.maisDias(new Date(), +x.cada || 1);
      if (campo === 'feito') x.feito ? x.feitoEm = agoraISO() : delete x.feitoEm;
    },
  },
  conteudos: {
    n: 'Conteúdos', icone: 'video', lista: 'conteudos', sub: 'Cole o link; a IA baixa, transcreve e completa',
    // com link e sem "pronto": não vai para a TV; ao publicar vira pedido (a IA baixa, configura, põe os comentários e o resumo)
    // capa à esquerda (deitada, com o play no vídeo) e, embaixo do título, o tempo do vídeo e o dia em que entrou
    // marcador de favorito no fim da linha: os favoritos passam no descanso de tela
    titulo: x => x.titulo || x.link || 'Sem título', miniLargo: true, estrela: 'favorito', favMarcador: true,
    mini: x => `${x.capa ? `<img src="../app/${esc(x.capa)}" alt="">` : ICONES[x.tipo === 'artigo' ? 'noticia' : 'video']}${x.tipo !== 'artigo' && x.capa ? `<i class="mini-play">${ICONES.play}</i>` : ''}`,
    meta: x => [GERAR.pendente(x) && 'Aguardando a IA', x.tipo === 'artigo' ? 'Artigo' : x.dur ? duracaoCurta(+x.dur) : x.min ? `${x.min} min` : '', x.enviado && dataBR(x.enviado)].filter(Boolean).join(' · '),
    marcas: x => [GERAR.pendente(x) && 'link'],
    ordem: (a, b) => (b.enviado || '').localeCompare(a.enviado || ''),
    campos: [['link', 'link', 'Link (TikTok, Instagram, YouTube ou site)'], ['titulo', 'texto', 'Título'], ['tipo', 'opcoes', 'Tipo', [['video', 'Vídeo'], ['artigo', 'Artigo']]], ['resumo', 'area', 'Resumo (breve descrição)'], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ link: '', titulo: '', tipo: 'video', enviado: hojeISO(), canais: [] }),
  },
  // lembranças: fotos e vídeos nossos. "Novo" escolhe os arquivos (vários de uma vez); o Admin copia para app/lembrancas/.
  // Na TV também tapam os buracos da grade.
  lembrancas: {
    n: 'Lembranças', icone: 'foto', lista: 'lembrancas', sub: 'Fotos e vídeos nossos; também tapam os buracos da TV',
    // sem "Sem legenda" e sem "Foto"/"Vídeo" (o play na miniatura já diz que é vídeo); embaixo, só o dia, se tiver
    titulo: x => x.legenda || '', semTitulo: true, galeria: true, meta: x => x.dia ? dataBR(x.dia) : '',
    mini: x => MIDIA.mini(x),
    campos: [['arquivo', 'midia', ''], ['legenda', 'texto', 'Legenda (opcional)'], ['dia', 'dataopc', 'Dia (com dia, entra no calendário)'], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ arquivo: '', tipo: 'foto', legenda: '', canais: ['familia'] }),
  },
  // lembretes (lista "recados"): sem data, aparecem sempre na TV; os com estrela aparecem mais vezes no rodízio
  recados: {
    n: 'Lembretes', icone: 'recado', lista: 'recados', sub: 'Aparecem sempre; com estrela, aparecem mais',
    titulo: x => x.texto, meta: x => PESSOAS[x.quem]?.[0] || '', estrela: 'destaque',
    ordem: (a, b) => (!!b.destaque - !!a.destaque) || (a.texto || '').localeCompare(b.texto || ''),
    campos: [['texto', 'area', 'Lembrete'], ['destaque', 'simnao', 'Em destaque (aparece mais)'], ['quem', 'pessoa', 'De quem'], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ texto: '', destaque: false, quem: 'marlon', canais: [] }),
  },
  // receitas (no lugar do cardápio): passam num carrossel na TV; em tela cheia, ingredientes e modo de preparo
  receitas: {
    n: 'Receitas', icone: 'prato', lista: 'receitas', sub: 'Passam num carrossel na TV',
    titulo: x => x.titulo || x.link || 'Nova receita', mini: x => x.imagem ? `<img src="../app/${esc(x.imagem)}" alt="">` : ICONES.prato, marcas: x => [GERAR.pendente(x) && 'link'], meta: x => [GERAR.pendente(x) && 'Aguardando a IA', x.tempo && `${x.tempo} min`, x.porcoes && `${x.porcoes} porções`, !x.ingredientes && !GERAR.pendente(x) && 'sem ingredientes'].filter(Boolean).join(' · '),
    ordem: (a, b) => (a.titulo || '').localeCompare(b.titulo || ''),
    // foto da receita (app/receitas/): ver, trocar ou escolher no PC; trocar tira o crédito da foto antiga
    campos: [['imagem', 'arquivo', 'Foto', { pasta: 'receitas', aceita: 'image/*', icone: 'foto', previa: true }], ['titulo', 'texto', 'Receita'], ['tempo', 'numero', 'Tempo de preparo (min)'], ['porcoes', 'numero', 'Porções'],
      ['ingredientes', 'area', 'Ingredientes (um por linha)'], ['preparo', 'area', 'Modo de preparo (um passo por linha)'], ['link', 'link', 'Link da receita (opcional)'], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ titulo: '', tempo: 30, porcoes: 4, ingredientes: '', preparo: '', link: '', canais: ['cozinha'] }),
  },
  habitos: {
    // hábito de todo dia (feito ou não hoje) ou com recorrência (Diário a cada x dias, Mensal): na TV, os que não são
    // de todo dia mostram quanto falta para a próxima vez. O ícone (Streamline Flex) fica em `icone`; `emoji` é do formato antigo.
    n: 'Hábitos', icone: 'habito', lista: 'habitos', sub: 'De todo dia ou com recorrência',
    titulo: x => x.nome || 'Novo', mini: x => circuloHabito(x),
    meta: x => [rotuloRecorrencia(x, 'proxima') ? repeticao(x, 'proxima') : 'Diariamente', (x.periodos || []).map(p => PERIODOS.find(q => q[0] === p)?.[1]).filter(Boolean).join(', '), PESSOAS[x.quem]?.[0]].filter(Boolean).join(' · '),
    campos: [['nome', 'nomeicone', 'Hábito', 'icone'], ['periodos', 'multiopcoes', 'Parte do dia (pode marcar mais de uma)', PERIODOS],
      ...camposRecorrencia('proxima', 'Próxima vez', true, RECORRENCIA_SEMANAL), ['quem', 'pessoa', 'De quem'], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ nome: '', icone: 'gota', periodos: [], feito: 0, repete: 'nao', proxima: '', quem: 'todos', canais: [] }),
    aoMudar(x, campo){ if ((campo === 'repete' || campo === 'cada') && !x.proxima && x.repete !== 'nao') x.proxima = hojeISO(); },
  },
  noticias: {
    n: 'Notícias', icone: 'noticia', lista: 'noticias', sub: 'Manchetes que giram na TV',
    // com link e sem "pronto": a IA pega título, mini resumo e imagem (vira pedido ao publicar)
    titulo: x => x.titulo || x.link || 'Sem título', meta: x => [GERAR.pendente(x) && 'Aguardando a IA', x.categoria].filter(Boolean).join(' · '),
    marcas: x => [GERAR.pendente(x) && 'link'],
    campos: [['link', 'link', 'Link da notícia'], ['titulo', 'texto', 'Manchete'], ['categoria', 'texto', 'Categoria'], ['resumo', 'area', 'Mini resumo'], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ link: '', titulo: '', categoria: '', resumo: '', canais: ['familia'] }),
  },
  armazem: {
    n: 'Armazém', icone: 'caixa', lista: 'armazem', sub: 'O que tem em casa e quando vence',
    // faltando 2 dias ou menos fica em destaque (vermelho aqui e na TV)
    titulo: x => x.nome, meta: x => `${x.local || ''} · vence ${dataBR(x.validade)}`, ordem: (a, b) => (a.validade || '').localeCompare(b.validade || ''),
    atrasada: x => x.validade && diasDe(x.validade) <= 2,
    // "Em quantos dias vence" (setas) calcula a validade; a data continua para ajustar à mão
    campos: [['nome', 'texto', 'Produto'], ['local', 'opcoes', 'Onde está', [['Geladeira', 'Geladeira'], ['Freezer', 'Freezer'], ['Armário', 'Armário'], ['Despensa', 'Despensa']]], ['validade', 'contadias', 'Em quantos dias vence'], ['validade', 'data', 'Validade'], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ nome: '', local: 'Geladeira', validade: hojeISO(), canais: ['cozinha'] }),
  },
  // louvores: tocam como playlist na TV (capa do álbum, título, artista e a lista do que vem depois).
  // Áudio do PC (copiado para app/louvores/) ou link: com link e sem "pronto", a IA baixa o áudio e a capa (vira pedido ao publicar).
  louvores: {
    n: 'Louvores', icone: 'musica', lista: 'louvores', sub: 'Tocam como playlist na TV, com a capa e o que vem depois',
    titulo: x => x.titulo || x.link || 'Sem título', mini: x => x.capa ? `<img src="../app/${esc(x.capa)}" alt="">` : ICONES.musica,
    meta: x => [GERAR.pendente(x) && 'Aguardando a IA', x.artista, x.dur && duracaoCurta(x.dur), !x.arquivo && !GERAR.pendente(x) && 'sem áudio'].filter(Boolean).join(' · '),
    marcas: x => [GERAR.pendente(x) && 'link'],
    // a TV toca na ordem da lista (o novo entra em cima)
    ordens: {
      fila: ['Na ordem', () => 0],
      nome: ['Por nome', (a, b) => (a.titulo || '').localeCompare(b.titulo || '')],
    },
    campos: [['link', 'link', 'Link (YouTube, Spotify ou site): a IA baixa o áudio e a capa'], ['arquivo', 'arquivo', 'Áudio', { pasta: 'louvores', aceita: 'audio/*', icone: 'musica' }],
      ['titulo', 'texto', 'Título'], ['artista', 'texto', 'Artista ou ministério'], ['album', 'texto', 'Álbum'],
      ['capa', 'arquivo', 'Capa do álbum', { pasta: 'louvores', aceita: 'image/*', icone: 'foto' }], ['canais', 'canais', 'Onde aparece']],
    novo: () => ({ link: '', titulo: '', artista: '', album: '', arquivo: '', capa: '', canais: [] }),
  },
  tempo: {
    n: 'Tempo', icone: 'nuvem', lista: 'tempo', sub: 'Cidade da previsão',
    titulo: x => x.cidade || 'Cidade', meta: () => 'Tempo agora e previsão',
    campos: [['cidade', 'texto', 'Cidade'], ['canais', 'canais', 'Onde aparece']],
    unico: true,
  },
  // wallpapers do fundo da TV (app/fundos/), pedido do Marlon em 21/11/2026. Galeria deitada (16:9); o olho no cartão
  // ativa ou desativa (desativado fica guardado, mas não vai para a TV). Canais: sem nenhum marcado = todos os canais.
  // "Novo" escolhe imagens no PC (várias de uma vez), convertidas para webp e copiadas para app/fundos/. Apagar tira o arquivo.
  fundos: {
    n: 'Wallpapers', icone: 'imagem', lista: 'fundos', sub: 'Fundo da TV: escolha em que canais cada um entra',
    titulo: x => x.nome || '', galeria: 'larga', olho: true,
    meta: x => [x.desativado && 'Desativado', x.tom === 'escuro' && 'Só à noite', x.origem].filter(Boolean).join(' · '),
    // com versão escura: as duas no cartão, cortadas na diagonal (dia à esquerda, noite à direita)
    // a galeria usa as miniaturas (app/fundos-mini/, 520 px): com o wallpaper inteiro, 60 imagens de 2400 px travavam a rolagem
    // escuro (só à noite): a lua no canto de cima à esquerda
    mini: x => x.arquivo ? `${imgMiniFundo(x.arquivo)}${x.tom !== 'escuro' && x.escuro ? imgMiniFundo(x.escuro, 'mini-noite') : ''}${x.tom === 'escuro' ? `<i class="c-tom" title="Escuro: só à noite">${ICONES.lua}</i>` : ''}` : ICONES.imagem,
    // versão clara (de dia) e escura (à noite, do pôr ao nascer do sol): a escura é gerada sozinha (escuroAuto) e pode ser trocada
    // tom: claro (de dia; à noite entra a versão escura) ou escuro (já é escuro: só à noite, sem versão escura). "Novo" escolhe pelo brilho.
    campos: [['arquivo', 'arquivo', 'Wallpaper', { pasta: 'fundos', aceita: 'image/*', icone: 'imagem', previa: true }],
      ['tom', 'opcoes', 'Tom', [['claro', 'Claro: de dia (à noite, a versão escura)'], ['escuro', 'Escuro: só à noite']]],
      ['escuro', 'arquivo', 'À noite (versão escura)', { pasta: 'fundos', aceita: 'image/*', icone: 'lua', previa: true }], ['nome', 'texto', 'Nome'],
      ['desativado', 'ativo', 'Aparece na TV'], ['canais', 'canaisfundo', 'Em que canais entra'], ['credito', 'leitura', 'Crédito', x => !!x.credito]],
    novo: () => ({ arquivo: '', nome: '', tom: 'claro', origem: 'Do PC', canais: [] }),
  },
  // fila da IA: o Marlon escreve; a IA faz quando ele avisa, marca feito (feito, feitoEm) e escreve a resposta (admin/pedidos.js)
  pedidos: {
    n: 'Pedidos para a IA', icone: 'robo', lista: 'pedidos', sub: '',
    titulo: x => x.texto || 'Pedido',
    meta: x => x.feito ? `Feito${x.feitoEm ? ' em ' + dataBR(x.feitoEm.slice(0, 10)) : ''}${x.resposta ? ' · com resposta' : ''}` : `Na fila desde ${dataBR((x.data || '').slice(0, 10))}${x.auto ? ' · do Publicar' : ''}`,
    marcas: x => [x.feito ? 'check' : 'relogio'],
    ordem: (a, b) => (!!a.feito - !!b.feito) || (b.data || '').localeCompare(a.data || ''),
    campos: [['texto', 'area', 'Pedido'], ['feito', 'situacao', 'Situação'], ['resposta', 'leitura', 'Resposta da IA']],
    novo: () => ({ texto: '', data: agoraISO(), feito: false }),
  },
};
// miniatura do wallpaper: fundos/x.webp → fundos-mini/x.webp (feita pelo Admin ao escolher a imagem); sem ela, a imagem inteira
const miniFundo = p => p.replace(/^fundos\//, 'fundos-mini/').replace(/\.[a-z0-9]+$/i, '.webp');
const imgMiniFundo = (p, cls = '') => `<img${cls ? ` class="${cls}"` : ''} src="../app/${esc(miniFundo(p))}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='../app/${esc(p)}'">`;

// compras e contas: o que aparece à direita na linha (repetição e próxima vez)
function repeticao(x, k = 'vence'){
  const v = x[k], quando = v ? dataBR(v).replace(/ \d{4}$/, m => v.slice(0, 4) === hojeISO().slice(0, 4) ? '' : m) : '';
  const r = rotuloRecorrencia(x, k);
  return [r, quando].filter(Boolean).join(' · ');
}
// "Mensal · dia 24", "Diariamente", "A cada 90 dias", "Toda segunda" (sem recorrência: vazio)
function rotuloRecorrencia(x, k = 'dia'){
  if (x.repete === 'mes'){ const v = x[k] || x.vence || x.dia; return v ? `Mensal · dia ${+v.slice(8, 10)}` : 'Mensal'; }
  if (x.repete === 'dias') return +x.cada > 1 ? `A cada ${x.cada} dias` : 'Diariamente';
  if (x.repete === 'semana'){ const v = x[k] || x.dia; if (!v) return 'Semanal'; const d = new Date(v + 'T00:00').getDay(); return `${d === 0 || d === 6 ? 'Todo' : 'Toda'} ${DIAS_SEMANA[d].toLowerCase()}`; }
  if (x.repete === 'ano'){ const v = x[k] || x.dia; return v ? `Todo ano · ${+v.slice(8, 10)}/${v.slice(5, 7)}` : 'Anual'; }
  return '';
}

// como a tarefa aparece na lista do Admin: Hoje (e a hora), Atrasada, Amanhã, o dia ou Sem data
function quandoTarefa(x){
  if (!x.dia) return 'Sem data';
  const h = x.hora ? ` · ${x.hora}` : '', hoje = hojeISO();
  const amanha = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`; })();
  const dia = x.dia.slice(0, 4) === hoje.slice(0, 4) ? dataBR(x.dia).replace(/ \d{4}$/, '') : dataBR(x.dia);
  if (x.dia === hoje) return 'Hoje' + h;
  if (x.dia < hoje) return `Atrasada · ${dia}`;
  if (x.dia === amanha) return 'Amanhã' + h;
  return dia + h;
}

// ordem por nome (A-Z, sem diferenciar acento e maiúscula)
const nomeAZ = (a, b) => (a.titulo || '').localeCompare(b.titulo || '', 'pt-BR', { sensitivity: 'base' });
// quando a tarefa foi criada (ms): criadaEm (gravado desde 21/11/2026) ou o carimbo do próprio id (novoId: 2 letras + Date.now() em
// base 36 + 3 letras); id antigo sem carimbo (t5, t8…) conta como o mais antigo
function criadaEm(x){
  if (x.criadaEm) return Date.parse(x.criadaEm) || 0;
  const m = /^[a-z]{2}([0-9a-z]{8})[0-9a-z]{3}$/.exec(x.id || ''), t = m ? parseInt(m[1], 36) : 0;
  return t > 1.6e12 && t < 2.2e12 ? t : 0;
}

// prioridade da tarefa (bandeira): 1 vermelha, 2 amarela, 3 azul, 4 transparente; sem valor conta como 4
const prio = x => +x.prioridade >= 1 && +x.prioridade <= 4 ? +x.prioridade : 4;

/* limites de caracteres: medidos pelo lugar onde o texto aparece na TV (célula de 230 px, letra e linhas de cada módulo).
   Nome de uma linha tem um pouco de folga porque o letreiro cobre; texto de várias linhas, o que cabe sem cortar.
   O Admin mostra o contador e não deixa passar; o que já estava maior não é cortado (fica vermelho para ajustar). */
const LIMITES = {
  canais: { n: 14 },                                   // aba do topo
  agenda: { titulo: 40 },                              // folhinha 1 × 1 (2 linhas de ~17) e lista com letreiro
  tarefas: { titulo: 57 },                             // carrossel (4 linhas de ~18) e linha da lista com letreiro; 57 a pedido do Marlon (21/11/2026)
  produtos: { nome: 35, valor: 12 },                   // linha do módulo (~30 por linha) com letreiro
  conteudos: { titulo: 55, resumo: 300 },              // 2 linhas no módulo 4 × 3; resumo: 8 linhas ao lado do vídeo em pé
  lembrancas: { legenda: 40 },                         // uma linha sobre a foto
  recados: { texto: 65 },                              // lembrete no módulo 1 × 1: 4 linhas de ~16
  receitas: { titulo: 40, ingredientes: 1200, preparo: 2000 },
  habitos: { nome: 25 },                               // módulo 1 × 1: 2 linhas de ~14
  noticias: { titulo: 90, categoria: 20, resumo: 200 },
  armazem: { nome: 30 },                               // linha com letreiro
  tempo: { cidade: 30 },
  fundos: { nome: 40 },                                // só no Admin
  louvores: { titulo: 45, artista: 35, album: 40 },    // player em tela cheia (2 linhas) e linha da lista "A seguir" com letreiro
  pedidos: { texto: 1000 },
};
const duracaoCurta = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// seções escondidas por enquanto (dados e código ficam; tirar daqui para voltar): Lembretes
const OCULTAS = new Set(['recados', 'noticias']);
// "Telas" não é lista: é o editor das páginas de cada canal (admin/js/telas.js), logo abaixo de Canais
const ORDEM_SECOES = ['canais', 'agenda', 'tarefas', 'produtos', 'conteudos', 'lembrancas', 'recados', 'receitas', 'habitos', 'louvores', 'noticias', 'armazem', 'tempo', 'fundos', 'pedidos', 'telas'].filter(s => !OCULTAS.has(s));
// seções que são listas de itens (todas menos Telas)
const SECOES_LISTA = ORDEM_SECOES.filter(s => SECOES[s].lista);
