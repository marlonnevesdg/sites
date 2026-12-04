/* Só no Windows: volumes (letra, nome, número de série) e o atributo "oculto"/"sistema" dos arquivos,
   lidos pelo PowerShell (vem em todo Windows 10/11). No Windows o oculto não é só o nome com ponto:
   é um atributo do arquivo, então o app pergunta ao sistema antes de mostrar ou entregar qualquer coisa. */
const { execFile } = require('child_process');

const IGNORADOS = ['node_modules', 'vendor', 'build', 'dist'];

function ps(script, timeout) {
  const cabeca = '[Console]::OutputEncoding=[Text.Encoding]::UTF8;$ErrorActionPreference="SilentlyContinue";';
  const cod = Buffer.from(cabeca + script, 'utf16le').toString('base64');
  return new Promise((res) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', cod],
    { maxBuffer: 64 * 1024 * 1024, windowsHide: true, timeout: timeout || 120000 }, (err, out) => res(err && !out ? '' : String(out || ''))));
}
const aspas = (s) => "'" + String(s).replace(/'/g, "''") + "'";

/* Todos os discos com letra: C:, D: (HD externo), G: (Google Drive)… O "uuid" é o número de série do volume:
   não muda quando o Windows troca a letra do HD. */
let cacheVolumes = null;
async function volumes() {
  if (cacheVolumes && Date.now() - cacheVolumes.em < 15000) return cacheVolumes.lista;
  const txt = await ps('Get-CimInstance Win32_LogicalDisk | ForEach-Object { [pscustomobject]@{ l=$_.DeviceID; n=$_.VolumeName; fs=$_.FileSystem; cap=$_.Size; livre=$_.FreeSpace; tipo=$_.DriveType; serie=$_.VolumeSerialNumber } } | ConvertTo-Json -Compress', 30000);
  let lista = [];
  try { lista = JSON.parse(txt.trim() || '[]'); } catch (e) { lista = []; }
  if (!Array.isArray(lista)) lista = [lista];
  const sistema = (process.env.SystemDrive || 'C:').toUpperCase();
  lista = lista.filter(v => v && v.l).map(v => ({
    letra: v.l.toUpperCase(), montagem: v.l.toUpperCase() + '\\', nome: v.n || '', formato: v.fs || '', uuid: v.serie || '',
    capacidade: Number(v.cap) || 0, usado: (Number(v.cap) || 0) - (Number(v.livre) || 0), tipo: v.tipo, sistema: v.l.toUpperCase() === sistema
  }));
  cacheVolumes = { em: Date.now(), lista };
  return lista;
}

async function infoVolume(montagem) {
  const letra = String(montagem).slice(0, 2).toUpperCase();
  const v = (await volumes()).find(x => x.letra === letra);
  if (!v) return { montagem, nome: letra, uuid: '', formato: '', externo: false, capacidade: 0, usado: 0 };
  const google = /google\s*drive/i.test(v.nome);
  return {
    montagem: v.montagem, nome: v.sistema ? 'Este PC' : (v.nome || 'Disco ' + letra), uuid: v.uuid, formato: v.formato,
    externo: !v.sistema, google, capacidade: v.capacidade, usado: v.usado
  };
}

/* Itens ocultos ou de sistema dentro de uma pasta (até "profundidade" níveis). Não entra em pasta oculta,
   #Arquivados, link/junção nem nas pastas ignoradas: o que está lá dentro já fica de fora inteiro.
   Guarda por alguns segundos; o vigia das pastas apaga a memória quando algo muda. */
const cacheOcultos = new Map();
async function ocultos(raiz, profundidade) {
  const prof = profundidade == null ? 60 : profundidade;
  const k = raiz.toLowerCase() + '|' + prof;
  const c = cacheOcultos.get(k);
  if (c && Date.now() - c.em < 20000) return c.set;
  const script = '$ign=@(' + IGNORADOS.map(aspas).join(',') + ');$max=' + prof + ';' +
    'function V($d,$n){ try { foreach($i in $d.EnumerateFileSystemInfos()){ $a=[int]$i.Attributes; if($a -band 6){ $i.FullName; continue };' +
    ' if(($a -band 16) -and -not ($a -band 1024) -and $n -lt $max -and -not $i.Name.StartsWith(".") -and $i.Name -notmatch "#arquivados" -and $ign -notcontains $i.Name){ V $i ($n+1) } } } catch {} };' +
    'V ([IO.DirectoryInfo]::new(' + aspas(raiz) + ')) 0';
  const txt = await ps(script);
  const set = new Set(txt.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => s.toLowerCase()));
  cacheOcultos.set(k, { em: Date.now(), set });
  return set;
}
function esquecerOcultos() { cacheOcultos.clear(); }

/* A pasta escolhida (ou alguma pasta acima dela) é oculta ou de sistema? Ex.: C:\Users\Marlon\AppData\…
   A raiz do disco (C:\) sempre tem esses atributos no Windows, então ela não conta aqui. */
async function dentroDeOculta(abs) {
  const txt = await ps('$p=[IO.DirectoryInfo]::new(' + aspas(abs) + ');$r=$p.Root.FullName;while($p -and $p.FullName -ne $r){ if([int]$p.Attributes -band 6){ "OCULTA"; break }; $p=$p.Parent }', 30000);
  return /OCULTA/.test(txt);
}

/* Programa instalado pelo "App Paths" do Windows (Photoshop.exe, WINWORD.EXE…). */
async function acharPrograma(exe) {
  const txt = await ps('foreach($h in "HKCU:","HKLM:"){ $v=(Get-ItemProperty -LiteralPath ($h+"\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\' + exe.replace(/'/g, '') + '"))."(default)"; if($v){ $v; break } }', 20000);
  const p = txt.trim().split(/\r?\n/)[0];
  return p ? p.replace(/^"|"$/g, '') : null;
}

module.exports = { ps, volumes, infoVolume, ocultos, esquecerOcultos, dentroDeOculta, acharPrograma };
