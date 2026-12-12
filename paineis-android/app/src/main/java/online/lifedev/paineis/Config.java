package online.lifedev.paineis;

import android.net.Uri;
import java.util.regex.Pattern;

/** Endereços e o tipo deste app (TV ou Celular). O mesmo código serve os dois: muda só o "sabor" da compilação. */
final class Config {
    private Config() {}

    static final String SITE = BuildConfig.SITE;                       // https://life-dev.online (no teste: http://10.0.2.2:8790)
    static final String BASE = SITE + "/app_painel/";
    static final String API = BASE + "api/aparelho.php";
    static final String PAGINA = BASE + BuildConfig.PAGINA;            // tela/ (TV) ou tela/celular.html (celular)
    static final String TIPO = BuildConfig.TIPO;                       // tv | celular
    static final String APP = "android-" + TIPO;
    static final String ORIGEM = origem(Uri.parse(SITE));
    static final boolean EH_TV = "tv".equals(TIPO);
    /** atualização do app: o json do /baixar (e o da Release do GitHub, enquanto o /baixar não tem) */
    static final String[] VERSOES_APP = {
        SITE + "/baixar/paineis.json",
        "https://github.com/marlonnevesdg/sites/releases/download/paineis-ultima/paineis.json"
    };
    /** WebView mais velho que isto não roda as telas (usam ?. e ??, do Chrome 80) */
    static final int WEBVIEW_MINIMO = 80;

    static final Pattern MIDIA = Pattern.compile("^(conteudos|lembrancas|louvores|fundos|fundos-mini|receitas|tarefas|noticias)/.+");

    static String origem(Uri u) {
        return u.getScheme() + "://" + u.getEncodedAuthority();
    }

    /** arquivos de tela que o app guarda (o mesmo filtro do aparelho.php?a=pacote) */
    static boolean ehDoPacote(String rel) {
        return rel.startsWith("tela/") || rel.startsWith("app/js/") || rel.startsWith("app/css/")
            || rel.equals("online/aparelho.js") || rel.equals("online/dados-online.js") || rel.equals("admin/js/qrcode.js");
    }
}
