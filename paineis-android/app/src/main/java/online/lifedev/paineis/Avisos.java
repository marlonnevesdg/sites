package online.lifedev.paineis;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONObject;

/** Notificações: "painel atualizado" (opcional, no celular) e a de abrir sozinho ao ligar (TV, Android 10+). */
final class Avisos {
    private Avisos() {}

    static final String CANAL_PAINEL = "painel";
    static final String CANAL_LIGAR = "ligar";

    static void canais(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        nm.createNotificationChannel(new NotificationChannel(CANAL_PAINEL, c.getString(R.string.canal_painel), NotificationManager.IMPORTANCE_LOW));
        NotificationChannel ligar = new NotificationChannel(CANAL_LIGAR, c.getString(R.string.canal_ligar), NotificationManager.IMPORTANCE_HIGH);
        ligar.setSound(null, null);
        nm.createNotificationChannel(ligar);
    }

    static PendingIntent abrir(Context c) {
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void painelAtualizado(Context c, Armazem a) {
        if (!a.notificar() || !NotificationManagerCompat.from(c).areNotificationsEnabled()) return;
        canais(c);
        JSONObject p = a.estado().optJSONObject("painel");
        String nome = p == null ? c.getString(R.string.app_name) : p.optString("nome", c.getString(R.string.app_name));
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CANAL_PAINEL)
            .setSmallIcon(R.drawable.ic_notificacao)
            .setContentTitle(nome)
            .setContentText(c.getString(R.string.aviso_atualizado))
            .setContentIntent(abrir(c))
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_LOW);
        try { NotificationManagerCompat.from(c).notify(10, b.build()); } catch (SecurityException semPermissao) { /* Android 13 sem permissão */ }
    }

    /** Android 10+ não deixa abrir tela do nada ao ligar: uma notificação "tela cheia" abre o painel na hora */
    static void abrirAoLigar(Context c) {
        canais(c);
        PendingIntent pi = abrir(c);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CANAL_LIGAR)
            .setSmallIcon(R.drawable.ic_notificacao)
            .setContentTitle(c.getString(R.string.app_name))
            .setContentText(c.getString(R.string.aviso_abrindo))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setFullScreenIntent(pi, true)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setTimeoutAfter(60000);
        try { NotificationManagerCompat.from(c).notify(11, b.build()); } catch (SecurityException semPermissao) { /* sem permissão de notificar */ }
    }
}
