package online.lifedev.paineis;

import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.util.Log;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Responde aos pedidos da página com o que está guardado no aparelho:
 * telas (pacote), publicado e mídias. Sem internet, a página abre igual.
 * O token nunca passa pela página: quem fala com o servidor é o app.
 */
final class ServidorLocal extends WebViewClient {
    private final MainActivity tela;
    private final Armazem a;
    private static final String PREFIXO = Uri.parse(Config.BASE).getPath();   // /app_painel/
    private static final String[] GUARDAR = { "fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net" };

    ServidorLocal(MainActivity t) {
        tela = t;
        a = new Armazem(t);
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
        try {
            Uri u = req.getUrl();
            if (!"GET".equalsIgnoreCase(req.getMethod())) return null;
            String host = u.getHost() == null ? "" : u.getHost();
            for (String g : GUARDAR) if (host.equals(g)) return guardado(u, req.getRequestHeaders());
            if (!Config.ORIGEM.equals(Config.origem(u))) return null;
            String p = u.getPath() == null ? "" : u.getPath();
            if (!p.startsWith(PREFIXO)) return null;
            String rel = p.substring(PREFIXO.length());
            if (rel.equals("api/aparelho.php")) return api(u);
            if (rel.startsWith("app/") && Config.MIDIA.matcher(rel.substring(4)).matches()) return midia(rel.substring(4), req.getRequestHeaders());
            if (rel.equals("tela") || rel.equals("tela/")) rel = "tela/index.html";
            return pacote(rel);
        } catch (Exception e) {
            Log.w(Sincronizador.TAG, "local: " + e);
            return null;
        }
    }

    /* ---------- telas: guardadas > dentro do app > internet ---------- */
    private WebResourceResponse pacote(String rel) throws IOException {
        if (!Config.ehDoPacote(rel) || rel.contains("..")) return null;
        File f = new File(a.pacote(), rel);
        InputStream in = null;
        if (f.isFile()) in = new FileInputStream(f);
        else if (!a.pacote().isDirectory()) {
            try { in = tela.getAssets().open("pacote/" + rel); } catch (IOException naoTem) { in = null; }
        }
        if (in == null) return null;   // vai pela internet
        WebResourceResponse r = new WebResourceResponse(tipo(rel), tipo(rel).startsWith("text/") || rel.endsWith(".js") ? "utf-8" : null, in);
        r.setResponseHeaders(semCache());
        return r;
    }

    /* ---------- a API do aparelho, respondida aqui (os pedidos com corpo vão pela Ponte) ---------- */
    private WebResourceResponse api(Uri u) throws Exception {
        String acao = u.getQueryParameter("a");
        if ("publicado".equals(acao)) {
            if (!a.publicado().isFile()) return json(404, "{\"erro\":\"ainda sem dados neste aparelho\"}");
            WebResourceResponse r = new WebResourceResponse("application/json", "utf-8", new FileInputStream(a.publicado()));
            r.setResponseHeaders(semCache());
            return r;
        }
        if ("info".equals(acao)) return json(200, Ponte.info(a).toString());
        if ("pacote".equals(acao)) return null;
        return json(400, "{\"erro\":\"use a ponte do app\"}");
    }

    /* ---------- mídias: do aparelho (com Range, para vídeo e áudio); sem ela ainda, o app busca com o token ---------- */
    private WebResourceResponse midia(String c, Map<String, String> cab) throws IOException {
        File f = a.midia(c);
        if (f != null && f.isFile()) return arquivo(f, tipo(c), cab);
        if (!a.pareado()) return null;
        Map<String, String> h = Rede.doAparelho(a);
        String range = valor(cab, "Range");
        if (range != null) h.put("Range", range);
        HttpURLConnection con = Rede.abrir("GET", Config.API + "?a=midia&c=" + Uri.encode(c), h, 60000);
        int st = con.getResponseCode();
        if (st != 200 && st != 206) { con.disconnect(); return json(st == 304 ? 404 : st, "{}"); }
        Map<String, String> resp = semCache();
        for (String k : new String[]{"Content-Range", "Content-Length", "Accept-Ranges"}) {
            String x = con.getHeaderField(k);
            if (x != null) resp.put(k, x);
        }
        String t = con.getContentType() == null ? tipo(c) : con.getContentType();
        return new WebResourceResponse(t.split(";")[0], null, st, st == 206 ? "Partial Content" : "OK", resp, con.getInputStream());
    }

    static WebResourceResponse arquivo(File f, String tipo, Map<String, String> cab) throws IOException {
        long tam = f.length();
        Map<String, String> h = new HashMap<>();
        h.put("Accept-Ranges", "bytes");
        h.put("Cache-Control", "no-cache");
        String range = valor(cab, "Range");
        if (range != null && range.startsWith("bytes=") && tam > 0) {
            String[] p = range.substring(6).split(",")[0].trim().split("-", -1);
            long ini, fim;
            if (p[0].isEmpty()) { ini = Math.max(0, tam - Long.parseLong(p[1])); fim = tam - 1; }
            else { ini = Long.parseLong(p[0]); fim = p.length > 1 && !p[1].isEmpty() ? Math.min(Long.parseLong(p[1]), tam - 1) : tam - 1; }
            if (ini >= tam || ini > fim) {
                h.put("Content-Range", "bytes */" + tam);
                return new WebResourceResponse(tipo, null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0]));
            }
            long n = fim - ini + 1;
            h.put("Content-Range", "bytes " + ini + "-" + fim + "/" + tam);
            h.put("Content-Length", String.valueOf(n));
            RandomAccessFile raf = new RandomAccessFile(f, "r");
            raf.seek(ini);
            return new WebResourceResponse(tipo, null, 206, "Partial Content", h, new Pedaco(raf, n));
        }
        h.put("Content-Length", String.valueOf(tam));
        return new WebResourceResponse(tipo, null, 200, "OK", h, new FileInputStream(f));
    }

    /** um pedaço do arquivo (para o Range) */
    static final class Pedaco extends InputStream {
        private final RandomAccessFile raf;
        private long falta;
        Pedaco(RandomAccessFile r, long n) { raf = r; falta = n; }
        @Override public int read() throws IOException {
            if (falta <= 0) return -1;
            int b = raf.read();
            if (b >= 0) falta--;
            return b;
        }
        @Override public int read(byte[] buf, int off, int len) throws IOException {
            if (falta <= 0) return -1;
            int n = raf.read(buf, off, (int) Math.min(len, falta));
            if (n > 0) falta -= n;
            return n;
        }
        @Override public void close() throws IOException { raf.close(); }
    }

    /* ---------- fontes e bibliotecas de fora: guardadas na primeira vez, para abrir sem internet ---------- */
    private WebResourceResponse guardado(Uri u, Map<String, String> cab) {
        try {
            File f = new File(a.cacheWeb(), sha1(u.toString()));
            File tipoArq = new File(f.getPath() + ".tipo");
            if (!f.isFile() && Rede.online(tela)) {
                Map<String, String> h = new HashMap<>();
                String ua = valor(cab, "User-Agent");
                if (ua != null) h.put("User-Agent", ua);   // o Google Fonts escolhe o formato pelo navegador
                Rede.Resposta r = Rede.pedir("GET", u.toString(), h, null);
                if (r.status != 200) return null;
                Armazem.gravar(f, r.corpo);
                String t = r.cab("Content-Type");
                Armazem.gravar(tipoArq, (t == null ? "application/octet-stream" : t).getBytes());
            }
            if (!f.isFile()) return null;
            String t = tipoArq.isFile() ? new String(Sincronizador.lerArquivo(tipoArq)) : "application/octet-stream";
            Map<String, String> h = new HashMap<>();
            h.put("Access-Control-Allow-Origin", "*");
            h.put("Cache-Control", "max-age=86400");
            return new WebResourceResponse(t.split(";")[0].trim(), t.contains("charset") ? "utf-8" : null, 200, "OK", h, new FileInputStream(f));
        } catch (Exception e) {
            return null;
        }
    }

    /* ---------- navegação: só dentro do painel ---------- */
    @Override
    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
        Uri u = req.getUrl();
        if (Config.ORIGEM.equals(Config.origem(u)) && u.getPath() != null && u.getPath().startsWith(PREFIXO + "tela")) return false;
        if (!Config.EH_TV && ("https".equals(u.getScheme()) || "mailto".equals(u.getScheme()))) {
            try { tela.startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception semNavegador) { /* nada */ }
        }
        return true;
    }

    @Override
    public void onPageStarted(WebView v, String url, Bitmap icone) { tela.paginaComecou(); }

    @Override
    public void onPageFinished(WebView v, String url) { tela.paginaAbriu(); }

    @Override
    public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        Log.w(Sincronizador.TAG, "a página caiu: abrindo de novo");
        tela.recomecar();
        return true;
    }

    /* ---------- utilidades ---------- */
    static WebResourceResponse json(int st, String texto) {
        Map<String, String> h = semCache();
        return new WebResourceResponse("application/json", "utf-8", st, st == 200 ? "OK" : "Erro", h,
            new ByteArrayInputStream(texto.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }

    static Map<String, String> semCache() {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-cache");
        return h;
    }

    static String valor(Map<String, String> cab, String nome) {
        if (cab == null) return null;
        for (Map.Entry<String, String> e : cab.entrySet()) if (e.getKey() != null && e.getKey().equalsIgnoreCase(nome)) return e.getValue();
        return null;
    }

    static String tipo(String c) {
        String e = c.substring(c.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        int q = e.indexOf('?');
        if (q >= 0) e = e.substring(0, q);
        switch (e) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": case "webmanifest": return "application/json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "gif": return "image/gif";
            case "avif": return "image/avif";
            case "mp4": case "m4v": return "video/mp4";
            case "webm": return "video/webm";
            case "mov": return "video/quicktime";
            case "mp3": return "audio/mpeg";
            case "m4a": case "aac": return "audio/mp4";
            case "ogg": case "oga": return "audio/ogg";
            case "wav": return "audio/wav";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            default: return "application/octet-stream";
        }
    }

    static String sha1(String s) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-1");
        StringBuilder b = new StringBuilder();
        for (byte x : md.digest(s.getBytes(java.nio.charset.StandardCharsets.UTF_8))) b.append(String.format("%02x", x));
        return b.toString();
    }
}
