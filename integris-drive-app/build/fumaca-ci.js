/* Abre o app de verdade (empacotado ou pelo electron) numa pasta de exemplo e confere:
   interface carregou, sem erros, sem Node na interface, arquivo do perfil entregue,
   e oculto (nome com ponto, atributo oculto/sistema do Windows), #Arquivados, link e fora da pasta recusados.
   node build/fumaca-ci.js <executável> [pasta do app, quando o executável é o electron] */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync, spawnSync } = require('child_process');

const WIN = process.platform === 'win32';
// "electron" = o electron do node_modules (o pacote sabe o caminho certo em cada sistema)
const [exeArg, appDir] = process.argv.slice(2);
const exe = exeArg === 'electron' ? require('electron') : exeArg;
// no Windows o temporário fica dentro de AppData (pasta do sistema, que o app recusa); no CI usa o temporário do runner
const base = fs.realpathSync.native(fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'idr-')));
const P = (...p) => path.join(base, ...p);
const escrever = (p, c) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c || 'x'); };

// estrutura de 11/12/2026: Integris Drive LOCAL › Conta - LOCAL › Perfil LOCAL › Perfil - Área LOCAL
const raiz = P('HD', 'Integris Drive HD1TB', 'Marlon - HD1TB');
const PES = (...p) => path.join(raiz, 'Pessoal HD1TB', ...p);
const foto = PES('Pessoal - Imagens HD1TB', 'Rio.jpg');
fs.mkdirSync(path.dirname(foto), { recursive: true });
fs.copyFileSync(path.join(__dirname, '..', '..', 'integris-agente', 'midia', 'foto-1015.jpg'), foto);
const nao = [];
const pontoOculto = PES('.segredo', 'senhas.txt'); escrever(pontoOculto, 'NUNCA'); nao.push(pontoOculto);
const arquivado = PES('#Arquivados', 'antigo.jpg'); escrever(arquivado, 'NUNCA'); nao.push(arquivado);
const fora = P('fora', 'nao-e-do-integris.txt'); escrever(fora, 'NUNCA'); nao.push(fora);
const ignorada = PES('#Particular', 'carta.txt'); escrever(ignorada, 'NUNCA'); nao.push(ignorada);            // pasta com #
const backup = PES('≈ Backup', 'perfil.json'); escrever(backup, 'NUNCA'); nao.push(backup);                   // só o DEV grava aqui
const sub = PES('Pessoal - Subs HD1TB', 'Perfis', 'Viagem HD1TB'); fs.mkdirSync(sub, { recursive: true });   // sub-perfil
if (WIN) {
  // oculto pelo atributo do Windows (sem ponto no nome): pasta oculta, arquivo oculto e arquivo de sistema
  const pastaOculta = PES('PastaEscondidaWin'); escrever(path.join(pastaOculta, 'dentro.txt'), 'NUNCA');
  execFileSync('attrib', ['+h', pastaOculta]); nao.push(path.join(pastaOculta, 'dentro.txt'));
  const arqOculto = PES('ArquivoEscondidoWin.txt'); escrever(arqOculto, 'NUNCA');
  execFileSync('attrib', ['+h', arqOculto]); nao.push(arqOculto);
  const arqSistema = PES('ArquivoSistemaWin.txt'); escrever(arqSistema, 'NUNCA');
  execFileSync('attrib', ['+s', arqSistema]); nao.push(arqSistema);
  fs.symlinkSync(process.env.SystemRoot || 'C:\\Windows', PES('LinkWin'), 'junction'); nao.push(PES('LinkWin', 'win.ini'));
} else {
  fs.symlinkSync('/etc', PES('link-etc')); nao.push(PES('link-etc', 'hosts'));
}
const lixo = PES('Pessoal - Documentos HD1TB', 'contrato.pdf'); escrever(lixo, 'contrato');
fs.mkdirSync(P('dados'));
fs.writeFileSync(P('dados', 'config.json'), JSON.stringify({ vinculos: [{ id: 'v1', caminho: raiz, usuario: 'marlon', perfil: '*', perfis: ['pessoal'] }] }));

const saida = P('resultado.json');
const env = Object.assign({}, process.env, { INTEGRIS_DADOS: P('dados'), INTEGRIS_FUMACA: saida, INTEGRIS_FUMACA_SIM: foto, INTEGRIS_FUMACA_NAO: nao.join('|'), INTEGRIS_FUMACA_LIXO: lixo });
const args = (appDir ? [appDir] : []).concat(process.platform === 'linux' ? ['--no-sandbox'] : []);
const r = spawnSync(exe, args, { env, timeout: 90000, stdio: 'inherit' });
if (!fs.existsSync(saida)) { console.error('✗ o app não gravou o resultado', r.error || r.status); process.exit(1); }
const res = JSON.parse(fs.readFileSync(saida, 'utf8'));

let falhas = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) falhas++; };
ok(/Integris|Perfis|Pessoal/i.test(res.titulo || ''), 'interface carregou: ' + res.titulo);
ok(res.perfis > 0, 'cartões de perfil: ' + res.perfis);
ok(res.semNode, 'interface sem acesso ao Node');
ok((res.entregues || []).every(s => s === 200), 'arquivo do perfil entregue (' + res.entregues + ')');
ok(res.previa === 200 || res.previa === 404, 'miniatura respondeu (' + res.previa + ')');
nao.forEach((p, i) => ok(res.recusados[i] === 403, 'recusado (' + res.recusados[i] + '): ' + path.relative(base, p)));
const nomes = ['senhas.txt', '.segredo', 'antigo.jpg', '#Arquivados', '#Particular', 'carta.txt', '≈ Backup', 'perfil.json', 'PastaEscondidaWin', 'dentro.txt', 'ArquivoEscondidoWin', 'ArquivoSistemaWin', 'LinkWin', 'link-etc'];
ok(!nomes.some(n => (res.snapshot || '').includes(n)), 'nenhum nome oculto/arquivado/link chega à interface');
ok(!(res.nomesOcultosNaTela || []).length, 'nenhum nome oculto na tela');
ok(res.semPasta && res.semPasta.ativo && res.semPasta.itens.some(t => /Escolher outra pasta/.test(t)) && res.semPasta.itens.some(t => /Marlon/.test(t)), 'perfil sem pasta abre o menu: ' + JSON.stringify(res.semPasta && res.semPasta.itens));
const novaPasta = res.criarNome + ' HD1TB'; // nome novo: Perfil LOCAL, com o local da pasta da conta
ok(res.criar && res.criar.ok && res.criar.criada && path.basename(res.criar.caminho) === novaPasta && fs.statSync(path.join(raiz, novaPasta)).isDirectory(), 'cria a pasta do perfil no local escolhido com o local no nome: ' + (res.criar && res.criar.caminho && path.basename(res.criar.caminho)) + (res.criar && res.criar.erro ? ' (' + res.criar.erro + ')' : ''));
ok(fs.existsSync(path.join(sub, '» Triagem')) && fs.existsSync(path.join(sub, '« Lixeira')), 'o sub-perfil ganhou a » Triagem e a « Lixeira');
ok(!fs.existsSync(PES('≈ Backup', '» Triagem')) && fs.existsSync(backup), 'a ≈ Backup não é mexida');
ok(res.criarDeNovo && res.criarDeNovo.ok && !res.criarDeNovo.criada, 'pasta que já existe é só usada, nada é apagado');
ok((res.perfisDepois || []).length === 2, 'o perfil passa a ser lido nesse local: ' + JSON.stringify(res.perfisDepois));
ok(res.criarErrado && res.criarErrado.erro, 'local que não existe é recusado');
ok(res.semPasta && res.semPasta.itens.some(t => /criar a pasta e as subpastas/.test(t)), 'o menu do perfil sem pasta oferece criar com todas as pastas');
ok(res.botaoCriar && res.botaoCriar.achou && res.botaoCriar.itens.some(t => /completar as pastas/.test(t)), 'a tela do perfil tem o botão Criar pastas com os locais: ' + JSON.stringify(res.botaoCriar));
ok(res.estrutura && res.estrutura.ok && res.estrutura.criadas > 50 && !(res.estrutura.erros || []).length, 'Criar pastas criou a árvore do perfil: ' + JSON.stringify(res.estrutura && { criadas: res.estrutura.criadas, erros: res.estrutura.erros, erro: res.estrutura.erro }));
ok(fs.existsSync(PES('Pessoal - Áudios HD1TB', 'Vozes', 'Sermões')) && fs.existsSync(PES('Pessoal - Videos HD1TB', 'Anexos', 'Receitas')) && fs.existsSync(PES('Pessoal - Imagens HD1TB', 'Wallpapers')), 'as pastas levam o nome do perfil e do local');
ok(fs.readdirSync(PES()).filter(n => /Imagens/.test(n)).length === 1 && fs.readFileSync(foto).length > 1000, 'a área que já existia foi usada, sem duplicar e sem mexer no que tinha');
ok(fs.readdirSync(PES('≈ Backup')).join() === 'perfil.json' && fs.readdirSync(PES('#Particular')).join() === 'carta.txt', 'a ≈ Backup e a pasta com # ficam como estavam');
ok(res.estruturaDeNovo && res.estruturaDeNovo.ok && res.estruturaDeNovo.criadas === 0, 'apertar de novo não cria nada');
ok(res.estruturaErrada && res.estruturaErrada.erro, 'Criar pastas num local que não existe é recusado');
ok(res.especiais && res.especiais.triagem && res.especiais.lixeira, 'a pasta do perfil ganhou a » Triagem e a « Lixeira');
const naLixeira = PES('« Lixeira', 'Pessoal - Documentos HD1TB', 'contrato.pdf');
ok(res.lixeira && res.lixeira.ok && !fs.existsSync(lixo) && fs.existsSync(naLixeira) && fs.readFileSync(naLixeira, 'utf8') === 'contrato', 'apagar levou para a « Lixeira do perfil com o caminho: ' + JSON.stringify(res.lixeira));
ok(res.lixeiraDeNovo && !res.lixeiraDeNovo.ok && fs.existsSync(naLixeira), 'o que já está na « Lixeira não sai de lá pelo Integris');
ok(res.lixeiraTriagem && !res.lixeiraTriagem.ok && fs.existsSync(PES('» Triagem')), 'a » Triagem em si não vai para a Lixeira');
ok(fs.readFileSync(foto).length > 1000 && fs.existsSync(pontoOculto) && fs.existsSync(arquivado) && fs.existsSync(ignorada), 'nada foi apagado');
ok(!(res.erros || []).length, 'sem erros na interface' + ((res.erros || []).length ? ': ' + res.erros.join(' | ') : ''));
console.log(falhas ? falhas + ' falha(s)' : 'Fumaça OK');
process.exit(falhas ? 1 : 0);
