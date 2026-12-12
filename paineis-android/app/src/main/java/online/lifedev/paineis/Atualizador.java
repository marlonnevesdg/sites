package online.lifedev.paineis;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.security.MessageDigest;

/**
 * O app se atualiza sozinho: lê o paineis.json (no /baixar ou na Release do GitHub), baixa o APK novo,
 * confere o SHA-256 e abre o instalador do Android. Só aceita APK assinado com a mesma chave (o Android garante).
 * Formato: {"tv": {"versionCode": 105, "versionName": "1.0.5", "url": "...apk", "sha256": "..."}, "celular": {...}}
 */
final class Atualizador {
    private Atualizador() {}

    private static final long UM_DIA = 24 * 60 * 60 * 1000L;

    /** pedido = a pessoa mandou procurar (mostra o resultado); senão, no máximo uma vez por dia e calado */
    static void procurar(Activity tela, boolean pedido) {
        Armazem a = new Armazem(tela);
        long ultima = a.p.getLong("procurouAtualizacao", 0);
        if (!pedido && System.currentTimeMillis() - ultima < UM_DIA) return;
        if (!Rede.online(tela)) { if (pedido) avisar(tela, R.string.sem_internet); return; }
        a.p.edit().putLong("procurouAtualizacao", System.currentTimeMillis()).apply();
        try {
            JSONObject app = null;
            for (String url : Config.VERSOES_APP) {
                try {
                    Rede.Resposta r = Rede.pedir("GET", url, null, null);
                    if (r.status != 200) continue;
                    app = new JSONObject(r.texto()).optJSONObject(Config.TIPO);
                    if (app != null) break;
                } catch (Exception tentaOutro) { /* próximo endereço */ }
            }
            if (app == null || app.optInt("versionCode", 0) <= BuildConfig.VERSION_CODE) {
                a.estado("atualizacao", JSONObject.NULL);
                if (pedido) avisar(tela, R.string.app_em_dia);
                return;
            }
            a.estado("atualizacao", new JSONObject().put("versao", app.optString("versionName")));
            if (tela instanceof MainActivity) ((MainActivity) tela).evento("atualizacao", new JSONObject().put("versao", app.optString("versionName")));
            if (!pedido && Config.EH_TV && !podeInstalar(tela)) return;   // na TV, sem permissão, espera alguém pedir nos ajustes
            baixarEInstalar(tela, app);
        } catch (Exception e) {
            Log.w(Sincronizador.TAG, "atualização: " + e);
            if (pedido) avisar(tela, R.string.atualizacao_falhou);
        }
    }

    static boolean podeInstalar(Context c) {
        return Build.VERSION.SDK_INT < 26 || c.getPackageManager().canRequestPackageInstalls();
    }

    private static void baixarEInstalar(Activity tela, JSONObject app) throws Exception {
        if (!podeInstalar(tela)) {
            tela.runOnUiThread(() -> {
                Toast.makeText(tela, R.string.permitir_instalar, Toast.LENGTH_LONG).show();
                try {
                    tela.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + tela.getPackageName())));
                } catch (Exception semTela) { /* aparelho sem essa tela */ }
            });
            return;
        }
        File dir = new File(tela.getCacheDir(), "atualizacao");
        Armazem.apagar(dir);
        File apk = new File(dir, "paineis-" + Config.TIPO + ".apk");
        Rede.baixar(app.getString("url"), null, apk, app.optLong("tamanho", 0));
        String esperado = app.optString("sha256", "").toLowerCase();
        if (!esperado.isEmpty() && !esperado.equals(sha256(apk))) {
            Armazem.apagar(apk);
            throw new SecurityException("APK diferente do esperado");
        }
        Uri u = FileProvider.getUriForFile(tela, tela.getPackageName() + ".arquivos", apk);
        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        tela.runOnUiThread(() -> tela.startActivity(i));
    }

    static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) md.update(b, 0, n);
        }
        StringBuilder s = new StringBuilder();
        for (byte x : md.digest()) s.append(String.format("%02x", x));
        return s.toString();
    }

    private static void avisar(Activity tela, int txt) {
        tela.runOnUiThread(() -> Toast.makeText(tela, txt, Toast.LENGTH_LONG).show());
    }
}
