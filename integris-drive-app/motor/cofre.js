/* Onde a sessão do Integris fica guardada no computador (12/12/2026).
   - Windows: cifrada pelo sistema (DPAPI, via safeStorage do Electron).
   - Mac: NÃO usa o Chaveiro. O app do Mac tem assinatura ad-hoc (sem certificado da Apple) e o
     Chaveiro pede permissão a cada versão nova; enquanto espera, o safeStorage para o app inteiro
     (foi o que travou o app no Mac). A sessão fica num arquivo que só o usuário lê (permissão 600).
   - log(texto): opcional, para o teste de fumaça mostrar cada acesso. */
function criarCofre({ plataforma, safeStorage, log }) {
  const anota = log || (() => {});
  if (plataforma === 'darwin') {
    return {
      disponivel: () => true,
      cifrar: (t) => Buffer.from(String(t), 'utf8'),
      decifrar: (b) => Buffer.from(b).toString('utf8')
    };
  }
  return {
    disponivel: () => { anota('disponivel?'); const d = safeStorage.isEncryptionAvailable(); anota('disponivel = ' + d); return d; },
    cifrar: (t) => { anota('cifrar'); const b = safeStorage.encryptString(t); anota('cifrou'); return b; },
    decifrar: (b) => { anota('decifrar'); const t = safeStorage.decryptString(b); anota('decifrou'); return t; }
  };
}

module.exports = { criarCofre };
