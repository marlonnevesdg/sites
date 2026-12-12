package online.lifedev.paineis;

import android.content.Context;
import android.content.res.AssetManager;
import android.net.Uri;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Deixa o aparelho com a última versão publicada do painel: as telas (pacote), o publicado e as mídias.
 * Baixa só o que mudou e apaga as mídias que saíram. Sem internet, não faz nada (o que já tem continua valendo).
 */
final class Sincronizador {
    private Sincronizador() {}

    static final String TAG = "PAINEIS";
    private static final Object TRAVA = new Object();

    interface Ouvinte { void aoSincronizar(Resultado r); }
    static volatile WeakReference<Ouvinte> ouvinte = new WeakReference<>(null);

    static final class Resultado {
        boolean ok, mudouDados, mudouCodigo, mudouMidias, desconectado;
        String erro;
        JSONObject json() {
            JSONObject j = new JSONObject();
            try {
                j.put("ok", ok).put("mudouDados", mudouDados).put("mudouCodigo", mudouCodigo).put("mudouMidias", mudouMidias)
                    .put("desconectado", desconectado).put("erro", erro == null ? JSONObject.NULL : erro);
            } catch (Exception ignorado) { }
            return j;
        }
    }

    /** comMidias = false: só telas e dados (rápido, logo depois de parear) */
    static Resultado rodar(Context c, boolean comMidias) {
        synchronized (TRAVA) {
            Armazem a = new Armazem(c);
            Resultado r = new Resultado();
            try {
                pacote(a, r);
                if (a.pareado()) {
                    if (dados(a, r) && comMidias) midias(a, r);
                }
                if (!r.desconectado) {
                    r.ok = true;
                    a.estado("ultimaSync", System.currentTimeMillis());
                }
            } catch (Exception e) {
                r.erro = e.getMessage();
                Log.w(TAG, "sincronizar: " + e);
            }
            Ouvinte o = ouvinte.get();
            if (o != null) o.aoSincronizar(r);
            return r;
        }
    }

    /* ---------- telas ---------- */
    private static void pacote(Armazem a, Resultado r) throws Exception {
        Rede.Resposta p = Rede.pedir("GET", Config.API + "?a=pacote&tipo=" + Config.TIPO, null, null);
        if (p.status != 200) return;
        JSONObject j = new JSONObject(p.texto());
        String versao = j.optString("versao");
        JSONArray arqs = j.optJSONArray("arquivos");
        if (versao.isEmpty() || arqs == null || arqs.length() == 0) return;
        if (versao.equals(a.estado().optString("versaoPacote")) && a.pacote().isDirectory()) return;
        File novo = new File(a.ctx.getFilesDir(), "pacote-novo");
        Armazem.apagar(novo);
        AssetManager assets = a.ctx.getAssets();
        boolean mudou = !a.pacote().isDirectory();
        for (int i = 0; i < arqs.length(); i++) {
            JSONObject x = arqs.getJSONObject(i);
            String rel = x.getString("c"), h = x.optString("h");
            if (!Config.ehDoPacote(rel) || rel.contains("..")) continue;
            File destino = new File(novo, rel);
            File atual = new File(a.pacote(), rel);
            byte[] b = null;
            if (atual.isFile() && h.equals(md5(new FileInputStream(atual)))) b = lerArquivo(atual);
            else if (!a.pacote().isDirectory()) {
                try (InputStream in = assets.open("pacote/" + rel)) { byte[] da = Rede.ler(in); if (h.equals(md5(new java.io.ByteArrayInputStream(da)))) b = da; }
                catch (IOException semAsset) { /* não veio no app */ }
            }
            if (b == null) {
                Rede.Resposta f = Rede.pedir("GET", Config.BASE + Uri.encode(rel, "/"), null, null);
                if (f.status != 200) throw new IOException("tela " + rel + ": HTTP " + f.status);
                b = f.corpo;
                mudou = true;
            }
            Armazem.gravar(destino, b);
        }
        if (!mudou && contar(a.pacote()) != arqs.length()) mudou = true;
        File velho = new File(a.ctx.getFilesDir(), "pacote-velho");
        Armazem.apagar(velho);
        if (a.pacote().exists() && !a.pacote().renameTo(velho)) throw new IOException("não trocou as telas");
        if (!novo.renameTo(a.pacote())) throw new IOException("não trocou as telas");
        Armazem.apagar(velho);
        a.estado("versaoPacote", versao);
        r.mudouCodigo = mudou;
    }

    /* ---------- painel e publicado ---------- */
    private static boolean dados(Armazem a, Resultado r) throws Exception {
        Map<String, String> cab = Rede.doAparelho(a);
        Rede.Resposta i = Rede.pedir("GET", Config.API + "?a=info", cab, null);
        if (i.status == 401 || i.status == 410) { desconectar(a, r); return false; }
        if (i.status != 200) throw new IOException("info: HTTP " + i.status);
        JSONObject info = new JSONObject(i.texto());
        JSONObject e = a.estado();
        e.put("painel", info.optJSONObject("painel"));
        e.put("aparelho", info.optJSONObject("aparelho"));
        e.put("apps", info.opt("apps"));
        a.estado(e);
        String etag = e.optString("etag");
        if (!etag.isEmpty() && a.publicado().isFile()) cab.put("If-None-Match", etag);
        Rede.Resposta p = Rede.pedir("GET", Config.API + "?a=publicado", cab, null);
        if (p.status == 304) return true;
        if (p.status == 401 || p.status == 410) { desconectar(a, r); return false; }
        if (p.status == 404) return false;   // o Admin ainda não publicou este painel: fica o que já tem (se tiver)
        if (p.status != 200) throw new IOException("publicado: HTTP " + p.status);
        Armazem.gravar(a.publicado(), p.corpo);
        String nova = p.cab("ETag");
        a.estado("etag", nova == null ? "" : nova);
        r.mudouDados = true;
        return true;
    }

    private static void desconectar(Armazem a, Resultado r) {
        Log.i(TAG, "aparelho desconectado pelo Admin");
        a.limpar();
        r.desconectado = true;
    }

    /* ---------- mídias: baixa as novas, apaga as que saíram ---------- */
    private static void midias(Armazem a, Resultado r) throws Exception {
        Map<String, String> cab = Rede.doAparelho(a);
        Rede.Resposta m = Rede.pedir("GET", Config.API + "?a=midias", cab, null);
        if (m.status == 401 || m.status == 410) { desconectar(a, r); return; }
        if (m.status != 200) return;
        JSONArray l = new JSONObject(m.texto()).optJSONArray("midias");
        if (l == null) return;
        Set<String> ficam = new HashSet<>();
        int erros = 0;
        for (int i = 0; i < l.length(); i++) {
            JSONObject x = l.getJSONObject(i);
            String c = x.getString("c");
            long tam = x.optLong("tamanho", 0);
            File f = a.midia(c);
            if (f == null) continue;
            ficam.add(f.getCanonicalPath());
            if (f.isFile() && (tam <= 0 || f.length() == tam)) continue;
            try {
                Rede.baixar(Config.API + "?a=midia&c=" + Uri.encode(c), cab, f, tam);
                r.mudouMidias = true;
            } catch (IOException e) {
                erros++;
                Log.w(TAG, "mídia " + c + ": " + e.getMessage());
            }
        }
        r.mudouMidias |= apagarFora(a.midias(), ficam);
        if (erros > 0) r.erro = erros + " mídias não baixaram (tenta de novo na próxima vez)";
    }

    private static boolean apagarFora(File dir, Set<String> ficam) throws IOException {
        boolean apagou = false;
        File[] l = dir.listFiles();
        if (l == null) return false;
        for (File f : l) {
            if (f.isDirectory()) { apagou |= apagarFora(f, ficam); continue; }
            if (f.getName().endsWith(".part")) continue;   // download pela metade: continua na próxima
            if (!ficam.contains(f.getCanonicalPath())) { Armazem.apagar(f); apagou = true; }
        }
        return apagou;
    }

    /* ---------- utilidades ---------- */
    static String md5(InputStream in) throws IOException {
        try (InputStream i = in) {
            MessageDigest md = MessageDigest.getInstance("MD5");
            byte[] buf = new byte[16384];
            int n;
            while ((n = i.read(buf)) > 0) md.update(buf, 0, n);
            StringBuilder s = new StringBuilder();
            for (byte b : md.digest()) s.append(String.format("%02x", b));
            return s.toString();
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }

    static byte[] lerArquivo(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) { return Rede.ler(in); }
    }

    private static int contar(File dir) {
        File[] l = dir.listFiles();
        if (l == null) return 0;
        int n = 0;
        for (File f : l) n += f.isDirectory() ? contar(f) : 1;
        return n;
    }
}
