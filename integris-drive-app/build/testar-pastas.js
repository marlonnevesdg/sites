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

// botão "Criar pastas": a árvore da Organização Exemplo, com o nome do perfil e do local, sem duplicar nada
const PES = CONTA + '/Pessoal HD1TB';
const contar = (a) => Object.keys(a).reduce((t, k) => t + 1 + contar(a[k]), 0);
const e1 = P.criarEstrutura(path.join(base, PES), { nome: 'Pessoal' }, 'HD1TB');
ok(e1 && Array.isArray(e1.criadas) && e1.criadas.length > 50 && !e1.erros.length, 'cria a árvore inteira do perfil', e1 && { n: e1.criadas.length, erros: e1.erros });
ok(tem(PES + '/Pessoal - Áudios HD1TB/Vozes/Sermões') && tem(PES + '/Pessoal - Anotações HD1TB/Receitas/Doces') && tem(PES + '/Pessoal - Gráficos HD1TB/Design/VideoDesign'), 'subpastas com o nome do perfil e do local na área');
ok(tem(PES + '/Pessoal - Videos HD1TB/Anexos/Receitas') && tem(PES + '/Pessoal - Subs HD1TB/Perfis') && tem(PES + '/Pessoal - IA HD1TB/Skills'), 'Videos (sem acento), Subs › Perfis e IA › Skills');
ok(tem(PES + '/Pessoal - Imagens HD1TB/Wallpapers') && fs.existsSync(path.join(base, PES, 'Pessoal - Imagens HD1TB/foto.jpg')), 'usa a pasta de área que já existe e não mexe no que está dentro');
ok(fs.readdirSync(path.join(base, PES)).filter(n => /Imagens/.test(n)).length === 1, 'não duplica a área', fs.readdirSync(path.join(base, PES)));
ok(tem(PES + '/Pessoal - Gráficos HD1TB/Aplicativos') && !tem(PES + '/Pessoal - Gráficos HD1TB/Aplicativos/Photoshop') && tem(PES + '/Pessoal - Desenvolvedor HD1TB') && !tem(PES + '/Pessoal - Desenvolvedor HD1TB/Plataformas'), 'não cria as sugestões (Photoshop, Plataformas…)');
ok(!tem(PES + '/≈ Backup') && fs.readdirSync(path.join(base, PES, 'Pessoal - Financeiro HD1TB')).length === 0 && fs.readdirSync(path.join(base, PES, 'Pessoal - Saúde HD1TB')).length === 0, 'sem ≈ Backup e sem os exemplos (ano, pessoa)');
ok(fs.existsSync(path.join(base, PES, 'Pessoal - Subs HD1TB/Perfis/Viagem HD1TB')), 'os sub-perfis que já existem ficam como estão');
ok(P.criarEstrutura(path.join(base, PES), { nome: 'Pessoal' }, 'HD1TB').criadas.length === 0, 'apertar de novo não cria nada');
const e2 = P.criarEstrutura(path.join(base, CONTA, 'CNR HD1TB'), { nome: 'Crescer Na Real', sigla: 'CNR' }, 'HD1TB');
ok(tem(CONTA + '/CNR HD1TB/CNR - Anotações HD1TB/Diário') && tem(CONTA + '/CNR HD1TB/» Triagem') && tem(CONTA + '/CNR HD1TB/« Lixeira') && e2.criadas.length === contar(P.ESTRUTURA), 'com sigla, os nomes usam a sigla; » Triagem e « Lixeira também', e2.criadas.length);
pasta(CONTA + '/Liven/Vídeos');
pasta(CONTA + '/Liven/Imagens');
fs.writeFileSync(path.join(base, CONTA, 'Liven/Links'), 'arquivo com nome de pasta');
const e3 = P.criarEstrutura(path.join(base, CONTA, 'Liven'), { nome: 'Liven' }, 'HD1TB');
ok(tem(CONTA + '/Liven/Vídeos/Aulas') && !tem(CONTA + '/Liven/Liven - Videos HD1TB') && tem(CONTA + '/Liven/Imagens/Prints') && !tem(CONTA + '/Liven/Liven - Imagens HD1TB'), 'pasta de área antiga (Vídeos, Imagens) continua valendo e recebe as subpastas');
ok(e3.erros.length === 1 && /Links/.test(e3.erros[0]) && tem(CONTA + '/Liven/Liven - Anotações HD1TB'), 'um arquivo com o nome da pasta vira aviso e o resto é criado', e3.erros);
const e4 = P.criarEstrutura(path.join(base, 'HD2/Marlon/ProLife'), { nome: 'ProLife' }, '');
ok(e4.erros.length === 1 && !fs.existsSync(path.join(base, 'HD2/Marlon/ProLife')), 'a pasta do perfil precisa existir: não cria fora dela', e4.erros);

fs.rmSync(base, { recursive: true, force: true });
console.log(falhas ? '\n' + falhas + ' falharam' : '\nTudo certo');
process.exit(falhas ? 1 : 0);
