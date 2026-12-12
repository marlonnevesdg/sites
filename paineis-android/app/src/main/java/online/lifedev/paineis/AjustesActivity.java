package online.lifedev.paineis;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.format.DateUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONObject;

/** Ajustes do aparelho, feitos para o controle remoto (setas e OK) e para o toque. */
public final class AjustesActivity extends Activity {
    private Armazem a;
    private LinearLayout lista;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        a = new Armazem(this);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.parseColor("#0e1118"));
        lista = new LinearLayout(this);
        lista.setOrientation(LinearLayout.VERTICAL);
        int m = dp(Config.EH_TV ? 48 : 20);
        lista.setPadding(m, m, m, m);
        sv.addView(lista);
        setContentView(sv);
    }

    @Override
    protected void onResume() {
        super.onResume();
        montar();
    }

    private void montar() {
        lista.removeAllViews();
        JSONObject e = a.estado();
        JSONObject painel = e.optJSONObject("painel"), aparelho = e.optJSONObject("aparelho");
        titulo(getString(R.string.ajustes));
        texto(getString(R.string.ajuste_painel, painel == null ? getString(R.string.nenhum) : painel.optString("nome")));
        if (aparelho != null) texto(getString(R.string.ajuste_aparelho, aparelho.optString("nome")));
        long ult = e.optLong("ultimaSync", 0);
        texto(getString(R.string.ajuste_sync, ult == 0 ? getString(R.string.nunca) : DateUtils.getRelativeTimeSpanString(ult).toString()));
        texto(getString(R.string.ajuste_versao, BuildConfig.VERSION_NAME));

        if (Config.EH_TV) {
            botao(getString(R.string.ajuste_abrir_ao_ligar, simNao(a.abrirAoLigar())), v -> {
                a.p.edit().putBoolean("abrirAoLigar", !a.abrirAoLigar()).apply();
                montar();
            });
            if (Build.VERSION.SDK_INT >= 29 && a.abrirAoLigar() && !Settings.canDrawOverlays(this)) {
                botao(getString(R.string.ajuste_sobrepor), v -> abrirTela(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))));
            }
        }
        botao(getString(R.string.ajuste_tela_ligada, simNao(a.telaLigada())), v -> {
            a.p.edit().putBoolean("telaLigada", !a.telaLigada()).apply();
            montar();
        });
        if (!Config.EH_TV) {
            botao(getString(R.string.ajuste_notificar, simNao(a.notificar())), v -> {
                boolean liga = !a.notificar();
                a.p.edit().putBoolean("notificar", liga).apply();
                if (liga && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
                montar();
            });
        }
        if (a.pareado()) {
            botao(getString(R.string.ajuste_sincronizar), v -> {
                Toast.makeText(this, R.string.sincronizando, Toast.LENGTH_SHORT).show();
                new Thread(() -> {
                    Sincronizador.Resultado r = Sincronizador.rodar(this, true);
                    runOnUiThread(() -> {
                        Toast.makeText(this, r.ok ? getString(R.string.sincronizado) : getString(R.string.nao_sincronizou, r.erro == null ? "" : r.erro), Toast.LENGTH_LONG).show();
                        montar();
                    });
                }).start();
            });
        }
        botao(getString(R.string.ajuste_atualizar), v -> new Thread(() -> Atualizador.procurar(this, true)).start());
        if (a.pareado()) {
            botao(getString(R.string.ajuste_desconectar), v -> new AlertDialog.Builder(this)
                .setMessage(R.string.confirmar_desconectar)
                .setPositiveButton(R.string.desconectar, (d, w) -> new Thread(() -> {
                    try { Rede.pedir("POST", Config.API + "?a=sair", Rede.doAparelho(a), "{}".getBytes()); } catch (Exception semInternet) { /* some daqui mesmo assim */ }
                    a.limpar();
                    SyncWorker.cancelar(this);
                    runOnUiThread(() -> {
                        startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK));
                        finish();
                    });
                }).start())
                .setNegativeButton(R.string.cancelar, null)
                .show());
        }
        botao(getString(R.string.voltar), v -> finish());
        if (lista.getChildCount() > 0) {
            for (int i = 0; i < lista.getChildCount(); i++) {
                View x = lista.getChildAt(i);
                if (x instanceof Button) { x.requestFocus(); break; }
            }
        }
    }

    private String simNao(boolean v) { return getString(v ? R.string.sim : R.string.nao); }

    private void abrirTela(Intent i) {
        try { startActivity(i); } catch (Exception semTela) { Toast.makeText(this, R.string.sem_tela_ajuste, Toast.LENGTH_LONG).show(); }
    }

    private void titulo(String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(Color.WHITE);
        v.setTextSize(Config.EH_TV ? 30 : 24);
        v.setPadding(0, 0, 0, dp(16));
        lista.addView(v);
    }

    private void texto(String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(Color.parseColor("#b8bfcc"));
        v.setTextSize(Config.EH_TV ? 18 : 15);
        v.setPadding(0, dp(2), 0, dp(2));
        lista.addView(v);
    }

    private void botao(String t, View.OnClickListener ao) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(Config.EH_TV ? 20 : 16);
        b.setTextColor(Color.WHITE);
        b.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        b.setPadding(dp(20), dp(14), dp(20), dp(14));
        b.setFocusable(true);
        StateListDrawable fundo = new StateListDrawable();
        fundo.addState(new int[]{android.R.attr.state_focused}, cor("#3b6cf6"));
        fundo.addState(new int[]{android.R.attr.state_pressed}, cor("#3b6cf6"));
        fundo.addState(new int[]{}, cor("#1c2130"));
        b.setBackground(fundo);
        b.setOnClickListener(ao);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(10);
        lista.addView(b, lp);
    }

    private GradientDrawable cor(String c) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor(c));
        g.setCornerRadius(dp(12));
        return g;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
