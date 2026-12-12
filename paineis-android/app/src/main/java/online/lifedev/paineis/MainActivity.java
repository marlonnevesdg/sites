package online.lifedev.paineis;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONObject;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A tela do painel: um WebView que abre as telas guardadas no aparelho. */
public final class MainActivity extends Activity implements Sincronizador.Ouvinte {
    private WebView web;
    private Armazem a;
    private final Handler h = new Handler(Looper.getMainLooper());
    private long ultimoVoltar = 0;
    private boolean aberta = false;
    private static final long DE_TEMPOS_EM_TEMPOS = 5 * 60 * 1000L;   // com o app aberto, confere a cada 5 min

    private final Runnable conferir = new Runnable() {
        @Override public void run() {
            sincronizarDepois(true);
            h.postDelayed(this, DE_TEMPOS_EM_TEMPOS);
        }
    };

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        a = new Armazem(this);
        Avisos.canais(this);
        telaCheia();
        int versao = versaoWebView();
        if (versao > 0 && versao < Config.WEBVIEW_MINIMO && !a.p.getBoolean("ignorarWebView", false)) {
            avisoWebView(versao);
            return;
        }
        abrir();
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void abrir() {
        try {
            web = new WebView(this);
        } catch (Exception semWebView) {
            mensagem(getString(R.string.sem_webview), null, null);
            return;
        }
        web.setBackgroundColor(Color.parseColor("#0e1118"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " PaineisApp/" + BuildConfig.VERSION_NAME + " (" + Config.TIPO + ")");
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        web.setWebViewClient(new ServidorLocal(this));
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i(Sincronizador.TAG, "console: " + m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        web.addJavascriptInterface(new Ponte(this), "PaineisNativo");
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        web.requestFocus();
        Sincronizador.ouvinte = new java.lang.ref.WeakReference<>(this);
        web.loadUrl(Config.PAGINA);
        if (a.pareado()) SyncWorker.agendar(this);
        if (BuildConfig.DEBUG) pareamentoDeTeste(getIntent());
        new Thread(() -> Atualizador.procurar(this, false)).start();
    }

    /* ---------- tela cheia, tela ligada ---------- */
    private void telaCheia() {
        if (a.telaLigada()) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Config.EH_TV) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean foco) {
        super.onWindowFocusChanged(foco);
        if (foco) telaCheia();
    }

    @Override
    protected void onResume() {
        super.onResume();
        aberta = true;
        telaCheia();
        if (web != null) {
            web.onResume();
            evento("voltou", new JSONObject());
            h.removeCallbacks(conferir);
            h.postDelayed(conferir, 3000);
        }
    }

    @Override
    protected void onPause() {
        aberta = false;
        h.removeCallbacks(conferir);
        if (web != null && !Config.EH_TV) web.onPause();   // na TV o painel continua rodando (vídeo, relógio)
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        h.removeCallbacksAndMessages(null);
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (BuildConfig.DEBUG) pareamentoDeTeste(i);
    }

    /* ---------- sincronizar ---------- */
    void sincronizarDepois(boolean comMidias) {
        new Thread(() -> Sincronizador.rodar(this, comMidias), "paineis-sync").start();
    }

    @Override
    public void aoSincronizar(Sincronizador.Resultado r) {
        runOnUiThread(() -> {
            if (web == null) return;
            if (r.desconectado) { SyncWorker.cancelar(this); web.loadUrl(Config.PAGINA); return; }
            if (r.mudouCodigo && a.estado().optLong("ultimaSync", 0) > 0) { web.reload(); return; }
            evento("sincronizado", r.json());
        });
    }

    void responder(String id, int status, String texto) {
        runOnUiThread(() -> {
            if (web == null) return;
            web.evaluateJavascript("window.PaineisNativoResposta&&window.PaineisNativoResposta(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(texto) + ")", null);
        });
    }

    void evento(String tipo, JSONObject dados) {
        runOnUiThread(() -> {
            if (web == null) return;
            web.evaluateJavascript("window.PaineisEvento&&window.PaineisEvento(" + JSONObject.quote(tipo) + "," + dados + ")", null);
        });
    }

    void paginaComecou() { }

    void paginaAbriu() { Log.i(Sincronizador.TAG, "página aberta"); }

    void recomecar() {
        runOnUiThread(this::recreate);
    }

    /* ---------- controle remoto ---------- */
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getAction() == KeyEvent.ACTION_UP && (e.getKeyCode() == KeyEvent.KEYCODE_MENU || e.getKeyCode() == KeyEvent.KEYCODE_SETTINGS)) {
            startActivity(new Intent(this, AjustesActivity.class));
            return true;
        }
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (e.getAction() == KeyEvent.ACTION_UP) voltar();
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    /** a página fecha o que estiver aberto (tela cheia, ajustes); se não tinha nada, sai (na TV, apertando duas vezes) */
    private void voltar() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("(function(){try{return !!(window.PaineisVoltar&&window.PaineisVoltar())}catch(e){return false}})()", res -> {
            if ("true".equals(res)) return;
            long agora = System.currentTimeMillis();
            if (!Config.EH_TV || agora - ultimoVoltar < 2500) { finish(); return; }
            ultimoVoltar = agora;
            Toast.makeText(this, R.string.voltar_de_novo, Toast.LENGTH_SHORT).show();
        });
    }

    /* ---------- WebView velho ---------- */
    private static int versaoWebView() {
        try {
            String ua = WebSettings.getDefaultUserAgent(null);
            Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(ua == null ? "" : ua);
            return m.find() ? Integer.parseInt(m.group(1)) : 0;
        } catch (Exception e) {
            return 0;
        }
    }

    private void avisoWebView(int versao) {
        mensagem(getString(R.string.webview_velho, versao, Config.WEBVIEW_MINIMO), getString(R.string.continuar), () -> {
            a.p.edit().putBoolean("ignorarWebView", true).apply();
            abrir();
        });
    }

    private void mensagem(String texto, String botao, Runnable acao) {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setPadding(64, 64, 64, 64);
        l.setBackgroundColor(Color.parseColor("#0e1118"));
        TextView t = new TextView(this);
        t.setText(texto);
        t.setTextColor(Color.WHITE);
        t.setTextSize(20);
        t.setGravity(Gravity.CENTER);
        l.addView(t);
        if (botao != null) {
            Button b = new Button(this);
            b.setText(botao);
            b.setOnClickListener(v -> acao.run());
            l.addView(b);
            b.requestFocus();
        }
        setContentView(l);
    }

    /* ---------- só na versão de teste: parear pelo comando (adb shell am start ... --es codigo 123456) ---------- */
    private void pareamentoDeTeste(Intent i) {
        String codigo = i == null ? null : i.getStringExtra("codigo");
        if (codigo == null || codigo.isEmpty()) return;
        i.removeExtra("codigo");
        try {
            JSONObject c = new JSONObject().put("codigo", codigo).put("nome", "Aparelho de teste");
            new Ponte(this).chamar("teste", "parear", c.toString());
        } catch (Exception e) {
            Log.w(Sincronizador.TAG, "teste: " + e);
        }
    }
}
