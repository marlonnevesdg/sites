/* Assinatura ad-hoc do app do Mac (afterPack do electron-builder), 11/12/2026.
   Sem certificado da Apple o electron-builder não assina nada (identity: null), e o macOS diz que o app baixado
   "está danificado" e não abre. Assinado ad-hoc, o macOS só avisa que o desenvolvedor não foi verificado,
   e o app abre por Ajustes do Sistema › Privacidade e Segurança › Abrir mesmo assim.
   No universal, o gancho roda nos dois pedaços (…-x64-temp, …-arm64-temp) e depois no app juntado: só o juntado é assinado. */
const path = require('path');
const { execFileSync } = require('child_process');

exports.default = async function assinarMac(ctx) {
  if (ctx.electronPlatformName !== 'darwin') return;
  if (/-temp$/.test(ctx.appOutDir)) return;
  const app = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.app');
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', app], { stdio: 'inherit' });
  console.log('Assinado (ad-hoc):', app);
};
