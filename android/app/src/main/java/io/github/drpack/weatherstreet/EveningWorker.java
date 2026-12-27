package io.github.drpack.weatherstreet;

import android.content.Context;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.Calendar;
import java.util.List;
import java.util.concurrent.TimeUnit;

/** Schedules the next evening summaries in the selected location's time zone. */
public class EveningWorker extends Worker {
    public EveningWorker(Context c, WorkerParameters p) { super(c, p); }
    static void cancel(Context c) { WorkManager.getInstance(c).cancelAllWorkByTag("evening-summary"); }
    static void schedule(Context c, String config, WeatherForecast f, long now) {
        if (!NotificationSettings.enabled(c, "evening") && !NotificationSettings.enabled(c, "poolTomorrow")) return;
        for (int day = 0; day < 2; day++) {
            Calendar date = f.local(now); date.add(Calendar.DAY_OF_YEAR, day);
            date.set(Calendar.HOUR_OF_DAY, 19); date.set(Calendar.MINUTE, 0); date.set(Calendar.SECOND, 0); date.set(Calendar.MILLISECOND, 0);
            long target = date.getTimeInMillis() / 1000;
            if (target < now - 5400) continue;
            Data data = new Data.Builder().putString("config", config).putLong("target", target).build();
            OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(EveningWorker.class).setInputData(data)
                    .setInitialDelay(Math.max(0, target - now), TimeUnit.SECONDS)
                    .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                    .addTag("evening-summary").build();
            WorkManager.getInstance(c).enqueueUniqueWork("evening-" + config.hashCode() + "-" + target, ExistingWorkPolicy.KEEP, req);
        }
    }
    @Override public Result doWork() {
        Context c = getApplicationContext();
        String config = getInputData().getString("config");
        long target = getInputData().getLong("target", 0), now = System.currentTimeMillis() / 1000;
        if (config == null || !WeatherMonitorPlugin.prefs(c).getBoolean("enabled", false)
                || !config.equals(WeatherMonitorPlugin.prefs(c).getString("config", "")) || now > target + 5400) return Result.success();
        if (now < target) return Result.retry();
        try {
            WeatherForecast f = WeatherForecast.fetch(config);
            if (!config.equals(WeatherMonitorPlugin.prefs(c).getString("config", ""))) return Result.success();
            Calendar tomorrow = f.local(target); tomorrow.add(Calendar.DAY_OF_YEAR, 1);
            long tomorrowTime = tomorrow.getTimeInMillis() / 1000;
            String tomorrowDay = f.day(tomorrowTime);
            int departure = NotificationSettings.prefs(c).getInt("departure", 480);
            long at = WeatherAlerts.atTime(f, tomorrowTime, departure);
            int index = f.index(at);
            List<List<String>> rows = WeatherWorker.readCsv(c);
            if (NotificationSettings.enabled(c, "evening") && index >= 0) {
                String outfit = WeatherAlerts.outfit(f, index, config.endsWith(",car"), rows);
                double temp = f.value("temperature_2m", index);
                if (!outfit.isEmpty() && Double.isFinite(temp)) NotificationHub.add(c, "evening", "evening-" + target,
                        "На завтра к " + NotificationSettings.clock(departure) + " · " + Math.round(temp)
                                + " °C · комплект " + outfit + (f.rain(index) ? " · дождь" : ""));
            }
            if (NotificationSettings.enabled(c, "poolTomorrow")) {
                StringBuilder times = new StringBuilder();
                for (PoolForecast.Period p : f.periods()) if (f.day(p.start).equals(tomorrowDay)) {
                    if (times.length() > 0) times.append(", ");
                    times.append(f.clock(p.start)).append("–").append(f.clock(p.end));
                }
                if (times.length() > 0) NotificationHub.add(c, "poolTomorrow", "pool-tomorrow-" + tomorrowDay,
                        "Завтра комфортно плавать · " + times);
            }
            return Result.success();
        } catch (Exception e) { return now + 300 > target + 5400 ? Result.success() : Result.retry(); }
    }
}
