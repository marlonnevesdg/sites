"""PhotoEdit, Player e VideoEdit abrem o arquivo que o computador mandou abrir (duplo clique, "Abrir com") no Integris Launcher.
   O Launcher entrega o arquivo pela ponte: IntegrisNativo.aoAbrirArquivo(fn) com { nome, url, ... }.
   Aplica nos arquivos que estão no ar (baixar de novo antes: outras sessões mexem neles):
     python3 abrir-do-computador-aplicar.py <pasta app_videos baixada> <pasta de saída>
   Sai em <saída>/comum/fs.js, <saída>/photoedit/js/pe-app.js e <saída>/js/app.js. No navegador nada muda
   (sem IntegrisNativo o código não roda). 12/12/2026, pedido do Marlon."""
import sys, os

ent, out = sys.argv[1:3]

def ler(rel):
    return open(os.path.join(ent, rel), encoding='utf-8').read()

def gravar(rel, txt):
    p = os.path.join(out, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(txt)

def troca(s, velho, novo, nome):
    assert s.count(velho) == 1, 'não achei (ou achei mais de um): ' + nome
    return s.replace(velho, novo)

AJUDA = '''

// Integris Launcher (12/12/2026): o arquivo que o computador mandou abrir chega como endereço
// (integris://apps/_integris/arquivo/...) e vira um File, como o do "Escolher arquivo".
async function arquivoDoLauncher(a) {
  const r = await fetch(a.url);
  if (!r.ok) throw new Error(r.status === 404 ? 'Arquivo não encontrado' : 'Erro ' + r.status);
  return new File([await r.blob()], a.nome, { type: r.headers.get('Content-Type') || '', lastModified: Date.now() });
}
'''

fs = ler('comum/fs.js')
if 'function arquivoDoLauncher' not in fs:
    fs = fs.rstrip('\n') + AJUDA
gravar('comum/fs.js', fs)

pe = ler('photoedit/js/pe-app.js')
if 'aoAbrirArquivo' not in pe:
    pe = troca(pe, '\nAPP.iniciar();', '''
APP.iniciar();

// Integris Launcher: foto que o computador mandou abrir com o PhotoEdit (duplo clique, "Abrir com").
if (window.IntegrisNativo && IntegrisNativo.aoAbrirArquivo) {
  IntegrisNativo.aoAbrirArquivo(async (a) => {
    try { await APP.abrirArquivo(await arquivoDoLauncher(a)); }
    catch (e) { erro('Não consegui abrir: ' + (e.message || e)); }
  });
}''', 'APP.iniciar() no pe-app.js')
gravar('photoedit/js/pe-app.js', pe)

ap = ler('js/app.js')
if 'aoAbrirArquivo' not in ap:
    ap = troca(ap, "TrocaApp.pedido().catch(e => erro('Não consegui abrir: ' + (e.message || e)));", '''TrocaApp.pedido().catch(e => erro('Não consegui abrir: ' + (e.message || e)));

// Integris Launcher: vídeo ou foto que o computador mandou abrir com o Player ou o VideoEdit (duplo clique, "Abrir com").
if (window.IntegrisNativo && IntegrisNativo.aoAbrirArquivo) {
  IntegrisNativo.aoAbrirArquivo(async (a) => {
    try {
      garantirAudio();
      if (Visor.aberto) Visor.fechar();
      if (Play.moldura) Play.fechar();
      await TrocaApp.abrirArquivo(await arquivoDoLauncher(a));
    } catch (e) { erro('Não consegui abrir: ' + (e.message || e)); }
  });
}''', 'TrocaApp.pedido() no app.js')
gravar('js/app.js', ap)
print('ok: comum/fs.js, photoedit/js/pe-app.js, js/app.js em', out)
