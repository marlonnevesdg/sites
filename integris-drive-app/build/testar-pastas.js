/* Testa as pastas dos perfis com as regras de 11/12/2026 (Memor.ia: Organização das pastas e Regras dos nomes):
   Integris Drive LOCAL › Conta - LOCAL › Perfil LOCAL › Perfil - Área LOCAL, nome resumido (sigla), sub-perfis
   em Perfil - Subs LOCAL › Perfis, e a pasta antiga (só o nome do perfil) continuando a valer.
   node build/testar-pastas.js */
const fs = require('fs');
const path = require('path');
const os = require('os');
const P = require('../motor/pastas');

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'integris-pastas-'));
const pasta = (p) => fs.mkdirSync(path.join(base, p), { recursive: true });
const arq = (p) => { pasta(path.dirname(p)); fs.writeFileSync(path.join(base, p), 'x'); };
const DRIVE = 'HD/Integris Drive HD1TB';
const CONTA = DRIVE + '/Marlon - HD1TB';
arq(CONTA + '/Pessoal HD1TB/Pessoal - Imagens HD1TB/foto.jpg');
pasta(CONTA + '/Pessoal HD1TB/Pessoal - Subs HD1TB/Perfis/Viagem HD1TB');
pasta(CONTA + '/Pessoal HD1TB/Pessoal - Subs HD1TB/Perfis/#Rascunho');
pasta(CONTA + '/CNR HD1TB');
pasta(CONTA + '/Liven');                       // pasta antiga, sem local
pasta(CONTA + '/Herdade');                     // antiga...
pasta(CONTA + '/Herdade HD1TB');               // ...e a nova: vale a nova
pasta(CONTA + '/#Particular');
pasta(DRIVE + '/Debora - HD1TB/Pessoal HD1TB'); // outra conta no mesmo disco
pasta('HD2/Marlon');                           // pasta de usuário antiga, sem local no nome

const dados = {
  usuarios: [{ id: 'marlon', nome: 'Marlon Bruno', titular: true, perfis: [
    { id: 'pessoal', nome: 'Pessoal' }, { id: 'cnr', nome: 'Crescer Na Real', sigla: 'CNR' },
    { id: 'liven', nome: 'Liven' }, { id: 'herdade', nome: 'Herdade' }, { id: 'prolife', nome: 'ProLife' }] }],
  vinculos: [
    { id: 'v1', caminho: path.join(base, CONTA), usuario: 'marlon', perfil: '*', perfis: ['pessoal', 'cnr', 'liven', 'herdade'] },
    { id: 'v2', caminho: path.join(base, 'HD2/Marlon'), usuario: 'marlon', perfil: '*', perfis: [] }
  ]
};

let falhas = 0;
const ok = (c, msg, extra) => { console.log((c ? '✓ ' : '✗ ') + msg + (c || extra === undefined ? '' : '  → ' + JSON.stringify(extra))); if (!c) falhas++; };

const lista = P.pastasDosPerfis(dados);
const de = (id) => lista.find(x => x.perfil === id) || {};
ok(de('pessoal').raizPerfil === 'Pessoal HD1TB' && de('pessoal').local === 'HD1TB', 'Pessoal HD1TB é a pasta do perfil Pessoal, local HD1TB', de('pessoal'));
ok(de('cnr').raizPerfil === 'CNR HD1TB', 'CNR HD1TB é o perfil Crescer Na Real (nome resumido)', de('cnr'));
ok(de('liven').raizPerfil === 'Liven' && de('liven').local === 'HD1TB', 'pasta antiga Liven continua valendo; o local vem da pasta da conta', de('liven'));
ok(de('herdade').raizPerfil === 'Herdade HD1TB', 'com a antiga e a nova, vale a nova', de('herdade'));
ok(!lista.some(x => x.abs.includes('Debora')), 'a pasta de outra conta não entra');
ok(lista.length === 4, 'só os perfis marcados', lista.map(x => x.raizPerfil));

const subs = P.subperfis(lista, dados);
ok(subs.length === 1 && subs[0].perfil === 'pessoal' && path.basename(subs[0].abs) === 'Viagem HD1TB', 'sub-perfil em Pessoal - Subs HD1TB › Perfis', subs.map(s => s.abs));

const criadas = P.garantirPastasEspeciais(lista.concat(subs));
const tem = (p) => fs.existsSync(path.join(base, p));
ok(tem(CONTA + '/Pessoal HD1TB/» Triagem') && tem(CONTA + '/Pessoal HD1TB/« Lixeira'), '» Triagem e « Lixeira na pasta do perfil');
ok(tem(CONTA + '/Pessoal HD1TB/Pessoal - Subs HD1TB/Perfis/Viagem HD1TB/» Triagem') && tem(CONTA + '/Pessoal HD1TB/Pessoal - Subs HD1TB/Perfis/Viagem HD1TB/« Lixeira'), '» Triagem e « Lixeira também no sub-perfil');
ok(!tem(CONTA + '/Pessoal HD1TB/≈ Backup'), 'a ≈ Backup não é criada (só no primeiro backup do DEV)');
ok(!tem(CONTA + '/Pessoal HD1TB/Pessoal - Subs HD1TB/Perfis/#Rascunho/» Triagem'), 'pasta com # não vira sub-perfil');
ok(P.garantirPastasEspeciais(lista.concat(subs)).length === 0 && criadas.length === 10, 'cria uma vez só', criadas.length);

const arquivoSub = path.join(base, CONTA, 'Pessoal HD1TB/Pessoal - Subs HD1TB/Perfis/Viagem HD1TB/mapa.pdf');
ok(P.perfilDoArquivo(arquivoSub, lista.concat(subs)).abs.endsWith('Viagem HD1TB'), 'arquivo do sub-perfil vai para a « Lixeira do sub-perfil');
ok(P.perfilDoArquivo(path.join(base, CONTA, 'Pessoal HD1TB/Pessoal - Imagens HD1TB/foto.jpg'), lista.concat(subs)).perfil === 'pessoal', 'arquivo do perfil é do perfil');

// pasta do Integris Drive escolhida: usa (ou cria) a pasta da conta
const c1 = P.contaNoDrive(path.join(base, DRIVE), { nome: 'Marlon Bruno' });
ok(c1 && c1.existe && path.basename(c1.abs) === 'Marlon - HD1TB', 'na pasta Integris Drive HD1TB, acha a conta pelo primeiro nome', c1);
const c2 = P.contaNoDrive(path.join(base, DRIVE), { nome: 'Débora' });
ok(c2 && c2.existe && path.basename(c2.abs) === 'Debora - HD1TB', 'acha a conta sem acento', c2);
const c3 = P.contaNoDrive(path.join(base, DRIVE), { nome: 'Matteo' });
ok(c3 && !c3.existe && path.basename(c3.abs) === 'Matteo - HD1TB', 'conta que ainda não tem pasta: o nome novo é Nome - LOCAL', c3);
ok(P.contaNoDrive(path.join(base, CONTA), { nome: 'Marlon' }) === null, 'outra pasta não é a do Integris Drive');

// perfil sem pasta: o nome novo leva o local
ok(P.nomeNovaPastaPerfil(path.join(base, CONTA), { nome: 'ProLife' }, 'HD5TB') === 'ProLife HD1TB', 'pasta nova de perfil numa conta HD1TB: ProLife HD1TB');
ok(P.nomeNovaPastaPerfil(path.join(base, 'HD2/Marlon'), { nome: 'Crescer Na Real', sigla: 'CNR' }, 'HD5TB') === 'CNR HD5TB', 'sem local na pasta, vale o nome do disco; com sigla, a sigla');
ok(P.acharPastaDoPerfil(path.join(base, CONTA), { nome: 'Herdade' }).nome === 'Herdade HD1TB', 'acharPastaDoPerfil prefere a nova');

fs.rmSync(base, { recursive: true, force: true });
console.log(falhas ? '\n' + falhas + ' falharam' : '\nTudo certo');
process.exit(falhas ? 1 : 0);
