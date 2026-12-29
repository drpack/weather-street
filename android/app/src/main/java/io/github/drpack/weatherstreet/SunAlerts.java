package io.github.drpack.weatherstreet;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;

final class SunAlerts {
    static final String ACTION = "io.github.drpack.weatherstreet.SUNSET";
    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("sun_alarms", Context.MODE_PRIVATE);
    }
    static boolean exactAllowed(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }
    private static PendingIntent intent(Context c, String config, long sunset, long sunrise, String zone) {
        Intent i = new Intent(c, SunAlarmReceiver.class).setAction(ACTION)
                .setData(Uri.parse("weather-street://sunset/" + sunset))
                .putExtra("config", config).putExtra("sunset", sunset).putExtra("sunrise", sunrise).putExtra("zone", zone);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private static void set(Context c, String config, long sunset, long sunrise, String zone) {
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent pi = intent(c, config, sunset, sunrise, zone);
        if (exactAllowed(c)) {
            try { alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, sunset * 1000, pi); return; }
            catch (SecurityException ignored) {}
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, sunset * 1000, pi);
    }
    private static JSONArray saved(Context c) {
        try { return new JSONArray(prefs(c).getString("events", "[]")); }
        catch (Exception e) { return new JSONArray(); }
    }
    static synchronized void cancel(Context c) {
        JSONArray old = saved(c);
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        for (int i = 0; i < old.length(); i++) {
            JSONObject e = old.optJSONObject(i);
            if (e != null) alarms.cancel(intent(c, e.optString("config"), e.optLong("sunset"),
                    e.optLong("sunrise"), e.optString("zone")));
        }
        prefs(c).edit().remove("events").commit();
    }
    private static long[] times(JSONArray a) {
        if (a == null) return new long[0];
        long[] out = new long[a.length()];
        for (int i = 0; i < out.length; i++) out[i] = a.isNull(i) ? 0 : a.optLong(i, 0);
        return out;
    }
    static synchronized void schedule(Context c, String config, WeatherForecast f, long now) {
        if (!WeatherMonitorPlugin.prefs(c).getBoolean("enabled", false)
                || !config.equals(WeatherMonitorPlugin.prefs(c).getString("config", ""))
                || !NotificationSettings.enabled(c, "sunBedtime")) { cancel(c); return; }
        if (f.daily == null || f.daily.optJSONArray("sunset") == null || f.daily.optJSONArray("sunrise") == null) return;
        List<SunTimes.Event> events = SunTimes.events(times(f.daily.optJSONArray("sunset")),
                times(f.daily.optJSONArray("sunrise")), now);
        JSONArray old = saved(c), next = new JSONArray();
        List<Long> targets = new ArrayList<>();
        for (SunTimes.Event e : events) targets.add(e.sunset);
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        for (int i = 0; i < old.length(); i++) {
            JSONObject e = old.optJSONObject(i);
            if (e != null && !targets.contains(e.optLong("sunset")) && e.optLong("sunset") > now)
                alarms.cancel(intent(c, e.optString("config"), e.optLong("sunset"), e.optLong("sunrise"), e.optString("zone")));
        }
        for (SunTimes.Event e : events) {
            try {
                JSONObject item = new JSONObject().put("config", config).put("sunset", e.sunset)
                        .put("sunrise", e.sunrise).put("zone", f.zone.getID());
                next.put(item);
                set(c, config, e.sunset, e.sunrise, f.zone.getID());
            } catch (Exception ignored) {}
        }
        prefs(c).edit().putString("events", next.toString()).commit();
    }
    static synchronized void restore(Context c) {
        if (!WeatherMonitorPlugin.prefs(c).getBoolean("enabled", false)
                || !NotificationSettings.enabled(c, "sunBedtime")) { cancel(c); return; }
        String config = WeatherMonitorPlugin.prefs(c).getString("config", "");
        long now = System.currentTimeMillis() / 1000;
        JSONArray old = saved(c);
        for (int i = 0; i < old.length(); i++) {
            JSONObject e = old.optJSONObject(i);
            if (e != null && config.equals(e.optString("config")) && e.optLong("sunset") > now)
                set(c, config, e.optLong("sunset"), e.optLong("sunrise"), e.optString("zone"));
        }
    }
}
