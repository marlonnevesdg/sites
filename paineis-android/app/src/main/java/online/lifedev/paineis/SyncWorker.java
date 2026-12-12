package online.lifedev.paineis;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.concurrent.TimeUnit;

/** Sincroniza em segundo plano (de 15 em 15 minutos, com internet), mesmo com o app fechado. */
public final class SyncWorker extends Worker {
    public SyncWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    @NonNull @Override
    public Result doWork() {
        Armazem a = new Armazem(getApplicationContext());
        if (!a.pareado()) return Result.success();
        String antes = a.estado().optString("etag");
        Sincronizador.Resultado r = Sincronizador.rodar(getApplicationContext(), true);
        if (r.desconectado) { cancelar(getApplicationContext()); return Result.success(); }
        if (r.ok && r.mudouDados && !antes.isEmpty()) Avisos.painelAtualizado(getApplicationContext(), a);
        return r.ok ? Result.success() : Result.retry();
    }

    private static Constraints comInternet() {
        return new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
    }

    static void agendar(Context c) {
        PeriodicWorkRequest p = new PeriodicWorkRequest.Builder(SyncWorker.class, 15, TimeUnit.MINUTES)
            .setConstraints(comInternet()).build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("paineis-sync", ExistingPeriodicWorkPolicy.KEEP, p);
    }

    static void agora(Context c) {
        OneTimeWorkRequest o = new OneTimeWorkRequest.Builder(SyncWorker.class).setConstraints(comInternet()).build();
        WorkManager.getInstance(c).enqueueUniqueWork("paineis-sync-agora", ExistingWorkPolicy.REPLACE, o);
    }

    static void cancelar(Context c) {
        WorkManager.getInstance(c).cancelUniqueWork("paineis-sync");
    }
}
