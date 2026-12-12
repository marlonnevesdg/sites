/* Gera app/js/dados-canais.js (o DB do app da TV) a partir do que foi salvo no Admin.
   Um código só para os dois caminhos: o botão Publicar (navegador) e admin/aplicar.js (Node).
   Sai o que foi arquivado e os pedidos para a IA (eles ficam só no Admin). */
'use strict';

(function (raiz){
  const LISTAS = ['agenda', 'tarefas', 'produtos', 'conteudos', 'lembrancas', 'recados', 'receitas', 'habitos', 'noticias', 'armazem', 'tempo', 'louvores'];

  /* ---------- o que depende da IA ----------
     Conteúdo, notícia ou receita com link que a IA ainda não completou (sem "pronto") não vai para a TV:
     ao publicar vira pedido na fila. A IA completa o item no painel.json, marca pronto: true e publica. */
  const TAREFAS_IA = {
    conteudos: 'Baixar e deixar pronto para a TV (arquivo, capa, título, tipo, duração e os comentários que vão passar, sem foto nem nome de quem comentou) e escrever um resumo breve',
    receitas: 'Puxar a receita do link (título, tempo, porções, ingredientes, modo de preparo e imagem)',
    louvores: 'Baixar o áudio do louvor (arquivo, duração) e a capa do álbum; preencher título, artista e álbum',
  };
  const pendente = x => !x.arquivado && !!x.link && !x.pronto;
  const pendentes = dados => Object.keys(TAREFAS_IA).flatMap(k => (dados[k] || []).filter(pendente).map(x => ({ lista: k, item: x, texto: `${TAREFAS_IA[k]}: ${x.link}` })));

  function db(dados){
    // Painéis (12/12/2026): item com foraDoPrincipal não vai para o painel principal (só para os painéis novos onde estiver)
    if (LISTAS.some(k => Array.isArray(dados[k]) && dados[k].some(x => x.foraDoPrincipal))){
      dados = { ...dados };
      for (const k of LISTAS) if (Array.isArray(dados[k])) dados[k] = dados[k].filter(x => !x.foraDoPrincipal);
    }
    const r = { salvoEm: dados.salvoEm, canais: (dados.canais || []).filter(c => !c.arquivado) };
    // telas de cada canal, montadas no Admin (seção Telas): { canal: [página, ...] }, página = [{ id, tipo, c, r, w, h }]
    if (dados.paineis) r.paineis = dados.paineis;
    for (const k of LISTAS) r[k] = (dados[k] || []).filter(x => !x.arquivado && !((TAREFAS_IA[k] || k === 'noticias') && pendente(x))).map(x => ({ ...x, canais: x.canais || [] }));
    r.historico = historico(dados);
    // wallpapers (seção Wallpapers): só os ativos, com o arquivo e os canais (sem canal = todos). Sem a lista, a TV usa os de partida.
    if (Array.isArray(dados.fundos)) r.fundos = dados.fundos.filter(x => x.arquivo && !x.desativado && !x.arquivado).map(x => ({ id: x.id, arquivo: x.arquivo, ...(x.tom === 'escuro' ? { tom: 'escuro' } : x.escuro ? { escuro: x.escuro } : {}), ...(x.brilho != null ? { brilho: x.brilho, brilhoEscuro: x.brilhoEscuro } : {}), canais: x.canais || [] }));   // escuro: versão da noite
    return r;
  }

  /* ---------- registro do calendário: tudo o que já foi feito ou aconteceu fica lá (pedido do Marlon em 19/11/2026) ----------
     Tarefas feitas (também as arquivadas), no dia em que foram feitas (feitaEm) ou no dia delas; eventos arquivados;
     compras e contas pagas ou compradas (as arquivadas, no dia em que foram marcadas) e o registro das que repetem
     (dados.registro, gravado ao publicar, antes de a conta ir para a próxima vez). O resto que já passou o app calcula. */
  function historico(dados){
    const dia = s => (s || '').slice(0, 10);
    const c = x => x.canais || [];
    return [
      ...(dados.tarefas || []).filter(x => x.feita && (x.titulo || '').trim() && (x.feitaEm || x.dia)).map(x => ({ id: x.id, titulo: x.titulo, dia: dia(x.feitaEm) || x.dia, hora: x.feitaEm ? '' : x.hora || '', quem: x.quem, fonte: 'tarefa', feita: true, canais: c(x) })),
      ...(dados.agenda || []).filter(x => x.arquivado && x.dia && (x.titulo || '').trim()).map(x => ({ id: x.id, titulo: x.titulo, dia: x.dia, hora: x.hora || '', quem: x.quem, icone: x.icone, fonte: 'evento', canais: c(x) })),
      ...(dados.produtos || []).filter(x => x.arquivado && x.feito && (x.nome || '').trim() && (x.feitoEm || x.vence)).map(x => ({ id: x.id, titulo: `${x.tipo === 'conta' ? 'Pagou' : 'Comprou'} ${x.nome}`, valor: x.valor || '', dia: dia(x.feitoEm) || x.vence, hora: '', quem: x.quem || 'todos', fonte: 'conta', pago: true, canais: c(x) })),
      ...(dados.registro || []).map(x => ({ ...x, canais: x.canais || [] })),
    ];
  }

  /* ---------- compras e contas: recorrência ---------- */
  const z = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const deIso = s => new Date(s + 'T00:00');
  const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  // dia x do mês (se o mês for curto, o último dia)
  const noDia = (ano, mes, dia) => new Date(ano, mes, Math.min(dia, new Date(ano, mes + 1, 0).getDate()));
  // próxima vez de "todo dia x": este mês se ainda não passou, senão o mês que vem
  function proximoMes(dia, aPartirDe = hoje()){
    const d = noDia(aPartirDe.getFullYear(), aPartirDe.getMonth(), dia);
    return iso(d >= aPartirDe ? d : noDia(aPartirDe.getFullYear(), aPartirDe.getMonth() + 1, dia));
  }
  const maisDias = (base, n) => { const d = new Date(base); d.setDate(d.getDate() + n); return iso(d); };

  // ao publicar: o que foi marcado como comprado ou pago sai da lista.
  // Sem repetição: é arquivado. Todo mês: vai para o mesmo dia do mês seguinte. A cada x dias: x dias depois de marcado.
  function preparar(dados){
    for (const x of dados.produtos || []){
      if (x.arquivado) continue;
      // Mensal: o dia do mês é o da data da próxima vez (diaMes é do formato antigo)
      if (x.repete === 'mes' && !x.vence) x.vence = x.diaMes ? proximoMes(+x.diaMes) : iso(hoje());
      if (!x.feito) continue;
      // a que repete volta para a próxima vez: antes, fica no registro do calendário que foi paga ou comprada
      if (x.repete === 'mes' || x.repete === 'ano' || (x.repete === 'dias' && +x.cada > 0)){
        (dados.registro = dados.registro || []).push({ id: `rg-${x.id}-${(x.feitoEm || iso(hoje())).slice(0, 10)}`, titulo: `${x.tipo === 'conta' ? 'Pagou' : 'Comprou'} ${x.nome}`, valor: x.valor || '', dia: (x.feitoEm || iso(hoje())).slice(0, 10), hora: '', quem: x.quem || 'todos', fonte: 'conta', pago: true, canais: x.canais || [] });
      }
      if (x.repete === 'mes'){
        const base = deIso(x.vence);
        x.vence = iso(noDia(base.getFullYear(), base.getMonth() + 1, +x.diaMes || base.getDate()));
      } else if (x.repete === 'ano'){
        const base = deIso(x.vence);
        x.vence = iso(noDia(base.getFullYear() + 1, base.getMonth(), base.getDate()));
      } else if (x.repete === 'dias' && +x.cada > 0){
        x.vence = maisDias(x.feitoEm ? deIso(x.feitoEm.slice(0, 10)) : hoje(), +x.cada);
      } else { x.arquivado = true; continue; }
      x.feito = false; delete x.feitoEm;
    }
    return dados;
  }

  const js = dados => (preparar(dados), `/* Gerado pelo Admin (Publicar ou admin/aplicar.js) a partir do que foi salvo em ${dados.salvoEm}. Não editar à mão: mudar no Admin e publicar.
   canais = onde o item aparece; o Início mostra tudo. */
'use strict';

const DB = ${JSON.stringify(db(dados), null, 2)};
`);

  const conteudoPendente = pendente;   // nome antigo

  const GERAR = { LISTAS, db, js, pendente, pendentes, conteudoPendente, TAREFAS_IA, preparar, proximoMes, maisDias };
  if (typeof module !== 'undefined' && module.exports) module.exports = GERAR; else raiz.GERAR = GERAR;
})(this);
