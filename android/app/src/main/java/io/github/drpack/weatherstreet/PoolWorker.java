package io.github.drpack.weatherstreet;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import androidx.work.Data;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.TimeUnit;

/** Refreshes the forecast and schedules one notification per upcoming pool period. */
public class PoolWorker extends Worker {
    private static final String PERIOD_TAG = "pool-period";
    private static final String REFRESH_TAG = "pool-refresh";
    private static final Constraints NETWORK = new Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED).build();
    public PoolWorker(@NonNull Context context, @NonNull WorkerParameters params) { super(context, params); }

    static void refresh(Context context) {
        SharedPreferences prefs = WeatherMonitorPlugin.prefs(context);
        if (!prefs.getBoolean("enabled", false) || !prefs.contains("config")) return;
        Data data = new Data.Builder().putString("config", prefs.getString("config", "")).build();
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(PoolWorker.class)
                .setInputData(data).setConstraints(NETWORK).addTag(REFRESH_TAG).build();
        WorkManager.getInstance(context).enqueueUniqueWork(REFRESH_TAG, ExistingWorkPolicy.REPLACE, request);
    }

    static void cancel(Context context) {
        WorkManager manager = WorkManager.getInstance(context);
        manager.cancelAllWorkByTag(PERIOD_TAG);
        manager.cancelAllWorkByTag(REFRESH_TAG);
    }

    private static long[] longs(JSONArray a) {
        long[] out = new long[a.length()];
        for (int i = 0; i < out.length; i++) out[i] = a.optLong(i, Long.MIN_VALUE);
        return out;
    }
    private static double[] doubles(JSONArray a) {
        double[] out = new double[a.length()];
        for (int i = 0; i < out.length; i++) out[i] = a.optDouble(i, Double.NaN);
        return out;
    }
    private static int[] ints(JSONArray a) {
        int[] out = new int[a.length()];
        for (int i = 0; i < out.length; i++) out[i] = a.optInt(i, -1);
        return out;
    }
    private static final class Forecast {
        final TimeZone zone;
        final List<PoolForecast.Period> periods;
        Forecast(TimeZone zone, List<PoolForecast.Period> periods) { this.zone = zone; this.periods = periods; }
    }
    private static Forecast fetch(String config) throws Exception {
        String[] parts = config.split(",");
        if (parts.length != 3) throw new IllegalArgumentException("Invalid location");
        double lat = Double.parseDouble(parts[0]), lon = Double.parseDouble(parts[1]);
        String url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon
                + "&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,weather_code"
                + "&wind_speed_unit=kmh&timezone=auto&timeformat=unixtime&past_hours=24&forecast_hours=73";
        HttpURLConnection conn = (HttpURLConnection)new URL(url).openConnection();
        conn.setConnectTimeout(15000); conn.setReadTimeout(15000);
        try {
            StringBuilder body = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line; while ((line = r.readLine()) != null) body.append(line);
            }
            JSONObject root = new JSONObject(body.toString()), h = root.getJSONObject("hourly");
            TimeZone zone = TimeZone.getTimeZone(root.getString("timezone"));
            return new Forecast(zone, PoolForecast.periods(longs(h.getJSONArray("time")),
                    doubles(h.getJSONArray("temperature_2m")), doubles(h.getJSONArray("wind_speed_10m")),
                    doubles(h.getJSONArray("wind_gusts_10m")), ints(h.getJSONArray("weather_code")), zone));
        } finally { conn.disconnect(); }
    }
    private static boolean active(SharedPreferences prefs, String config) {
        return prefs.getBoolean("enabled", false) && config.equals(prefs.getString("config", ""));
    }
    private static boolean delivered(SharedPreferences prefs, long start) {
        return prefs.getLong("pool-delivered", -1) == start;
    }
    private static void schedule(Context context, String config, PoolForecast.Period period, long now) {
        long delay = Math.max(0, (period.start - 3600 - now) * 1000);
        Data data = new Data.Builder().putString("config", config).putLong("start", period.start).build();
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(PoolWorker.class)
                .setInputData(data).setInitialDelay(delay, TimeUnit.MILLISECONDS)
                .setConstraints(NETWORK).addTag(PERIOD_TAG).build();
        WorkManager.getInstance(context).enqueueUniqueWork("pool-" + config.hashCode() + "-" + period.start,
                ExistingWorkPolicy.KEEP, request);
    }
    private static void notifyPool(Context context, PoolForecast.Period period, TimeZone zone) {
        NotificationManager manager = (NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(
                "pool", "Плавание в бассейне", NotificationManager.IMPORTANCE_DEFAULT));
        Intent intent = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent open = PendingIntent.getActivity(context, 0, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        SimpleDateFormat day = new SimpleDateFormat("EEEE, d MMMM", new Locale("ru"));
        SimpleDateFormat clock = new SimpleDateFormat("HH:mm", Locale.ROOT);
        day.setTimeZone(zone); clock.setTimeZone(zone);
        Date start = new Date(period.start * 1000), end = new Date(period.end * 1000);
        String message = day.format(start) + " · " + clock.format(start) + "–" + clock.format(end);
        manager.notify("pool-" + period.start, 2, new NotificationCompat.Builder(context, "pool")
                .setSmallIcon(R.drawable.ic_weather_notification).setContentTitle("Скоро комфортно плавать")
                .setContentText(message).setContentIntent(open).setAutoCancel(true).build());
    }
    @NonNull @Override public Result doWork() {
        Context context = getApplicationContext();
        SharedPreferences prefs = WeatherMonitorPlugin.prefs(context);
        String config = getInputData().getString("config");
        long target = getInputData().getLong("start", -1), now = System.currentTimeMillis() / 1000;
        if (config == null || !active(prefs, config) || target > 0 && (now >= target || delivered(prefs, target)))
            return Result.success();
        try {
            Forecast forecast = fetch(config);
            now = System.currentTimeMillis() / 1000;
            if (!active(prefs, config)) return Result.success();
            if (target < 0) {
                for (PoolForecast.Period period : forecast.periods) {
                    if (period.start > now && period.start <= now + 72 * 3600 && !delivered(prefs, period.start))
                        schedule(context, config, period, now);
                }
            } else if (now >= target - 3600 && now < target && !delivered(prefs, target)) {
                for (PoolForecast.Period period : forecast.periods) {
                    if (period.start != target) continue;
                    if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                            != android.content.pm.PackageManager.PERMISSION_GRANTED) return Result.success();
                    SimpleDateFormat day = new SimpleDateFormat("EEEE, d MMMM", new Locale("ru"));
                    SimpleDateFormat clock = new SimpleDateFormat("HH:mm", Locale.ROOT);
                    day.setTimeZone(forecast.zone); clock.setTimeZone(forecast.zone);
                    NotificationHub.add(context, "poolStart", "pool-start-" + period.start,
                            "Скоро комфортно плавать · " + day.format(new Date(period.start * 1000)) + " · "
                                    + clock.format(new Date(period.start * 1000)) + "–" + clock.format(new Date(period.end * 1000)));
                    prefs.edit().putLong("pool-delivered", target).apply();
                    break;
                }
            } else if (now < target - 3600) return Result.retry();
            return Result.success();
        } catch (Exception e) {
            return target > 0 && System.currentTimeMillis() / 1000 >= target ? Result.success() : Result.retry();
        }
    }
}
