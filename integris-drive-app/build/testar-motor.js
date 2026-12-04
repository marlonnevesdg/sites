/* Testa a leitura real das pastas numa árvore de exemplo (roda no Linux também; diskutil só existe no Mac).
   node build/testar-motor.js [saida.json] */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { Config } = require('../motor/config');
const { montar } = require('../motor/snapshot');
const disco = require('../motor/disco');

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'integris-'));
const arq = (p, conteudo) => { fs.mkdirSync(path.dirname(path.join(base, p)), { recursive: true }); fs.writeFileSync(path.join(base, p), conteudo || 'x'); };
const midia = path.join(__dirname, '..', '..', 'integris-agente', 'midia');
const copia = (de, p) => { fs.mkdirSync(path.dirname(path.join(base, p)), { recursive: true }); fs.copyFileSync(path.join(midia, de), path.join(base, p)); };
copia('foto-1043.jpg', 'HD/Marlon/Pessoal/Imagens/Lembranças/Praia.jpg');
copia('foto-1015.jpg', 'HD/Marlon/Pessoal/Imagens/Estoque/Rio.jpg');
arq('HD/Marlon/Pessoal/Documentos/Contrato.pdf');
arq('HD/Marlon/Pessoal/.segredo/senhas.txt', 'NUNCA');
arq('HD/Marlon/Pessoal/#Arquivados/antigo.jpg', 'NUNCA');
arq('HD/Marlon/Pessoal/.DS_Store', 'NUNCA');
arq('HD/Marlon/Design/Projetos/2025.04.23 Casamento Ana/capa.jpg');
arq('HD/Marlon/Design/Desenvolvedor/site/package.json', '{}');
arq('HD/Marlon/Design/Desenvolvedor/site/node_modules/x/index.js');
arq('HD/Marlon/Herdade/Documentos/a.pdf');
arq('HD/Marlon/Solta/coisa.txt');
arq('HD/Marlon/arquivo-solto.txt');
// link para fora (no Windows, junção para C:\\Windows, que não precisa de administrador)
if (process.platform === 'win32') fs.symlinkSync(process.env.SystemRoot || 'C:\\Windows', path.join(base, 'HD/Marlon/Pessoal/link-etc'), 'junction');
else fs.symlinkSync('/etc', path.join(base, 'HD/Marlon/Pessoal/link-etc'));
arq('home/Downloads/nota.pdf'); arq('home/Downloads/.escondido');

const cfgDir = path.join(base, 'cfg');
const config = new Config(cfgDir);
config.dados.vinculos.push({ id: 'v1', caminho: path.join(base, 'HD/Marlon'), usuario: 'marlon', perfil: '*', perfis: ['pessoal', 'design'] });
config.salvar();

let falhas = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) falhas++; };
(async () => {
  const snap = await montar({ config, nomeMaquina: 'Hackintosh', urlArquivo: (a) => 'integris://arquivo/?p=' + encodeURIComponent(a), urlPrevia: (a) => 'integris://previa/?p=' + encodeURIComponent(a), home: path.join(base, 'home') });
  const txt = JSON.stringify(snap);
  ok(!txt.includes('senhas.txt') && !txt.includes('.segredo') && !txt.includes('.DS_Store'), 'pasta oculta: nem o nome vai para a interface');
  ok(!txt.includes('antigo.jpg') && !txt.includes('#Arquivados'), '#Arquivados: nem o nome vai para a interface');
  ok(!txt.includes('index.js'), 'node_modules não é lido');
  ok(!txt.includes('link-etc') && !txt.includes('passwd'), 'link simbólico não é seguido');
  ok(!txt.includes('.escondido'), 'oculto em Downloads não aparece');
  ok(txt.includes('Praia.jpg') && txt.includes('Contrato.pdf'), 'arquivos dos perfis aparecem');
  const raiz = snap.fontesDeArquivos[0].raiz.filhos[0];
  const dev = JSON.stringify(raiz).includes('"dev":true');
  ok(dev, 'pacote DEV vira item único');
  const permitidos = [path.join(base, 'HD/Marlon')];
  ok(disco.caminhoPermitido(path.join(base, 'HD/Marlon/Pessoal/Imagens/Estoque/Rio.jpg'), permitidos), 'servidor entrega arquivo do perfil');
  ok(!disco.caminhoPermitido(path.join(base, 'HD/Marlon/Pessoal/.segredo/senhas.txt'), permitidos), 'servidor recusa arquivo oculto');
  ok(!disco.caminhoPermitido(path.join(base, 'HD/Marlon/Pessoal/#Arquivados/antigo.jpg'), permitidos), 'servidor recusa #Arquivados');
  ok(!disco.caminhoPermitido(path.join(base, 'HD/Marlon/Pessoal/link-etc/passwd'), permitidos), 'servidor recusa link para fora');
  ok(!disco.caminhoPermitido(path.join(base, 'HD/Marlon/../../cfg/config.json'), permitidos), 'servidor recusa ../');
  ok(!disco.caminhoPermitido('/etc/passwd', permitidos), 'servidor recusa fora das pastas');
  // pasta que não pode ser escolhida: o disco inteiro, a pasta pessoal e as do sistema
  const raizDisco = path.parse(base).root;
  ok(!!disco.pastaProibida(raizDisco, os.homedir()), 'não deixa escolher o disco inteiro (' + raizDisco + ')');
  ok(!!disco.pastaProibida(os.homedir(), os.homedir()), 'não deixa escolher a pasta pessoal inteira');
  ok(!disco.pastaProibida(process.platform === 'win32' ? 'D:\\HD 5TB\\Marlon' : '/Volumes/HD 5TB/Marlon', os.homedir()), 'deixa escolher uma pasta dentro do disco');
  if (process.platform !== 'win32') ok(!!disco.pastaProibida('/Volumes/HD 5TB', os.homedir()), 'não deixa escolher o HD externo inteiro');
  // lista do que foi mostrado: o servidor do Windows só entrega o que está nela
  const vistos = new Set();
  disco.lerArvore(path.join(base, 'HD/Marlon'), { urlArquivo: String, urlPrevia: String, vistos });
  arq('HD/Marlon/Pessoal/Imagens/novo-depois.jpg');
  ok(disco.caminhoPermitido(path.join(base, 'HD/Marlon/Pessoal/Imagens/Estoque/Rio.jpg'), permitidos, vistos), 'com a lista: entrega o que foi mostrado');
  ok(!disco.caminhoPermitido(path.join(base, 'HD/Marlon/Pessoal/Imagens/novo-depois.jpg'), permitidos, vistos), 'com a lista: recusa o que ainda não foi lido');
  ok(![...vistos].some(v => /senhas|#arquivados|ds_store|index\.js/i.test(v)), 'lista não tem oculto, #Arquivados nem node_modules');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(snap, null, 1));
  console.log(falhas ? falhas + ' falha(s)' : 'Motor OK');
  process.exit(falhas ? 1 : 0);
})();
