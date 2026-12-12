package online.lifedev.paineis;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** O que fica guardado no aparelho: o token (só aqui, nunca na página), as telas, o publicado e as mídias. */
final class Armazem {
    final Context ctx;
    final SharedPreferences p;

    Armazem(Context c) {
        ctx = c.getApplicationContext();
        p = ctx.getSharedPreferences("paineis", Context.MODE_PRIVATE);
    }

    String token() { return p.getString("token", null); }
    boolean pareado() { return token() != null; }
    void token(String t) { p.edit().putString("token", t).apply(); }

    File pacote() { return new File(ctx.getFilesDir(), "pacote"); }
    File dados() { return new File(ctx.getFilesDir(), "dados"); }
    File publicado() { return new File(dados(), "publicado.json"); }
    File midias() { return new File(ctx.getFilesDir(), "midias"); }
    File cacheWeb() { return new File(ctx.getCacheDir(), "web"); }

    /** arquivo de uma mídia (lembrancas/x.jpg): nunca fora da pasta das mídias */
    File midia(String c) {
        if (c == null || c.contains("..") || c.startsWith("/") || c.contains("\\")) return null;
        return new File(midias(), c);
    }

    JSONObject estado() {
        try { return new JSONObject(p.getString("estado", "{}")); } catch (Exception e) { return new JSONObject(); }
    }
    void estado(JSONObject e) { p.edit().putString("estado", e.toString()).apply(); }
    void estado(String k, Object v) {
        JSONObject e = estado();
        try { e.put(k, v); } catch (Exception ignorado) { }
        estado(e);
    }

    boolean abrirAoLigar() { return p.getBoolean("abrirAoLigar", ctx.getResources().getBoolean(R.bool.abrir_ao_ligar_padrao)); }
    boolean telaLigada() { return p.getBoolean("telaLigada", Config.EH_TV); }
    boolean notificar() { return p.getBoolean("notificar", !Config.EH_TV); }

    /** desconectado: some o token, os dados e as mídias (o aparelho pode estar num lugar de uso comum) */
    void limpar() {
        p.edit().remove("token").remove("estado").apply();
        apagar(dados());
        apagar(midias());
    }

    static void apagar(File f) {
        if (f == null || !f.exists()) return;
        File[] l = f.listFiles();
        if (l != null) for (File x : l) apagar(x);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    static void gravar(File f, byte[] b) throws IOException {
        File dir = f.getParentFile();
        if (dir != null && !dir.exists() && !dir.mkdirs()) throw new IOException("sem pasta " + dir);
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(b); }
        if (!tmp.renameTo(f)) { apagar(f); if (!tmp.renameTo(f)) throw new IOException("não gravou " + f); }
    }
}
