package io.github.drpack.weatherstreet;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.concurrent.TimeUnit;

/** Persists and combines nearby alerts across background workers. */
public class NotificationHub extends Worker {
    private static final Object LOCK = new Object();
    public NotificationHub(Context context, WorkerParameters params) { super(context, params); }
    private static SharedPreferences queue(Context c) { return c.getSharedPreferences("alert_queue", Context.MODE_PRIVATE); }
    private static JSONObject object(String json) {
        try { return new JSONObject(json); } catch (Exception e) { return new JSONObject(); }
    }
    static void add(Context c, String type, String id, String message) {
        add(c, type, id, message, "");
    }
    static void postImmediate(Context c, String type, String id, String message) {
        synchronized (LOCK) {
            if (!WeatherMonitorPlugin.prefs(c).getBoolean("enabled", false) || !NotificationSettings.enabled(c, type)) return;
            SharedPreferences p = queue(c);
            JSONObject seen = object(p.getString("seen", "{}"));
            if (seen.has(id)) return;
            long now = System.currentTimeMillis();
            java.util.Iterator<String> keys = seen.keys();
            while (keys.hasNext()) if (now - seen.optLong(keys.next()) > 5L * 86400000) keys.remove();
            try { seen.put(id, now); } catch (Exception e) { return; }
            p.edit().putString("seen", seen.toString()).commit();
            if (NotificationSettings.quiet(c, now) || Build.VERSION.SDK_INT >= 33
                    && c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                    != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
            NotificationManager manager = (NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(
                    "weather-alerts", "Погода, одежда и бассейн", NotificationManager.IMPORTANCE_DEFAULT));
            JSONArray items = new JSONArray();
            try { items.put(new JSONObject().put("type", type).put("message", message).put("detail", "").put("time", now)); }
            catch (Exception e) { return; }
            try {
                manager.notify(id, 1, new NotificationCompat.Builder(c, "weather-alerts")
                        .setSmallIcon(R.drawable.ic_weather_notification).setContentTitle("Что надеть?")
                        .setContentText(message).setStyle(new NotificationCompat.BigTextStyle().bigText(message))
                        .setContentIntent(NotificationInboxPlugin.open(c, items, now)).setAutoCancel(true).build());
            } catch (SecurityException ignored) {}
        }
    }
    static void add(Context c, String type, String id, String message, String detail) {
        synchronized (LOCK) {
            if (!WeatherMonitorPlugin.prefs(c).getBoolean("enabled", false) || !NotificationSettings.enabled(c, type)) return;
            SharedPreferences p = queue(c);
            JSONObject seen = object(p.getString("seen", "{}")), pending = object(p.getString("pending", "{}"));
            long now = System.currentTimeMillis();
            if (seen.has(id)) return;
            java.util.Iterator<String> it = seen.keys();
            while (it.hasNext()) { String key = it.next(); if (now - seen.optLong(key) > 5L * 86400000) it.remove(); }
            try {
                seen.put(id, now);
                if (!NotificationSettings.quiet(c, now)) {
                    JSONObject item = new JSONObject(); item.put("type", type); item.put("message", message);
                    item.put("detail", detail); item.put("time", now);
                    pending.put(id, item);
                }
            } catch (Exception e) { return; }
            p.edit().putString("seen", seen.toString()).putString("pending", pending.toString()).commit();
            if (pending.length() > 0) WorkManager.getInstance(c).enqueue(new OneTimeWorkRequest.Builder(NotificationHub.class)
                    .setInitialDelay(20, TimeUnit.SECONDS).build());
        }
    }
    @Override public Result doWork() {
        Context c = getApplicationContext();
        synchronized (LOCK) {
            SharedPreferences p = queue(c);
            JSONObject pending = object(p.getString("pending", "{}"));
            p.edit().remove("pending").commit();
            long now = System.currentTimeMillis();
            if (!WeatherMonitorPlugin.prefs(c).getBoolean("enabled", false) || NotificationSettings.quiet(c, now)) return Result.success();
            if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                    != android.content.pm.PackageManager.PERMISSION_GRANTED) return Result.success();
            JSONArray messages = new JSONArray(), items = new JSONArray();
            java.util.Iterator<String> keys = pending.keys();
            while (keys.hasNext()) {
                JSONObject item = pending.optJSONObject(keys.next());
                if (item != null && now - item.optLong("time") < 120000 && NotificationSettings.enabled(c, item.optString("type"))) {
                    items.put(item);
                    String line = item.optString("message"), detail = item.optString("detail");
                    messages.put(detail.isEmpty() ? line : line + "\n" + detail);
                }
            }
            if (messages.length() == 0) return Result.success();
            NotificationManager manager = (NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(
                    "weather-alerts", "Погода, одежда и бассейн", NotificationManager.IMPORTANCE_DEFAULT));
            PendingIntent open = NotificationInboxPlugin.open(c, items, now);
            NotificationCompat.Builder builder = new NotificationCompat.Builder(c, "weather-alerts")
                    .setSmallIcon(R.drawable.ic_weather_notification).setContentTitle("Что надеть?")
                    .setContentText(messages.optString(0).replace("\n", " · ")).setContentIntent(open).setAutoCancel(true);
            if (messages.length() == 1) builder.setStyle(new NotificationCompat.BigTextStyle().bigText(messages.optString(0)));
            else {
                NotificationCompat.InboxStyle style = new NotificationCompat.InboxStyle();
                for (int i = 0; i < messages.length(); i++) style.addLine(messages.optString(i));
                builder.setStyle(style);
            }
            manager.notify((int)(now % Integer.MAX_VALUE), builder.build());
        }
        return Result.success();
    }
}
