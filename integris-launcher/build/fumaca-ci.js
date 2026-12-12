/* Teste de fumaça do Integris Launcher, com um life-dev e um Supabase de mentira (servidor local).
   Uso: node build/fumaca-ci.js electron .            (desenvolvimento)
        node build/fumaca-ci.js "dist/win-unpacked/Integris Launcher.exe"   (app empacotado, no CI)
   Confere: login único (a sessão dos apps é outra), catálogo, instalar só arquivos válidos, abrir o app, a ponte
   com as pastas dos perfis (oculto, #Arquivados, fora da pasta, « Lixeira), atualizar só o que mudou, desinstalar
   sem tirar o que outro app usa, o Drive junto e sair da conta. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');

const WIN = process.platform === 'win32';
const MAC = process.platform === 'darwin';
const EMAIL = 'teste@integris.local', SENHA = 'senha-certa';
const T = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'ila-'));
const P = (...p) => path.join(T, ...p);
const escrever = (abs, txt) => { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, txt); };
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');

/* ---------- pastas do computador ----------
   HD no padrão de 11/12/2026 (Integris Drive LOCAL › Conta - LOCAL › Perfil LOCAL › Perfil - Área LOCAL) e HD2 no antigo
   (só o nome do perfil e das pastas): os dois têm de funcionar. Os apps pedem sempre pelo nome curto ("Documentos/..."). */
const CONTA = P('HD', 'Integris Drive HD1TB', 'Marlon - HD1TB');
const perfil = path.join(CONTA, 'Pessoal HD1TB');
const DOC = 'Pessoal - Documentos HD1TB', IMG = 'Pessoal - Imagens HD1TB';
escrever(path.join(perfil, DOC, 'velho.txt'), 'velho');
escrever(path.join(perfil, '#Particular', 'carta.txt'), 'ignorada');
escrever(path.join(perfil, '≈ Backup', 'perfil.json'), 'backup');
escrever(path.join(perfil, '.segredo', 'senhas.txt'), 'segredo');
escrever(path.join(perfil, '#Arquivados', 'antigo.txt'), 'arquivado');
escrever(path.join(CONTA, 'fora.txt'), 'fora');
if (WIN) { escrever(path.join(perfil, 'Escondida', 'x.txt'), 'oculta'); execFileSync('attrib', ['+h', path.join(perfil, 'Escondida')]); }
// o mesmo perfil num segundo lugar (HD2), e um vídeo do Player com o .player dele, a prévia antiga e um temporário
const perfil2 = P('HD2', 'Marlon', 'Pessoal');
// arquivos de fora dos perfis, para o "Abrir com" (o solto entra só para ler; o oculto e o #Arquivados nunca)
escrever(P('soltos', 'solto.txt'), 'solto');
escrever(P('soltos', '.escondida', 'x.txt'), 'oculto');
escrever(P('soltos', '#Arquivados', 'y.txt'), 'arquivado');
escrever(path.join(perfil2, 'Imagens', 'foto2.png'), 'png2');
escrever(path.join(perfil, IMG, 'foto.png'), 'png1');
escrever(path.join(perfil, IMG, 'clipe.mp4'), 'mp4');
escrever(path.join(perfil, IMG, 'clipe.player'), 'PLAYER 1 2\n{}\n');
escrever(path.join(perfil, IMG, 'clipe_thumb.jpg'), 'jpg');
escrever(path.join(perfil, IMG, 'clipe.mp4.crswap'), 'tmp');
escrever(P('dados', 'config.json'), JSON.stringify({
  versao: 1,
  usuarios: [{ id: 'marlon', nome: 'Marlon', titular: true, perfis: [{ id: 'pessoal', nome: 'Pessoal' }] }],
  vinculos: [{ id: 'v1', caminho: CONTA, usuario: 'marlon', perfil: '*', perfis: ['pessoal'] },
    { id: 'v2', caminho: P('HD2', 'Marlon'), usuario: 'marlon', perfil: '*', perfis: ['pessoal'] }],
  ajustes: { abrirComMac: false, manterAcordado: false, limiteDownload: 20 }
}));

/* ---------- o site de mentira ---------- */
const TESTE_JS = fs.readFileSync(path.join(__dirname, 'fumaca-app.js'), 'utf8');
let versao = 1;
let ceuAntesDeEstragar = null;
let cdnEstraga = false; // /_teste/estragar: um js chega diferente da lista (esse tem que ser recusado)
const arquivos = () => Object.assign({
  'app_teste/index.html': '<!doctype html><meta charset="utf-8"><title>App de teste</title><link rel="stylesheet" href="antigo.css"><script src="/inicio/js/comum.js"></script><script src="/app_painel/js/comum-painel.js"></script><script src="app.js"></script>',
  'app_teste/app.js': TESTE_JS.replace('__SUPABASE__', 'http://127.0.0.1:' + servidor.address().port) + (versao === 2 ? '\n// versao 2\n' : ''),
  'app_teste/editor/index.html': '<!doctype html><meta charset="utf-8"><title>Editor</title><p id="v">editor</p>', // outro app dentro da pasta (como o PhotoEdit no Player)
  'app_outro/index.html': '<!doctype html><title>Outro</title><script src="/app_painel/js/comum-painel.js"></script>',
  'fora/index.html': '<!doctype html><meta charset="utf-8"><title>Fora</title><p id="v">fora</p>',  // espelho em outro endereço (como o Leitor)
  'app_espelho/index.html': '<!doctype html><meta charset="utf-8"><title>Espelho</title><p id="v">site ' + versao + '</p>',  // app espelho: sempre do site
  'inicio/js/comum.js': 'var COMUM_OK = true;',
  'inicio/icones/teste.png': Buffer.from('89504e470d0a1a0a', 'hex'),
  'inicio/fundos/ceu.jpg': Buffer.from('ffd8ffe0' + '11'.repeat(40) + 'ffd9', 'hex'),  // a CDN da Hostinger recomprime JPG e PNG
  'inicio/js/cdn.js': 'var CDN_OK = true;',
  'app_painel/js/comum-painel.js': 'var PAINEL_OK = true;',
  'evil.txt': 'não era para baixar', 'app_teste/.oculto.js': 'não era para baixar'
}, versao === 1 ? { 'app_teste/antigo.css': 'body{}' } : {});
const lista = (pacote) => {
  const a = arquivos();
  const meus = Object.keys(a).filter(k => k.startsWith(pacote + '/') && !k.includes('/.'));
  if (pacote !== 'inicio') meus.push('app_painel/js/comum-painel.js'); // arquivo de outra pasta usado pela página
  const l = meus.map(k => [k, Buffer.byteLength(a[k]), md5(a[k])]);
  if (pacote === 'app_teste') l.push(['app_teste/../evil.txt', 5, md5('x')], ['app_teste/.oculto.js', 5, md5('x')], ['evil.txt', 5, md5('x')], ['/etc/passwd', 5, md5('x')]); // nunca baixar
  return l;
};
const hash = (p) => md5(JSON.stringify(lista(p)));
const info = (p) => ({ versao: '1.' + (p === 'app_teste' ? versao - 1 : 0), hash: hash(p), mudado: '2026-12-09T10:00:00Z', arquivos: lista(p).length, tamanho: lista(p).reduce((s, x) => s + x[1], 0) });
const pedidos = {};      // quantas vezes cada arquivo foi baixado
const sessoesApi = [];   // X-Sessao que chegou na API do Launcher
let emitidos = 0;
const renovacoes = {}; // refresh_token -> quantas vezes foi renovado

const servidor = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let corpo = '';
  req.on('data', d => { corpo += d; });
  req.on('end', () => {
    const json = (st, o) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const sessao = req.headers['x-sessao'] || '';
    if (u.pathname === '/auth/v1/token') {
      const b = JSON.parse(corpo || '{}');
      if (u.searchParams.get('grant_type') === 'password' && (b.email !== EMAIL || b.password !== SENHA)) return json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
      if (u.searchParams.get('grant_type') === 'refresh_token') renovacoes[b.refresh_token] = (renovacoes[b.refresh_token] || 0) + 1;
      emitidos++;
      return json(200, { access_token: 'acesso-' + emitidos, refresh_token: 'renova-' + emitidos, expires_in: 3600, token_type: 'bearer', user: { id: 'u-1', email: EMAIL } });
    }
    if (u.pathname === '/_teste/mudar') { versao = 2; return json(200, { ok: true }); }
    if (u.pathname === '/_teste/estragar') { cdnEstraga = true; ceuAntesDeEstragar = pedidos['inicio/fundos/ceu.jpg']; return json(200, { ok: true }); }
    if (u.pathname.endsWith('.php') && !/^acesso-/.test(sessao) && u.searchParams.get('a') !== 'launcher') return json(401, { erro: 'Entre de novo (login de novo)' });
    if (u.pathname === '/inicio/api.php') return json(200, { nome: 'Pessoa Teste' });
    if (u.pathname === '/app_perfis/api.php') return json(200, [{ id: 'p-pessoal', nome: 'Pessoal', cor: '#e05' }, { id: 'p-trabalho', nome: 'Trabalho' }]);
    if (u.pathname === '/integris-apps/api.php') {
      const a = u.searchParams.get('a');
      if (a === 'launcher') return json(200, { versao: '9.0.0', windows: null, mac: null });
      sessoesApi.push(sessao);
      if (a === 'apps') return json(200, {
        apps: [
          { id: 'teste', entrada: '/app_teste/', abre: ['txt'], pacotes: ['app_teste', 'inicio'], versao: info('app_teste').versao, tamanho: 999, nome: 'Teste', grupo: 'vida', icone: 'inicio/icones/teste.png', desc: 'App de teste' },
          { id: 'editor', entrada: '/app_teste/editor/', pacotes: ['app_teste', 'inicio'], versao: '1.0', tamanho: 9, nome: 'Editor', grupo: 'vida', icone: '', desc: 'Editor (dentro da pasta do teste)' },
          { id: 'outro', entrada: '/app_outro/', pacotes: ['app_outro', 'inicio'], versao: '1.0', tamanho: 99, nome: 'Outro', grupo: 'sistema', icone: '', desc: 'Outro app' },
          { id: 'espelho', tipo: 'espelho', entrada: '/app_espelho/', pacotes: [], versao: '1.3', tamanho: 0, nome: 'Espelho', grupo: 'vida', icone: '', desc: 'Só uma janela para o site' },
          { id: 'fora', tipo: 'espelho', entrada: 'http://fora.localhost:' + servidor.address().port + '/fora/', pacotes: [], versao: null, tamanho: 0, nome: 'Fora', grupo: 'vida', icone: '', desc: 'Espelho em outro endereço do site' },
          { id: 'estranho', tipo: 'espelho', entrada: 'https://exemplo.invalid/', pacotes: [], versao: null, tamanho: 0, nome: 'Estranho', grupo: 'vida', icone: '', desc: 'Endereço que não é do Integris' }
        ],
        grupos: { sistema: 'Sistema', vida: 'Vida' },
        pacotes: { app_teste: info('app_teste'), app_outro: info('app_outro'), inicio: info('inicio') },
        launcher: { versao: '9.0.0' }, agora: new Date().toISOString()
      });
      if (a === 'pacote') { const p = u.searchParams.get('p'); return json(200, Object.assign({ pacote: p, lista: lista(p) }, info(p))); }
    }
    if (u.pathname === '/app_teste/api.php') return json(200, { recebido: JSON.parse(corpo || 'null'), sessao, metodo: req.method, a: u.searchParams.get('a') });
    if (u.pathname === '/app_teste/vai') { res.writeHead(302, { Location: '/app_teste/destino.json' }); return res.end(); }
    if (u.pathname === '/app_teste/destino.json') return json(200, { redirecionou: true });
    let rel = decodeURIComponent(u.pathname.slice(1));
    if (rel.endsWith('/')) rel += 'index.html'; // como o Apache do site: pasta abre o index.html
    const a = arquivos();
    if (a[rel] !== undefined) {
      pedidos[rel] = (pedidos[rel] || 0) + 1;
      // como a CDN da Hostinger: a foto chega recomprimida (outros bytes, outro tamanho) e o resto chega igual
      if (rel === 'inicio/fundos/ceu.jpg') { res.writeHead(200, { 'Content-Type': 'image/jpeg' }); return res.end(Buffer.from('ffd8ffe0' + '22'.repeat(25) + 'ffd9', 'hex')); }
      if (rel === 'inicio/js/cdn.js' && cdnEstraga) { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end('var CDN_OK = false; /* cortado */'); }
      const tipo = rel.endsWith('.html') ? 'text/html; charset=utf-8' : rel.endsWith('.js') ? 'text/javascript' : rel.endsWith('.png') ? 'image/png' : 'text/css';
      res.writeHead(200, { 'Content-Type': tipo }); return res.end(a[rel]);
    }
    res.writeHead(404); res.end('nao');
  });
});

/* ---------- roda o app ---------- */
let falhas = 0;
const ok = (cond, txt) => { console.log((cond ? '✓ ' : '✗ ') + txt); if (!cond) falhas++; };

servidor.listen(0, '127.0.0.1', () => {
  const site = 'http://127.0.0.1:' + servidor.address().port;
  const [cmd, ...resto] = process.argv.slice(2);
  const args = resto.concat(process.platform === 'linux' ? ['--no-sandbox'] : []); // só no Linux do teste (root no container)
  const exe = cmd === 'electron' ? require('electron') : cmd;
  const saida = P('resultado.json');
  const filho = spawn(exe, args, {
    stdio: 'inherit',
    env: Object.assign({}, process.env, { INTEGRIS_DADOS: P('dados'), INTEGRIS_FUMACA: saida, INTEGRIS_SITE: site, INTEGRIS_SUPABASE: site, INTEGRIS_FUMACA_EMAIL: EMAIL, INTEGRIS_FUMACA_SENHA: SENHA, INTEGRIS_FUMACA_APP: P('relatos-apps'), INTEGRIS_ATALHOS_TESTE: P('atalhos'), ELECTRON_ENABLE_LOGGING: '1' })
  });
  // se o app parar de vez (no Mac, esperando a permissão do Keychain), o SIGTERM não chega: depois de 10 s vai o SIGKILL
  const limite = setTimeout(() => { console.error('O app não terminou a tempo'); filho.kill(); setTimeout(() => { try { filho.kill('SIGKILL'); } catch (e) { /* já saiu */ } }, 10000); }, 440000);
  filho.on('exit', () => {
    clearTimeout(limite); servidor.close();
    let r;
    try { r = JSON.parse(fs.readFileSync(saida, 'utf8')); } catch (e) { console.error('Sem resultado do app'); process.exit(1); }
    if (r.erro) console.error('Erro no app:', r.erro);
    const ap = r.app || {};
    const temErro = (x, txt) => x && x.erro && (!txt || x.erro.includes(txt));
    const dentroLix = path.join(perfil, '« Lixeira');

    try {
    ok(r.launcherSemNode, 'a tela do Launcher não tem acesso ao Node nem aos canais do Drive');
    ok(r.telaEntrar, 'abre na tela de entrar');
    ok(r.senhaErrada && r.senhaErrada.erro === 'E-mail ou senha errados', 'senha errada é recusada: ' + JSON.stringify(r.senhaErrada));
    ok(r.entrou && r.entrou.ok, 'entra com a conta do Integris');
    ok(r.sessaoApps, 'a sessão dos apps foi gravada (login único)');
    ok(Array.isArray(r.perfisNoDrive) && r.perfisNoDrive.some(p => p.id === 'p-pessoal'), 'os perfis vêm da conta');
    ok(r.especiais && r.especiais.length === 2 && r.especiais.every(x => x.triagem && x.lixeira), 'as duas pastas do perfil têm » Triagem e « Lixeira');
    ok(JSON.stringify(r.catalogo) === JSON.stringify(['teste', 'editor', 'outro', 'espelho', 'fora', 'estranho']), 'catálogo lido: ' + JSON.stringify(r.catalogo));
    ok(r.espelho && r.espelho.sit && r.espelho.sit.tipo === 'espelho' && !r.espelho.sit.instalado, 'app espelho aparece como espelho, sem instalar: ' + JSON.stringify(r.espelho && r.espelho.sit));
    ok(r.espelho && r.espelho.botoes === 'abrir', 'o cartão do espelho só tem Abrir (sem Instalar): ' + (r.espelho && r.espelho.botoes));
    ok(r.espelho && r.espelho.instalar && r.espelho.instalar.erro, 'espelho não se instala: ' + JSON.stringify(r.espelho && r.espelho.instalar));
    ok(r.espelho && r.espelho.abriu && r.espelho.abriu.ok && r.espelho.texto === 'site 1' && !fs.existsSync(path.join(P('dados'), 'apps', 'site', 'app_espelho')), 'o espelho abre direto do site, sem cópia no computador: ' + JSON.stringify(r.espelho && { abriu: r.espelho.abriu, texto: r.espelho.texto }));
    ok(r.espelho && r.espelho.textoDepois === 'site 2', 'mudou no site: o espelho já mostra a versão nova ao recarregar: ' + (r.espelho && r.espelho.textoDepois));
    ok(r.fora && r.fora.abriu && r.fora.abriu.ok && r.fora.texto === 'fora', 'espelho em outro endereço do Integris (como o Leitor) abre: ' + JSON.stringify(r.fora));
    ok(r.fora && r.fora.ponte === 'undefined', 'a página de outro endereço não recebe a ponte com os arquivos do computador: ' + (r.fora && r.fora.ponte));
    ok(r.fora && r.fora.estranho && r.fora.estranho.erro && !r.fora.janelaEstranho, 'endereço que não é do Integris não abre: ' + JSON.stringify(r.fora && r.fora.estranho));
    ok(r.espelho && r.espelho.depoisDeAtualizar === false && !fs.existsSync(path.join(P('dados'), 'apps', 'site', 'app_espelho')) && !pedidos['app_espelho/index.html.lista'], 'atualizar não baixa nada do espelho');
    ok(r.telaApps >= 3, 'a tela mostra os apps e o Drive: ' + r.telaApps);
    ok(r.instalou && r.instalou.instalado && r.instalouOutro, 'instala dois apps');
    ok(r.arquivosLocais && r.arquivosLocais.every(x => x[1]), 'arquivos de tela copiados: ' + JSON.stringify(r.arquivosLocais));
    ok(!r.foraDaCopia && !pedidos['evil.txt'] && !pedidos['app_teste/.oculto.js'], 'caminho com .., oculto ou fora de pacote não é baixado');
    ok(r.abriu && r.abriu.ok && /^integris:\/\/apps\/app_teste\//.test(r.appUrl || ''), 'o app abre em integris://apps: ' + r.appUrl);
    ok(!ap.erroPagina, 'a página do app rodou' + (ap.erroPagina ? ': ' + ap.erroPagina : ''));
    ok(ap.temPonte && ap.semNode && ap.semDrive, 'o app tem só a ponte IntegrisNativo (sem Node, sem o Drive, sem o Launcher)');
    ok(ap.sessao === 'acesso-2', 'o app já está logado, com uma sessão só dele: ' + ap.sessao);
    ok(sessoesApi.length && sessoesApi.every(s => s === 'acesso-1'), 'o Launcher usa a outra sessão nas APIs dele');
    ok(ap.comum && ap.estaticoLocal === 'local', 'arquivo de tela sai do computador (instalado)');
    ok(ap.api && ap.api.recebido && ap.api.recebido.ola === 'mundo' && ap.api.sessao === 'acesso-2' && ap.api.metodo === 'POST', 'api.php vai para o site com o corpo e a sessão: ' + JSON.stringify(ap.api));
    ok(ap.redirect && ap.redirect.redirecionou, 'redirecionamento do site continua dentro de integris://apps: ' + JSON.stringify(ap.redirect));
    ok(ap.arquivoDoDrive !== 200, 'o app não alcança o servidor de arquivos do Drive: ' + ap.arquivoDoDrive);
    ok(ap.perfis && ap.perfis.length === 2 && ap.perfis[0].temPasta && !ap.perfis[1].temPasta, 'perfis da conta, com e sem pasta: ' + JSON.stringify(ap.perfis));
    const l = ap.lista || [];
    ok(l[0] === '» Triagem' && l[l.length - 1] === '« Lixeira' && l.includes('Documentos') && l.includes('Imagens') && !l.some(n => / - |HD1TB/.test(n)), 'lista com » Triagem primeiro e « Lixeira por último: ' + JSON.stringify(l));
    ok(!l.some(n => n.startsWith('.') || n.startsWith('#') || n === '≈ Backup' || n === 'Escondida'), 'a lista não tem oculto, pasta com #, #Arquivados nem ≈ Backup: ' + JSON.stringify(l));
    ok(temErro(ap.ignorada) && temErro(ap.backup) && ap.urlBackup === 403, 'pasta com # e ≈ Backup são recusadas: ' + [ap.ignorada, ap.backup].map(x => x && x.erro).join(' | ') + ' ' + ap.urlBackup);
    ok(ap.criouArea && ap.criouArea.ok && fs.existsSync(path.join(perfil, 'Pessoal - Áudios HD1TB', 'Vozes')) && !fs.existsSync(path.join(perfil, 'Áudios')), 'pasta nova de área sai no padrão: Pessoal - Áudios HD1TB: ' + JSON.stringify(ap.criouArea));
    ok(ap.pedidoPeloNomeInteiro && ap.pedidoPeloNomeInteiro.ok === 4, 'o nome inteiro da pasta também funciona: ' + JSON.stringify(ap.pedidoPeloNomeInteiro));
    ok(ap.gravou && ap.gravou.ok && ap.leu && ap.leu.ok === 'olá', 'grava e lê um arquivo');
    ok(temErro(ap.gravouDeNovo, 'Já existe'), 'não grava por cima sem pedir');
    ok(ap.substituiu && ap.substituiu.ok && ap.substituiu.ok.anterior === '« Lixeira/' + DOC + '/nota.txt' && ap.leuNova.ok === 'nova', 'gravar por cima guarda a versão anterior na « Lixeira: ' + JSON.stringify(ap.substituiu));
    ok(ap.bytes && ap.bytes.ok === 4 && ap.url === 'nova', 'lê em bytes e pelo endereço da ponte');
    ok(ap.urlNome && ap.urlNome.endsWith('/foto2.png'), 'o endereço da ponte termina com o nome do arquivo: ' + ap.urlNome);
    ok(ap.faixa === '206 bytes 1-2/4 ov' && ap.faixaFim === '206 bytes 1-3/4 ova' && ap.faixaAberta === '206 bytes 2-3/4 va', 'pedaço do arquivo pelo endereço da ponte: 206 com Content-Range: ' + [ap.faixa, ap.faixaFim, ap.faixaAberta].join(' | '));
    ok(ap.faixaFora && ap.faixaFora.startsWith('416 bytes */4'), 'pedaço fora do arquivo: 416: ' + ap.faixaFora);
    ok(JSON.stringify(ap.binario && ap.binario.ok) === '[1,2,3,250]', 'grava e lê bytes');
    ok(temErro(ap.oculto) && temErro(ap.arquivado) && temErro(ap.fora) && temErro(ap.absoluto), 'oculto, #Arquivados, .. e caminho absoluto são recusados: ' + [ap.oculto, ap.arquivado, ap.fora, ap.absoluto].map(x => x && x.erro).join(' | '));
    ok(ap.urlOculto === 403, 'nem pelo endereço da ponte o oculto sai: ' + ap.urlOculto);
    ok(temErro(ap.naLixeira, 'Lixeira'), 'nada é gravado direto na « Lixeira');
    ok(ap.apagou && ap.apagou.ok && ap.apagou.ok.caminho === '« Lixeira/' + DOC + '/velho.txt', 'apagar leva para a « Lixeira do perfil com o caminho');
    ok(temErro(ap.apagarLixeira), 'a « Lixeira em si não vai para a Lixeira');
    ok(temErro(ap.exe, 'Programas'), 'programa não é aberto pela ponte');
    ok(temErro(ap.perfilErrado, 'Perfil'), 'perfil que não é da conta é recusado');
    if (WIN) ok(temErro(ap.ocultoWin), 'pasta com o atributo oculto do Windows é recusada');
    ok(fs.readFileSync(path.join(perfil, DOC, 'nota.txt'), 'utf8') === 'nova' && fs.readFileSync(path.join(dentroLix, DOC, 'nota.txt'), 'utf8') === 'olá', 'no disco: a nova no lugar e a anterior na « Lixeira');
    ok(!fs.existsSync(path.join(perfil, DOC, 'velho.txt')) && fs.readFileSync(path.join(dentroLix, DOC, 'velho.txt'), 'utf8') === 'velho', 'no disco: o apagado está na « Lixeira');
    ok(!fs.readdirSync(path.join(perfil, DOC)).some(n => n.endsWith('.tmp')), 'nenhum arquivo temporário ficou para trás');
    ok(fs.existsSync(path.join(perfil, '.segredo', 'senhas.txt')) && fs.existsSync(path.join(perfil, '#Arquivados', 'antigo.txt')) && fs.existsSync(path.join(CONTA, 'fora.txt')) && fs.existsSync(path.join(perfil, '#Particular', 'carta.txt')) && fs.existsSync(path.join(perfil, '≈ Backup', 'perfil.json')), 'oculto, #, ≈ Backup e o que está fora continuam intactos');

    // locais: o mesmo perfil no HD e no HD2
    const locais = ap.locais || [];
    ok(locais.length === 2 && locais[0].id === 'v1' && locais[1].id === 'v2' && locais.every(x => x.nome && x.curto && ['hd', 'interno', 'gdrive'].includes(x.tipo)), 'o perfil diz os seus locais (nome, nome curto e tipo): ' + JSON.stringify(locais));
    ok(locais.length === 2 && locais[0].nome !== locais[1].nome, 'dois locais nunca têm o mesmo nome');
    ok(locais[0] && locais[0].nome === 'HD1TB' && locais[0].curto === 'HD1TB', 'o local é o nome curto do padrão (HD1TB): ' + JSON.stringify(locais[0]));
    ok(!JSON.stringify(ap.perfis || '').includes(T) && !JSON.stringify(ap.arvore || '').includes(T), 'o endereço do computador não vai para o app');
    ok(ap.listaL2 && ap.listaL2.ok && ap.listaL2.ok[0] === '» Triagem' && ap.listaL2.ok.includes('Imagens'), 'lista a pasta do perfil no segundo local: ' + JSON.stringify(ap.listaL2));
    const li = (ap.listaImagens && ap.listaImagens.ok) || [];
    ok(li.includes('clipe.mp4') && li.includes('foto.png') && !li.some(n => /\.player$|_thumb\.jpg$|\.crswap$/i.test(n)), 'a lista não mostra .player, a prévia antiga nem o temporário: ' + JSON.stringify(ap.listaImagens));
    const nomesDaArvore = (n, pre) => ((n && n.filhos) || []).flatMap(f => [(pre || '') + f.nome].concat(f.pasta ? nomesDaArvore(f, (pre || '') + f.nome + '/') : []));
    const arv = (ap.arvore && ap.arvore.ok) || null, nomes = nomesDaArvore(arv);
    ok(arv && arv.pasta && !nomes.some(n => !n.startsWith('« Lixeira') && / - .* HD1TB/.test(n)) && nomes.includes('Imagens/foto.png') && nomes.includes('Imagens/clipe.mp4') && nomes.includes('Documentos/nota.txt'), 'a árvore inteira do local num pedido só: ' + JSON.stringify(nomes));
    ok(arv && !nomes.some(n => /(^|\/)(\.|#|≈ Backup)|arquivados|\.player$|_thumb\.jpg$|\.crswap$/i.test(n)) && !nomes.includes('Escondida'), 'a árvore não tem oculto, #Arquivados nem os arquivos internos do Player');
    ok(arv && arv.filhos[0].nome === '» Triagem' && arv.filhos[arv.filhos.length - 1].nome === '« Lixeira', 'na árvore também: » Triagem primeiro e « Lixeira por último');
    const foto = arv && (arv.filhos.find(f => f.nome === 'Imagens') || { filhos: [] }).filhos.find(f => f.nome === 'foto.png');
    ok(foto && foto.tamanho === 4 && typeof foto.mod === 'string' && !('abs' in foto), 'cada arquivo da árvore vem com tamanho e data: ' + JSON.stringify(foto));
    ok(nomesDaArvore(ap.arvoreL2 && ap.arvoreL2.ok).includes('Imagens/foto2.png'), 'a árvore do segundo local: ' + JSON.stringify(ap.arvoreL2));
    ok(temErro(ap.localErrado, 'Local'), 'local que não é do perfil é recusado: ' + JSON.stringify(ap.localErrado));
    ok(ap.urlL2 === '200 4', 'o endereço da ponte entrega o arquivo do segundo local: ' + ap.urlL2);
    ok(ap.urlSemL2 === 404, 'sem dizer o local, o endereço usa o primeiro (onde esse arquivo não está): ' + ap.urlSemL2);
    ok(ap.fichaDoPlayer && ap.fichaDoPlayer.ok === 'PLAYER 1 2\n{}\n', 'lê o .player que o Player gravou: ' + JSON.stringify(ap.fichaDoPlayer));
    ok(ap.semFicha && ap.semFicha.ok === null, 'arquivo sem .player: vazio, sem erro: ' + JSON.stringify(ap.semFicha));
    ok(ap.gravouFicha && ap.gravouFicha.ok && ap.gravouFichaDeNovo && ap.gravouFichaDeNovo.ok && ap.leuFicha && ap.leuFicha.ok === 'PLAYER 1 13\n{"ficha":{}}\nJPG', 'grava o .player ao lado do arquivo e lê de volta: ' + JSON.stringify([ap.gravouFicha, ap.gravouFichaDeNovo, ap.leuFicha]));
    ok(fs.existsSync(path.join(perfil, IMG, 'foto.player')) && !fs.existsSync(path.join(dentroLix, IMG, 'foto.player')), 'no disco: foto.player ao lado da foto, sem cópia na « Lixeira');
    ok(!fs.readdirSync(path.join(perfil, IMG)).some(n => /\.tmp$/.test(n)), 'o .player não deixa temporário para trás');
    ok(temErro(ap.fichaInvalida) && temErro(ap.fichaSemArquivo) && temErro(ap.fichaDeFicha) && temErro(ap.fichaDePasta), 'só grava .player de verdade, e só ao lado de um arquivo que existe: ' + [ap.fichaInvalida, ap.fichaSemArquivo, ap.fichaDeFicha, ap.fichaDePasta].map(x => x && x.erro).join(' | '));
    ok(temErro(ap.fichaOculta) && temErro(ap.fichaNaLixeira), '.player não entra em oculto nem na « Lixeira: ' + [ap.fichaOculta, ap.fichaNaLixeira].map(x => x && x.erro).join(' | '));
    ok(ap.fichaL2 && ap.fichaL2.ok && fs.existsSync(path.join(perfil2, 'Imagens', 'foto2.player')), 'grava o .player no segundo local');
    ok(ap.listaDepoisDaFicha && ap.listaDepoisDaFicha.ok && !ap.listaDepoisDaFicha.ok.includes('foto.player'), 'o .player gravado também não aparece na lista');
    ok(r.driveSemInternos === true, 'o Drive também não mostra .player, a prévia antiga nem o temporário: ' + r.driveSemInternos);
    ok(r.appOutroProcesso, 'o app roda no próprio processo (aplicativo próprio, fora do Launcher)');
    ok(r.reabriuMesmaJanela, 'abrir de novo traz o mesmo app (não abre outro processo)');
    ok(ap.renovou && ap.renovou.a && ap.renovou.a === ap.renovou.b && ap.renovou.a !== ap.sessao && renovacoes[ap.rtAntes] === 1, 'o app renova o login pelo Launcher: dois pedidos juntos, uma renovação só: ' + JSON.stringify({ renovou: ap.renovou, vezes: renovacoes[ap.rtAntes] }));
    ok(r.link && /\/app_teste\/editor\/\?f=1$/.test(r.link.url || '') && r.link.v === 'editor' && r.link.pid !== r.link.pidTeste && /\/app_teste\/(index\.html)?$/.test(String(r.link.testeContinua || '').split('?')[0]), 'link para a página de outro app instalado abre o outro app: ' + JSON.stringify(r.link));
    ok(r.fechouAoDesinstalar, 'desinstalar com o app aberto fecha o app');
    {
      // arquivo aberto pelo computador: do perfil vira perfil + caminho; de fora, só aquele arquivo e só para ler; oculto e # nunca
      const l = r.arquivos || [];
      const doPerfil = l.find(a => a.caminho === 'Documentos/nota.txt'), solto = l.find(a => a.nome === 'solto.txt');
      ok(doPerfil && doPerfil.perfil && doPerfil.local && !doPerfil.avulso && doPerfil.conteudo === fs.readFileSync(path.join(perfil, DOC, 'nota.txt'), 'utf8'), 'arquivo da pasta do perfil aberto pelo computador chega como perfil + caminho, e o app lê: ' + JSON.stringify(doPerfil));
      ok(solto && solto.avulso && solto.soLeitura && solto.conteudo === 'solto' && /\?avulso=[0-9a-f]{32}$/.test(solto.url) && !/soltos/.test(solto.url), 'arquivo de fora dos perfis: o app lê só aquele arquivo, sem ver o caminho do computador: ' + JSON.stringify(solto));
      ok(l.length === 2 && !l.some(a => /x\.txt|y\.txt/.test(a.nome)), 'arquivo em pasta oculta ou #Arquivados não abre: ' + JSON.stringify(l.map(a => a.nome)));
      ok(r.arquivoNaoAbreOutroProcesso, 'abrir arquivo com o app aberto usa a mesma janela (não abre outro processo)');
      const mac = process.platform === 'darwin' && /\.app\/Contents\/MacOS\//.test(cmd || '');
      if (mac) ok(r.padrao && (r.padrao.padrao || []).includes('txt'), 'Mac: o app vira o padrão para abrir .txt: ' + JSON.stringify(r.padrao));
      else if (process.platform === 'win32') ok(r.padrao && r.padrao.confirmar && /registeredAppUser=Integris%20Teste/.test((r.enderecosAbertos || [])[0] || ''), 'Windows: abre os Aplicativos padrão no Teste para confirmar: ' + JSON.stringify([r.padrao, r.enderecosAbertos]));
      else if (process.platform === 'linux') {
        ok(r.padrao && !r.padrao.erro || /xdg-mime|ENOENT/.test((r.padrao || {}).erro || ''), 'Linux: tornar padrão responde: ' + JSON.stringify(r.padrao));
      }
    }
    {
      // o app vira aplicativo do computador: Mac .app em Aplicativos/Integris, Windows atalho no Menu Iniciar, Linux .desktop
      const mac = process.platform === 'darwin' && /\.app\/Contents\/MacOS\//.test(cmd || '');
      const esperado = mac ? /\/Applications\/Integris\/Teste\.app$/ : process.platform === 'win32' ? /Start Menu[\\/]Programs[\\/]Integris[\\/]Teste\.lnk$/ : /integris-teste\.desktop$/;
      const a = r.atalho || {};
      if (process.platform === 'darwin' && !mac) ok(a.teste === null && a.problema, 'Mac de desenvolvimento: não cria bundle (só o app instalado cria): ' + JSON.stringify(a));
      else ok(a.teste && esperado.test(a.teste) && String(a.teste).startsWith(P('atalhos')), 'o app instalado vira aplicativo do computador: ' + JSON.stringify(a));
      if (mac) ok(Array.isArray(a.helpers) && a.helpers.includes('Teste Helper (Renderer).app') && a.helpers.includes('Teste Helper.app') && !a.helpers.some(n => /Integris Launcher/.test(n)), 'no Teste.app os Helpers do Electron levam o nome do app (senão o app fecha ao abrir): ' + JSON.stringify(a.helpers));
      if (mac) ok(/\/Integris\/Teste\.app\/Contents\/MacOS\//.test(r.appExe || ''), 'no Mac o app abre pelo próprio Teste.app (nome e ícone dele no Dock e no Cmd+Tab): ' + r.appExe);
      ok(r.atalhoDepoisDeDesinstalar === null && !r.erroAoDesinstalar, 'desinstalar tira o aplicativo do computador: ' + r.atalhoDepoisDeDesinstalar + (r.erroAoDesinstalar ? ' · ' + r.erroAoDesinstalar : ''));
    }
    ok(r.abertoAntesDeSair && r.fechouAoSair, 'sair da conta fecha os apps abertos');
    ok(fs.existsSync(path.join(P('dados'), 'apps', 'site', 'inicio', 'fundos', 'ceu.jpg')) || pedidos['inicio/fundos/ceu.jpg'] >= 1, 'foto recomprimida pela CDN (JPG/PNG) não impede de instalar: ' + JSON.stringify(r.instalou || null).slice(0, 200));
    ok(ceuAntesDeEstragar === 1, 'a foto recomprimida não é baixada de novo a cada atualização: ' + ceuAntesDeEstragar);
    ok(r.estragado && r.estragado.erro && /cdn\.js/.test(r.estragado.erro) && r.estragadoInstalado === false && !r.estragadoArquivo, 'arquivo que não é imagem e chega diferente é recusado: ' + JSON.stringify(r.estragado));
    ok(r.atualizou && r.atualizou.instalado && !r.atualizou.desatualizado && r.atualizou.versaoLocal === '1.1' && r.conteudoNovo, 'atualiza para a versão nova: ' + JSON.stringify(r.atualizou && { v: r.atualizou.versaoLocal, d: r.atualizou.desatualizado }));
    ok(pedidos['app_teste/index.html'] === 1 && pedidos['app_teste/app.js'] === 2, 'na atualização só o arquivo que mudou é baixado de novo: ' + JSON.stringify(pedidos));
    ok(r.saiuDoSite, 'arquivo que saiu do site sai da cópia');
    ok(r.desinstalou === true, 'desinstala');
    const dd = Object.fromEntries(r.depoisDeDesinstalar || []);
    ok(dd['app_teste/index.html'] === false && dd['inicio/js/comum.js'] && dd['app_painel/js/comum-painel.js'] && dd['app_outro/index.html'], 'desinstalar não tira o que o outro app usa: ' + JSON.stringify(dd));
    ok(r.drive && r.drive.nativo && /Integris Drive/.test(r.drive.titulo || ''), 'o Integris Drive abre dentro do Launcher: ' + JSON.stringify(r.drive));
    ok(r.driveConta && r.driveConta.logado, 'o Drive já está com a conta');
    ok(r.sessaoDepoisDeSair === false && r.telaEntrarDepois, 'sair da conta tira a sessão dos apps');
    ok(!r.erro && !r.ultimoErro, 'sem erros' + (r.ultimoErro ? ': ' + r.ultimoErro : ''));
    } catch (e) { ok(false, 'a conferência parou no meio: ' + e.message); }
    if (falhas) {
      // o que os apps abertos pelo open (Mac) escreveram
      const dir = P('relatos-apps');
      try { for (const f of fs.readdirSync(dir).filter(n => /-saida\.log$|-log\.txt$|^inicio-/.test(n))) console.log('--- ' + f + '\n' + fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(l => !/ERROR:bus|WARNING:/.test(l)).slice(-60).join('\n')); } catch (e) { /* sem relatos */ }
      try { console.log('--- relatos-apps: ' + JSON.stringify(fs.readdirSync(dir))); } catch (e) { console.log('--- relatos-apps não existe'); }
      if (MAC) {
        const sh = (c) => { try { return require('child_process').execSync(c, { encoding: 'utf8', timeout: 60000 }); } catch (e) { return String(e.stdout || '') + String(e.message); } };
        console.log('--- processos\n' + sh('ps -axo pid,ppid,command | grep -i "teste\\|Integris" | grep -v grep | cut -c1-300'));
        console.log('--- log do sistema\n' + sh('log show --last 8m --style compact --predicate \'eventMessage CONTAINS[c] "Teste.app" OR eventMessage CONTAINS[c] "app.teste" OR process == "Integris Launcher"\' 2>&1 | grep -v "ERROR:bus" | tail -80'));
        // o app padrão: o que o LaunchServices e o aviso do macOS disseram, e um print da tela (fica no artefato diag-mac)
        console.log('--- log do padrão\n' + sh('log show --last 8m --style compact --predicate \'process == "lsd" OR process == "launchservicesd" OR process == "CoreServicesUIAgent" OR process == "integris-padrao" OR eventMessage CONTAINS[c] "setDefaultApplication"\' 2>&1 | grep -iv "ERROR:bus" | grep -i "default\\|handler\\|integris\\|consent\\|prompt\\|alert\\|public.plain-text" | tail -60'));
        const diag = path.join(__dirname, '..', 'diag');
        fs.mkdirSync(diag, { recursive: true });
        console.log('--- print da tela: ' + sh('screencapture -x "' + path.join(diag, 'tela.png') + '" && echo diag/tela.png'));
      }
    }
    console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nFumaça do Launcher OK');
    if (!falhas) fs.rmSync(T, { recursive: true, force: true });
    process.exit(falhas ? 1 : 0);
  });
});
