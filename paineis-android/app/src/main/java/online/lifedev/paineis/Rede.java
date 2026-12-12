package online.lifedev.paineis;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Pedidos HTTP simples (sem biblioteca de fora). */
final class Rede {
    private Rede() {}

    static final class Resposta {
        int status;
        Map<String, List<String>> cab = new HashMap<>();
        byte[] corpo = new byte[0];
        String texto() { return new String(corpo, java.nio.charset.StandardCharsets.UTF_8); }
        String cab(String nome) {
            for (Map.Entry<String, List<String>> e : cab.entrySet())
                if (e.getKey() != null && e.getKey().equalsIgnoreCase(nome) && !e.getValue().isEmpty()) return e.getValue().get(0);
            return null;
        }
    }

    /** cabeçalhos do aparelho pareado: o token vai só daqui para o servidor */
    static Map<String, String> doAparelho(Armazem a) {
        Map<String, String> c = new HashMap<>();
        String t = a.token();
        if (t != null) c.put("X-Aparelho-Token", t);
        c.put("X-App-Versao", BuildConfig.VERSION_NAME);
        return c;
    }

    static HttpURLConnection abrir(String metodo, String url, Map<String, String> cab, int tempo) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setRequestMethod(metodo);
        h.setConnectTimeout(15000);
        h.setReadTimeout(tempo);
        h.setInstanceFollowRedirects(true);
        h.setUseCaches(false);
        h.setRequestProperty("User-Agent", "PaineisApp/" + BuildConfig.VERSION_NAME + " (" + Config.TIPO + ")");
        if (cab != null) for (Map.Entry<String, String> e : cab.entrySet()) h.setRequestProperty(e.getKey(), e.getValue());
        return h;
    }

    static Resposta pedir(String metodo, String url, Map<String, String> cab, byte[] corpo) throws IOException {
        HttpURLConnection h = abrir(metodo, url, cab, 30000);
        try {
            if (corpo != null) {
                h.setDoOutput(true);
                h.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream o = h.getOutputStream()) { o.write(corpo); }
            }
            Resposta r = new Resposta();
            r.status = h.getResponseCode();
            r.cab = h.getHeaderFields();
            InputStream in = r.status >= 400 ? h.getErrorStream() : h.getInputStream();
            if (in != null) try (InputStream i = in) { r.corpo = ler(i); }
            return r;
        } finally {
            h.disconnect();
        }
    }

    static byte[] ler(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        return b.toByteArray();
    }

    /** Baixa para destino.part e continua de onde parou (Range); só no fim troca pelo arquivo. */
    static void baixar(String url, Map<String, String> cab, File destino, long tamanho) throws IOException {
        File parte = new File(destino.getPath() + ".part");
        File dir = destino.getParentFile();
        if (dir != null && !dir.exists() && !dir.mkdirs()) throw new IOException("sem pasta " + dir);
        long tem = parte.exists() ? parte.length() : 0;
        if (tamanho > 0 && tem > tamanho) { Armazem.apagar(parte); tem = 0; }
        Map<String, String> c = new HashMap<>(cab == null ? new HashMap<>() : cab);
        if (tem > 0) c.put("Range", "bytes=" + tem + "-");
        HttpURLConnection h = abrir("GET", url, c, 60000);
        try {
            int st = h.getResponseCode();
            if (st != 200 && st != 206) throw new IOException("HTTP " + st + " em " + url);
            boolean continua = st == 206 && tem > 0;
            try (InputStream in = h.getInputStream(); OutputStream o = new FileOutputStream(parte, continua)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            }
        } finally {
            h.disconnect();
        }
        if (tamanho > 0 && parte.length() != tamanho) throw new IOException("incompleto: " + destino.getName());
        Armazem.apagar(destino);
        if (!parte.renameTo(destino)) throw new IOException("não trocou " + destino);
    }

    @SuppressWarnings("deprecation")
    static boolean online(Context c) {
        ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return true;
        NetworkInfo n = cm.getActiveNetworkInfo();
        return n != null && n.isConnected();
    }
}
