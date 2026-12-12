"""Aplica as versões (Online, PC/Mac, Mobile) no DEV ao dev.js e ao dev.css que estão no ar.
   python3 aplicar.py <dev.js> <dev.css> <saida_dir>"""
import sys, os
js_in, css_in, out = sys.argv[1:4]
js = open(js_in, encoding='utf-8').read()
css = open(css_in, encoding='utf-8').read()

def troca(s, velho, novo, nome):
    assert s.count(velho) == 1, 'não achei (ou achei mais de um): ' + nome
    return s.replace(velho, novo)

BLOCO = r'''/* ---------- Versões de cada app (12/12/2026, pedido do Marlon) ----------
   Pequenas, ao lado do nome: Online (a pasta do app no site), PC/Mac (a mesma versão nos dois; o Launcher instala e
   atualiza) e Mobile (quando existir). Vêm do /integris-apps/api.php?a=versoes. */
let VERSOES = null;
async function carregarVersoes() {
  try { VERSOES = (await chamar('/integris-apps/api.php?a=versoes')).versoes || {}; }
  catch { VERSOES = VERSOES || {}; return; }
  if (['apps', 'app', 'downloads'].includes(rota()[0] || 'apps') && !document.querySelector('.dv-chat textarea:focus')) desenhar();
}
function versoesHtml(id, completo) {
  const v = VERSOES && VERSOES[id];
  if (!v) return '';
  const it = (rot, n, dica) => `<i title="${esc(dica)}">${rot} <b>${esc(n)}</b></i>`;
  const sem = (rot, dica) => completo ? `<i class="sem" title="${esc(dica)}">${rot} —</i>` : '';
  return `<span class="dv-versoes">${[
    v.online ? it('Online', v.online, 'Versão online: a pasta do app no site' + (v.mudado ? ' (mudou em ' + dataCurta(v.mudado) + ')' : '')) : sem('Online', 'Ainda não está no site'),
    v.pc ? it('PC/Mac', v.pc, 'Versão do PC e do Mac (a mesma): o Integris Launcher instala e atualiza sozinho') : sem('PC/Mac', 'Ainda não vai para o computador pelo Launcher'),
    v.mobile ? it('Mobile', v.mobile, 'Versão do celular') : sem('Mobile', 'Ainda não tem versão de celular'),
  ].join('')}</span>`;
}
// Downloads: os apps do computador que não têm instalador próprio e vêm dentro do Launcher (por enquanto, o Player)
const DESTAQUES_DL = [{ id: 'videos', desc: 'Vê os vídeos e as fotos das pastas do computador. Vem dentro do Integris Launcher: instala e atualiza por ele, sem instalador próprio. O VideoEdit e o PhotoEdit ficam de fora por enquanto.' }];
const cartaoDestaque = (d, i) => {
  const a = appDe(d.id) || { id: d.id, nome: d.id };
  return `<article class="dv-cartao dv-dl" data-ir="#app/${esc(d.id)}" style="--i:${i}">
    <div class="dv-dl-topo">${iconeHtml(a)}<div><b>${esc(a.nome)}</b><span class="dv-sub"><span>Vem dentro do Launcher</span></span></div><span class="dv-seta">${ICONES.seta}</span></div>
    <p>${esc(d.desc)}</p>${versoesHtml(d.id, true)}</article>`;
};

/* ---------- Downloads: os apps que rodam no computador'''
js = troca(js, "/* ---------- Downloads: os apps que rodam no computador", BLOCO, 'bloco Downloads')
js = troca(js, "<span>${esc(app.desc || nomeGrupo(app.grupo))}</span></div>", "<span>${versoesHtml(app.id)}${esc(app.desc || nomeGrupo(app.grupo))}</span></div>", 'linhaApp')
js = troca(js, '<div class="dv-titulo"><h1>${esc(app.nome)}</h1><span>${esc(nomeGrupo(app.grupo))}</span></div>',
              '<div class="dv-titulo"><h1>${esc(app.nome)}</h1><span>${esc(nomeGrupo(app.grupo))}</span>${versoesHtml(id, true)}</div>', 'ficha')
js = troca(js, "  carregarPerfis();\n  garantirTarefasApps();\n", "  carregarPerfis();\n  carregarVersoes();\n  garantirTarefasApps();\n", 'início')
js = troca(js, '+ `<div class="dv-cartoes dv-dl-cartoes">${lista.map(cartao).join(\'\')}</div>`',
              '+ `<div class="dv-cartoes dv-dl-cartoes">${lista.map(cartao).join(\'\')}${DESTAQUES_DL.filter(d => casa((appDe(d.id) || {}).nome || d.id, d.desc)).map((d, i) => cartaoDestaque(d, lista.length + i)).join(\'\')}</div>`', 'cartões Downloads')
js = troca(js, "<small>Versão ${esc(a.versao)} · ${tamDl(a.tamanho)}</small>", "<small>PC/Mac ${esc(a.versao)} · ${tamDl(a.tamanho)}</small>", 'app do Launcher')
css += '''
/* versões de cada app: Online, PC/Mac e Mobile, pequenas ao lado do nome (12/12/2026) */
.dv-versoes { display: inline-flex; flex-wrap: nowrap; gap: 4px; margin-right: 6px; vertical-align: 1px; }
.dv-versoes i { font-style: normal; font-size: 10px; font-weight: 500; line-height: 15px; padding: 0 5px; border-radius: 5px; background: var(--fundo-3); color: var(--texto-3); white-space: nowrap; }
.dv-versoes i b { font-size: inherit; font-weight: 600; color: var(--texto-2); }
.dv-versoes i.sem { opacity: .6; }
.dv-titulo .dv-versoes { display: flex; margin: 6px 0 0; }
.dv-dl .dv-versoes { margin: 0; }
'''
os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'dev.js'), 'w', encoding='utf-8').write(js)
open(os.path.join(out, 'dev.css'), 'w', encoding='utf-8').write(css)
print('ok')
