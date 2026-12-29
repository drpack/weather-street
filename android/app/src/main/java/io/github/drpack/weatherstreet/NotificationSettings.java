package io.github.drpack.weatherstreet;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.util.Calendar;

final class NotificationSettings {
    static final String[] TYPES = {"outfit", "rain", "snow", "wind", "gust", "cold", "warm", "uv",
            "ice", "storm", "air", "returnRain", "outfitSoon", "poolStart", "poolEnd", "poolShift",
            "poolTomorrow", "sunBedtime"};
    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("notification_settings", Context.MODE_PRIVATE);
    }
    static boolean supported(String type) {
        for (String known : TYPES) if (known.equals(type)) return true;
        return false;
    }
    static boolean enabled(Context context, String type) {
        return supported(type) && prefs(context).getBoolean(type, true);
    }
    static int minutes(String value, int fallback) {
        try {
            String[] p = value.split(":");
            int h = Integer.parseInt(p[0]), m = Integer.parseInt(p[1]);
            return h >= 0 && h < 24 && m >= 0 && m < 60 ? h * 60 + m : fallback;
        } catch (Exception e) { return fallback; }
    }
    static String clock(int minutes) {
        return String.format(java.util.Locale.ROOT, "%02d:%02d", minutes / 60, minutes % 60);
    }
    static boolean quiet(Context context, long millis) {
        SharedPreferences p = prefs(context);
        if (!p.getBoolean("quiet", true)) return false;
        int start = p.getInt("quietStart", 22 * 60), end = p.getInt("quietEnd", 7 * 60);
        Calendar c = Calendar.getInstance(); c.setTimeInMillis(millis);
        int now = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE);
        return withinQuiet(now, start, end);
    }
    static boolean withinQuiet(int now, int start, int end) {
        return start != end && (start < end ? now >= start && now < end : now >= start || now < end);
    }
    static JSONObject read(Context context) throws Exception {
        SharedPreferences p = prefs(context);
        JSONObject o = new JSONObject(), types = new JSONObject();
        for (String type : TYPES) types.put(type, p.getBoolean(type, true));
        o.put("types", types); o.put("quiet", p.getBoolean("quiet", true));
        o.put("quietStart", clock(p.getInt("quietStart", 1320)));
        o.put("quietEnd", clock(p.getInt("quietEnd", 420)));
        o.put("departure", clock(p.getInt("departure", 480)));
        o.put("returnTime", clock(p.getInt("returnTime", 1080)));
        o.put("poolTomorrowTime", clock(p.getInt("poolTomorrowTime", 1140)));
        return o;
    }
    static void save(Context context, JSONObject o) {
        SharedPreferences.Editor e = prefs(context).edit();
        JSONObject types = o.optJSONObject("types");
        if (types != null) for (String type : TYPES) if (types.has(type)) e.putBoolean(type, types.optBoolean(type, true));
        if (o.has("quiet")) e.putBoolean("quiet", o.optBoolean("quiet", true));
        for (String key : new String[]{"quietStart", "quietEnd", "departure", "returnTime", "poolTomorrowTime"}) {
            if (o.has(key)) e.putInt(key, minutes(o.optString(key), prefs(context).getInt(key, 0)));
        }
        e.apply();
    }
}
