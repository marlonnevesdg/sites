package online.lifedev.paineis;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

/** Abre o painel quando a TV (ou o projetor) liga. Dá para desligar nos ajustes do app. */
public final class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String acao = i == null ? "" : String.valueOf(i.getAction());
        if (!acao.equals(Intent.ACTION_BOOT_COMPLETED) && !acao.equals("android.intent.action.QUICKBOOT_POWERON")
            && !acao.equals(Intent.ACTION_MY_PACKAGE_REPLACED)) return;
        Armazem a = new Armazem(c);
        if (a.pareado()) SyncWorker.agendar(c);
        if (acao.equals(Intent.ACTION_MY_PACKAGE_REPLACED) || !a.abrirAoLigar()) return;
        Log.i(Sincronizador.TAG, "ligou: abrindo o painel");
        Intent abrir = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (Build.VERSION.SDK_INT < 29 || Settings.canDrawOverlays(c)) {
            try { c.startActivity(abrir); return; } catch (Exception bloqueado) { Log.w(Sincronizador.TAG, "não abriu direto: " + bloqueado); }
        }
        Avisos.abrirAoLigar(c);
    }
}
