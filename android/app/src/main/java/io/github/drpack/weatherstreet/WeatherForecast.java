package io.github.drpack.weatherstreet;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;
import java.util.TimeZone;

final class WeatherForecast {
    final JSONObject hourly;
    final JSONObject daily;
    final TimeZone zone;
    final long[] times;
    private WeatherForecast(JSONObject data) throws Exception {
        hourly = data.getJSONObject("hourly"); daily = data.optJSONObject("daily");
        zone = TimeZone.getTimeZone(data.getString("timezone"));
        JSONArray t = hourly.getJSONArray("time"); times = new long[t.length()];
        for (int i = 0; i < times.length; i++) times[i] = t.optLong(i, 0);
    }
    static JSONObject get(String url) throws Exception {
        HttpURLConnection conn = (HttpURLConnection)new URL(url).openConnection();
        conn.setConnectTimeout(15000); conn.setReadTimeout(15000);
        try {
            StringBuilder body = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line; while ((line = r.readLine()) != null) body.append(line);
            }
            return new JSONObject(body.toString());
        } finally { conn.disconnect(); }
    }
    static String coordinates(String config) {
        String[] parts = config.split(",");
        if (parts.length != 3) throw new IllegalArgumentException("Invalid location");
        return "latitude=" + Double.parseDouble(parts[0]) + "&longitude=" + Double.parseDouble(parts[1]);
    }
    static WeatherForecast fetch(String config) throws Exception {
        return new WeatherForecast(get("https://api.open-meteo.com/v1/forecast?" + coordinates(config)
                + "&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,weather_code,precipitation,rain,showers,snowfall,"
                + "soil_temperature_0cm,relative_humidity_2m,uv_index&wind_speed_unit=kmh&timezone=auto"
                + "&daily=sunrise,sunset&timeformat=unixtime&past_hours=18&forecast_hours=73"));
    }
    double value(String key, int index) {
        JSONArray a = hourly.optJSONArray(key);
        return a == null || index < 0 || index >= a.length() || a.isNull(index) ? Double.NaN : a.optDouble(index, Double.NaN);
    }
    int code(int i) { double n = value("weather_code", i); return Double.isFinite(n) ? (int)n : -1; }
    int index(long now) {
        int i = -1;
        for (int j = 0; j < times.length && times[j] <= now; j++) i = j;
        return i;
    }
    static boolean in(int code, int... values) {
        for (int value : values) if (code == value) return true;
        return false;
    }
    boolean rain(int i) {
        return in(code(i), 51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99)
                || value("rain", i) > 0 || value("showers", i) > 0;
    }
    boolean snow(int i) { return in(code(i), 71,73,75,77,85,86) || value("snowfall", i) > 0; }
    boolean storm(int i) { return in(code(i), 95,96,97,99); }
    boolean ice(int i) {
        if (in(code(i), 48,56,57,66,67)) return true;
        double ground = value("soil_temperature_0cm", i), humidity = value("relative_humidity_2m", i);
        if (!Double.isFinite(ground) || ground > 1) return false;
        if (ground <= 0 && (rain(i) || snow(i) && ground >= -2 || ground >= -5 && humidity >= 75)) return true;
        for (int j = i - 1; j >= 0 && times[i] - times[j] <= 12 * 3600; j--) {
            if (value("soil_temperature_0cm", j) > 2) break;
            if (rain(j) && value("soil_temperature_0cm", j) <= 0 && ground <= 0) return true;
        }
        return false;
    }
    Calendar local(long time) {
        Calendar c = Calendar.getInstance(zone); c.setTimeInMillis(time * 1000); return c;
    }
    String day(long time) {
        Calendar c = local(time);
        return c.get(Calendar.YEAR) + "-" + c.get(Calendar.DAY_OF_YEAR);
    }
    String clock(long time) {
        Calendar c = local(time);
        return String.format(java.util.Locale.ROOT, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }
    java.util.List<PoolForecast.Period> periods() {
        int n = times.length; double[] t = new double[n], w = new double[n], g = new double[n]; int[] codes = new int[n];
        for (int i = 0; i < n; i++) {
            t[i] = value("temperature_2m", i); w[i] = value("wind_speed_10m", i);
            g[i] = value("wind_gusts_10m", i); codes[i] = code(i);
        }
        return PoolForecast.periods(times, t, w, g, codes, zone);
    }
}
