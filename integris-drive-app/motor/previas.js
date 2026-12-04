/* Miniaturas: no macOS pelo Quick Look (qlmanage); no Windows pelas miniaturas do próprio Windows
   (as mesmas do Explorador de Arquivos). Fotos, vídeos, PDF, PSD, AI, documentos.
   Ficam em cache na pasta de configuração do app, em previas/ */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

class Previas {
  constructor(pasta) {
    this.pasta = pasta;
    fs.mkdirSync(pasta, { recursive: true });
    this.emAndamento = new Map();
    this.fila = 0;
  }
  chave(abs, tamanho) {
    let st; try { st = fs.statSync(abs); } catch (e) { return null; }
    return crypto.createHash('sha1').update(abs + '|' + st.mtimeMs + '|' + st.size + '|' + tamanho).digest('hex');
  }
  /* Devolve o caminho de um PNG com a miniatura (gera se ainda não existir). */
  gerar(abs, tamanho) {
    tamanho = tamanho || 400;
    const k = this.chave(abs, tamanho);
    if (!k) return Promise.resolve(null);
    const destino = path.join(this.pasta, k + '.png');
    if (fs.existsSync(destino)) return Promise.resolve(destino);
    if (this.emAndamento.has(k)) return this.emAndamento.get(k);
    if (process.platform === 'win32') {
      const p = (async () => {
        try {
          const { nativeImage } = require('electron');
          const img = await nativeImage.createThumbnailFromPath(abs, { width: tamanho, height: tamanho });
          if (img.isEmpty()) return null;
          fs.writeFileSync(destino, img.toPNG());
          return destino;
        } catch (e) { return null; } finally { this.emAndamento.delete(k); }
      })();
      this.emAndamento.set(k, p);
      return p;
    }
    const tmp = path.join(this.pasta, 'tmp-' + k);
    const p = new Promise((res) => {
      fs.mkdirSync(tmp, { recursive: true });
      execFile('qlmanage', ['-t', '-s', String(tamanho), '-o', tmp, abs], { timeout: 30000 }, () => {
        let gerado = null;
        try { gerado = fs.readdirSync(tmp).find(f => f.endsWith('.png')); } catch (e) { /* nada */ }
        if (gerado) { try { fs.renameSync(path.join(tmp, gerado), destino); } catch (e) { gerado = null; } }
        try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* nada */ }
        this.emAndamento.delete(k);
        res(gerado ? destino : null);
      });
    });
    this.emAndamento.set(k, p);
    return p;
  }
}

module.exports = { Previas };
