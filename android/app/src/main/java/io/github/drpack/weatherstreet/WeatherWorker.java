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
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class WeatherWorker extends Worker {
    public WeatherWorker(@NonNull Context context, @NonNull WorkerParameters params) { super(context, params); }
    private static boolean codeIn(int code, int... values) {
        for (int value : values) if (value == code) return true;
        return false;
    }
    // CSV parser also handles quoted fields and embedded newlines.
    static java.util.List<java.util.List<String>> readCsv(Context context) throws Exception {
        StringBuilder text = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                context.getAssets().open("public/odezhda_po_pogode.csv"), StandardCharsets.UTF_8))) {
            char[] buffer = new char[8192]; int n;
            while ((n = reader.read(buffer)) != -1) text.append(buffer, 0, n);
        }
        java.util.List<java.util.List<String>> rows = new java.util.ArrayList<>();
        java.util.List<String> row = new java.util.ArrayList<>();
        StringBuilder field = new StringBuilder(); boolean quoted = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '"') {
                if (quoted && i + 1 < text.length() && text.charAt(i + 1) == '"') { field.append('"'); i++; }
                else quoted = !quoted;
            } else if (!quoted && (c == ';' || c == '\n')) {
                row.add(field.toString().replace("\r", "")); field.setLength(0);
                if (c == '\n') { rows.add(row); row = new java.util.ArrayList<>(); }
            } else field.append(c);
        }
        return rows;
    }
    private static int amount(java.util.List<String> row, boolean car) {
        try { return Integer.parseInt(row.get(car ? 9 : 8)); } catch (Exception e) { return 0; }
    }
    static int effectiveTemperature(double temp, double wind, double gust, boolean wet, boolean snow, boolean car,
            java.util.List<java.util.List<String>> rows) {
        int adjustment = 0, gustAdjustment = 0, precipitation = 0;
        for (java.util.List<String> row : rows) {
            if (row.size() < 10 || !row.get(0).equals("Правило")) continue;
            String category = row.get(6), condition = row.get(7);
            if (category.equals("Средний ветер")) {
                int min = 0, max = 9;
                if (condition.startsWith("10")) { min = 10; max = 19; }
                else if (condition.startsWith("20")) { min = 20; max = 29; }
                else if (condition.startsWith("30")) { min = 30; max = 39; }
                else if (condition.startsWith("40")) { min = 40; max = Integer.MAX_VALUE; }
                if (wind >= min && wind <= max) adjustment = amount(row, car);
            } else if (category.equals("Порывы ветра")) {
                double delta = Math.max(0, gust - wind);
                if (condition.contains("15–24") && delta >= 15 && delta <= 24 ||
                    condition.contains("25 км") && delta >= 25) gustAdjustment = amount(row, car);
            } else if (category.equals("Осадки")) {
                if (snow && temp > 5 && condition.startsWith("Снег выше") ||
                    snow && temp <= 5 && temp >= -1 && condition.startsWith("Мокрый снег") ||
                    snow && temp < -1 && condition.startsWith("Сухой снег") ||
                    !snow && wet && temp <= 15 && condition.startsWith("Дождь или промокшая") ||
                    !snow && wet && temp > 15 && temp <= 25 && condition.startsWith("Дождь, +16"))
                    precipitation = amount(row, car);
            }
        }
        adjustment += gustAdjustment;
        if (temp > 25) adjustment = 0;
        else if (temp > 15) adjustment = Math.min(adjustment, car ? 1 : 2);
        return Math.max(-33, Math.min(43, (int)Math.floor(temp - adjustment - precipitation)));
    }
    @NonNull @Override public Result doWork() {
        Context context = getApplicationContext();
        SharedPreferences prefs = WeatherMonitorPlugin.prefs(context);
        if (!prefs.getBoolean("enabled", false)) return Result.success();
        String config = prefs.getString("config", "");
        PoolWorker.refresh(context);
        try {
            WeatherForecast forecast = WeatherForecast.fetch(config);
            if (!prefs.getBoolean("enabled", false) || !config.equals(prefs.getString("config", ""))) return Result.success();
            long now = System.currentTimeMillis() / 1000;
            WeatherAlerts.evaluate(context, config, forecast, now, readCsv(context));
            EveningWorker.schedule(context, config, forecast, now);
            SunAlerts.schedule(context, config, forecast, now);
            if (NotificationSettings.enabled(context, "air")) WeatherAlerts.air(context, config, forecast, now);
            return Result.success();
        } catch (Exception e) { return Result.retry(); }
    }
}
