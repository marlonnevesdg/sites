/* Módulo "Mês" (programa Calendário): o mês em quadradinhos, como uma folhinha de parede.
   Ao aparecer, os dias que já passaram vão sendo riscados um a um (rabisco animado). Dia com acontecimento (tudo que entra no
   calendário: eventos, tarefas, contas, lembranças) mostra o ícone dele: no passado fica riscado junto, no futuro ganha o
   contorno na cor da pessoa. Hoje fica aceso. Abre o Calendário em tela cheia. Carrega depois de modulos.js e cheio.js. */
'use strict';

// acontecimentos de cada dia do mês (também os que já passaram), pelo dia do mês
function eventosDoMes(m, ano, mes){
  const ini = new Date(ano, mes, 1), fim = new Date(ano, mes + 1, 0), por = {};
  entradasCalendario(m).forEach(e => {
    const vezes = e.repete && e.repete !== 'nao' ? proximasVezes(e.dia, e, 40, fim.getDate(), ini) : [e.dia];
    vezes.forEach(d => { const x = deISO(d); if (x >= ini && x <= fim) (por[x.getDate()] = por[x.getDate()] || []).push(e); });
  });
  return por;
}

// ícone do acontecimento no quadradinho (o mesmo marcador do calendário, só que maior)
const iconeDoDia = e =>
  e.fonte === 'tarefa' ? ICONES.tarefa
  : e.fonte === 'conta' ? ICONES.carrinho
  : e.fonte === 'lembranca' ? ICONES.foto
  : iconeEvento(e) || ICONES.calendario;
const corDoDia = e => corEv(e);

// rabisco que risca o dia que passou (desenhado com o traço indo e voltando)
const RABISCO = `<svg class="ms-risco" viewBox="0 0 40 40" aria-hidden="true"><path pathLength="1" d="M8 11 L31 8 L9 20 L33 17 L10 30 L32 28"/></svg>`;

function mesHtml(m){
  const hoje = hojeZero(), ano = hoje.getFullYear(), mes = hoje.getMonth(), d0 = hoje.getDate();
  const comeca = new Date(ano, mes, 1).getDay(), dias = new Date(ano, mes + 1, 0).getDate();
  const semanas = Math.ceil((comeca + dias) / 7), ev = eventosDoMes(m, ano, mes);
  const cel = [];
  for (let i = 0; i < comeca; i++) cel.push('<i class="ms-d fora"></i>');
  let k = 0;
  for (let d = 1; d <= dias; d++){
    // o feriado vai por último: o ícone do dia é o de um acontecimento de verdade, se tiver; o feriado sozinho fica sem contorno
    // (só o tom e a bandeirinha, bem sutis); fim de semana um pouco mais apagado (pedido do Marlon em 21/11/2026)
    const l = (ev[d] || []).slice().sort((a, b) => (a.fonte === 'feriado') - (b.fonte === 'feriado')), passou = d < d0, e = l[0];
    const iso = `${ano}-${doisDig(mes + 1)}-${doisDig(d)}`;
    const cls = ['ms-d', passou && 'passou', d === d0 && 'hoje', e && 'tem', e && !passou && e.fonte !== 'feriado' && 'vem'].filter(Boolean).join(' ') + classesDia(iso);
    const dentro = e ? `<span class="ms-ic">${iconeDoDia(e)}</span><small class="ms-num">${d}</small>${l.length > 1 ? `<em class="ms-mais">+${l.length - 1}</em>` : ''}` : `<b>${d}</b>`;
    cel.push(`<div class="${cls}"${e ? ` style="--cor:${corDoDia(e)}" title="${esc(l.map(x => x.titulo).join(' · '))}"` : ''}>${dentro}${passou ? RABISCO.replace('class="ms-risco"', `class="ms-risco" style="--i:${k++}"`) : ''}</div>`);
  }
  while (cel.length % 7) cel.push('<i class="ms-d fora"></i>');
  return `<div class="mes-mod">
    <div class="ms-cab"><b>${MESES[mes][0].toUpperCase() + MESES[mes].slice(1)}</b><small>${ano}</small></div>
    <div class="ms-corpo" style="--r:${(7 / (semanas + .55)).toFixed(4)}">
      <div class="ms-sem">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x, i) => `<span${i === 0 || i === 6 ? ' class="fds"' : ''}>${x}</span>`).join('')}</div>
      <div class="ms-grade" style="grid-template-rows:repeat(${semanas}, 1fr)">${cel.join('')}</div>
    </div>
  </div>`;
}

Object.assign(MODULOS, {
  mes: {
    n: 'Mês', nCheio: 'Calendário', icone: 'calendario',
    mini(m){ return mesHtml(m); },
    cheio(m){ return cheioCalendario(m); },
    acao(acao, alvo, m, cont){ verEvento(alvo, m, cont); },
  },
});
PROGRAMA_DO_MODULO.mes = 'agenda';
GRANDES.add('mes');
