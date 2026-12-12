package online.lifedev.paineis;

import android.content.Intent;
import android.os.Build;
import android.util.Log;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * window.PaineisNativo: o que a página do aparelho pede ao app.
 * Pedidos ao servidor voltam por window.PaineisNativoResposta(id, status, texto), sem o token (ele fica só no app).
 */
final class Ponte {
    private final MainActivity tela;
    private final Armazem a;
    private static final ExecutorService FILA = Executors.newFixedThreadPool(2);

    Ponte(MainActivity t) {
        tela = t;
        a = new Armazem(t);
    }

    /** o que a página precisa saber do app (também em api/aparelho.php?a=info, respondido pelo ServidorLocal) */
    static JSONObject info(Armazem a) {
        JSONObject j = new JSONObject();
        try {
            JSONObject e = a.estado();
            j.put("nativo", true).put("app", Config.APP).put("tipo", Config.TIPO)
                .put("versaoApp", BuildConfig.VERSION_NAME).put("codigoApp", BuildConfig.VERSION_CODE)
                .put("pareado", a.pareado()).put("temDados", a.publicado().isFile())
                .put("painel", e.opt("painel")).put("aparelho", e.opt("aparelho"))
                .put("ultimaSync", e.optLong("ultimaSync", 0)).put("atualizacao", e.opt("atualizacao"))
                .put("android", Build.VERSION.RELEASE).put("modelo", Build.MANUFACTURER + " " + Build.MODEL)
                .put("online", Rede.online(a.ctx));
        } catch (Exception ignorado) { }
        return j;
    }

    @JavascriptInterface
    public String info() { return info(a).toString(); }

    /** acao: pedir | esperar | parear | sair | sincronizar */
    @JavascriptInterface
    public void chamar(final String id, final String acao, final String corpo) {
        FILA.execute(() -> {
            int st;
            String texto;
            try {
                Rede.Resposta r = executar(acao, corpo == null || corpo.isEmpty() ? "{}" : corpo);
                st = r.status;
                texto = r.texto();
            } catch (Exception e) {
                Log.w(Sincronizador.TAG, "ponte " + acao + ": " + e);
                st = 0;
                texto = "{\"erro\":\"sem internet\"}";
            }
            tela.responder(id, st, texto);
        });
    }

    private Rede.Resposta executar(String acao, String corpo) throws Exception {
        switch (acao) {
            case "pedir": case "esperar": case "parear": {
                JSONObject c = new JSONObject(corpo);
                c.put("app", Config.APP).put("versao", BuildConfig.VERSION_NAME).put("tipo", Config.TIPO)
                    .put("modelo", Build.MANUFACTURER + " " + Build.MODEL).put("android", Build.VERSION.RELEASE);
                if (!c.has("nome")) c.put("nome", nomeDoAparelho());
                Rede.Resposta r = Rede.pedir("POST", Config.API + "?a=" + acao, Rede.doAparelho(a), c.toString().getBytes("UTF-8"));
                if (r.status == 200) {
                    JSONObject j = new JSONObject(r.texto());
                    String token = j.optString("token", "");
                    if (!token.isEmpty()) {
                        a.limpar();
                        a.token(token);
                        j.remove("token");
                        JSONObject e = a.estado();
                        e.put("painel", j.opt("painel")).put("aparelho", j.opt("aparelho"));
                        a.estado(e);
                        Sincronizador.Resultado s = Sincronizador.rodar(tela, false);   // telas e dados agora; mídias em seguida
                        j.put("sincronizado", s.json());
                        tela.evento("pareado", new JSONObject().put("painel", j.opt("painel")));
                        SyncWorker.agendar(tela);
                        tela.sincronizarDepois(true);
                    }
                    r.corpo = j.toString().getBytes("UTF-8");
                }
                return r;
            }
            case "sair": {
                if (a.pareado()) {
                    try { Rede.pedir("POST", Config.API + "?a=sair", Rede.doAparelho(a), "{}".getBytes()); } catch (Exception semInternet) { /* some daqui mesmo assim */ }
                }
                a.limpar();
                SyncWorker.cancelar(tela);
                return ok("{\"ok\":true}");
            }
            case "sincronizar": {
                Sincronizador.Resultado s = Sincronizador.rodar(tela, true);
                return ok(s.json().toString());
            }
            default:
                Rede.Resposta r = new Rede.Resposta();
                r.status = 400;
                r.corpo = "{\"erro\":\"ação desconhecida\"}".getBytes();
                return r;
        }
    }

    private static Rede.Resposta ok(String texto) {
        Rede.Resposta r = new Rede.Resposta();
        r.status = 200;
        r.corpo = texto.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        return r;
    }

    private String nomeDoAparelho() {
        String n = null;
        try { n = android.provider.Settings.Global.getString(tela.getContentResolver(), "device_name"); } catch (Exception ignorado) { }
        if (n == null || n.isEmpty()) n = Build.MODEL;
        return n;
    }

    @JavascriptInterface
    public void sincronizar() { tela.sincronizarDepois(true); }

    @JavascriptInterface
    public void ajustes() { tela.runOnUiThread(() -> tela.startActivity(new Intent(tela, AjustesActivity.class))); }

    @JavascriptInterface
    public void atualizarApp() { FILA.execute(() -> Atualizador.procurar(tela, true)); }

    @JavascriptInterface
    public void log(String txt) { Log.i(Sincronizador.TAG, "página: " + txt); }

    @JavascriptInterface
    public void sairDoApp() { tela.runOnUiThread(tela::finish); }

    static Map<String, String> vazio() { return new java.util.HashMap<>(); }
}
