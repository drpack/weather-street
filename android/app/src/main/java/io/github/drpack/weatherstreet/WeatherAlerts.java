package io.github.drpack.weatherstreet;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

final class WeatherAlerts {
    private static String conditions(WeatherForecast f, int i) {
        double t = f.value("temperature_2m", i), w = f.value("wind_speed_10m", i), g = f.value("wind_gusts_10m", i);
        if (!Double.isFinite(t) || !Double.isFinite(w) || !Double.isFinite(g)) return "";
        return "По прогнозу к " + f.clock(f.times[i]) + " · воздух " + Math.round(t) + " °C, ветер "
                + Math.round(w) + " км/ч, порывы " + Math.round(g) + " км/ч.";
    }
    private static String withConditions(String detail, WeatherForecast f, int i) {
        String weather = conditions(f, i);
        return detail.isEmpty() ? weather : weather.isEmpty() ? detail : detail + "\n" + weather;
    }
    private static java.util.List<String> items(Context c, WeatherForecast f, int i, String mode,
            List<List<String>> rows, String code, org.json.JSONObject catalog) {
        int effective = WeatherWorker.effectiveTemperature(f.value("temperature_2m", i), f.value("wind_speed_10m", i),
                f.value("wind_gusts_10m", i), f.rain(i), f.snow(i), !mode.equals("walk"), rows);
        return OutfitSummary.labelsAt(catalog, effective, mode, code);
    }
    private static String modeOutfit(WeatherForecast f, int i, String mode, List<List<String>> rows) {
        String code = outfit(f, i, !mode.equals("walk"), rows);
        return mode.equals("pool") && code.startsWith("C") ? "P" + code.substring(1) : code;
    }
    static String outfit(WeatherForecast f, int i, boolean car, List<List<String>> rows) {
        double t = f.value("temperature_2m", i), w = f.value("wind_speed_10m", i), g = f.value("wind_gusts_10m", i);
        if (!Double.isFinite(t) || !Double.isFinite(w) || !Double.isFinite(g)) return "";
        int effective = WeatherWorker.effectiveTemperature(t, w, g, f.rain(i), f.snow(i), car, rows);
        for (List<String> row : rows) if (row.size() > 5 && row.get(0).equals("Комплект")
                && row.get(1).equals(String.valueOf(effective))) return row.get(car ? 4 : 2);
        return "";
    }
    private static boolean feature(WeatherForecast f, String type, int i) {
        if (i < 0 || i >= f.times.length) return false;
        switch (type) {
            case "rain": return f.rain(i);
            case "snow": return f.snow(i);
            case "storm": return f.storm(i);
            case "ice": return f.ice(i);
            case "wind": return f.value("wind_speed_10m", i) >= 20;
            case "gust": return f.value("wind_gusts_10m", i) >= 35;
            case "uv": return f.value("uv_index", i) >= 6;
            default: return false;
        }
    }
    private static String label(String type) {
        switch (type) {
            case "rain": return "Дождь. Возьми зонт или дождевик";
            case "snow": return "Снег. Проверь обувь";
            case "storm": return "Гроза. По возможности останься в помещении";
            case "ice": return "Возможен гололёд. Осторожно на улице";
            case "wind": return "Сильный ветер. Проверь куртку и снуд";
            case "gust": return "Сильные порывы ветра";
            default: return "Высокий УФ-индекс. Пригодится защита от солнца";
        }
    }
    static void evaluate(Context c, String config, WeatherForecast f, long now, List<List<String>> rows) {
        int index = f.index(now);
        if (index < 0) return;
        String mode = config.endsWith(",pool") ? "pool" : config.endsWith(",car") ? "car" : "walk";
        SharedPreferences p = WeatherMonitorPlugin.prefs(c);
        String current = modeOutfit(f, index, mode, rows), previous = p.getString("alert-outfit", "");
        org.json.JSONObject catalog = OutfitSummary.load(c);
        java.util.List<String> currentItems = current.isEmpty() ? new ArrayList<>() : items(c, f, index, mode, rows, current, catalog);
        java.util.List<String> previousItems = OutfitSummary.saved(p.getString("alert-outfit-items", ""), catalog, previous);
        if (!current.isEmpty() && !previous.isEmpty() && !current.equals(previous))
            NotificationHub.add(c, "outfit", "outfit-" + f.times[index] + "-" + current,
                    "Комплект " + previous + " → " + current,
                    withConditions(OutfitSummary.difference(previousItems, currentItems), f, index));
        if (!current.isEmpty()) p.edit().putString("alert-outfit", current)
                .putString("alert-outfit-items", new JSONArray(currentItems).toString()).apply();
        boolean wasIce = p.getBoolean("alert-ice", f.ice(index));
        if (wasIce && !f.ice(index)) NotificationHub.add(c, "ice", "ice-end-" + f.times[index], "Признаки гололёда больше не обнаружены.");
        p.edit().putBoolean("alert-ice", f.ice(index)).apply();
        for (String type : new String[]{"rain","snow","storm","ice","wind","gust","uv"}) {
            long horizon = type.equals("storm") ? 7200 : 3600;
            for (int i = Math.max(1, index - 1); i < f.times.length && f.times[i] <= now + horizon; i++) {
                if (!feature(f, type, i) || feature(f, type, i - 1)) continue;
                if (f.times[i] + 3600 <= now) continue;
                String when = f.times[i] <= now ? "Сейчас · " : "Около " + f.clock(f.times[i]) + " · ";
                NotificationHub.add(c, type, type + "-" + f.times[i], when + label(type), conditions(f, i));
                break;
            }
        }
        for (int i = index + 1; i < f.times.length && f.times[i] <= now + 3 * 3600; i++) {
            double change = f.value("temperature_2m", i) - f.value("temperature_2m", index);
            if (change <= -5 || change >= 5) {
                String type = change < 0 ? "cold" : "warm";
                NotificationHub.add(c, type, type + "-" + f.day(now),
                        (change < 0 ? "Ожидается похолодание" : "Ожидается потепление") + " к " + f.clock(f.times[i])
                                + " на " + Math.round(Math.abs(change)) + " °C", conditions(f, i));
                break;
            }
        }
        for (int i = index + 1; i < f.times.length && f.times[i] <= now + 3600; i++) {
            double wind = f.value("wind_speed_10m", i), currentWind = f.value("wind_speed_10m", index);
            if (wind >= 15 && wind - currentWind >= 10) {
                NotificationHub.add(c, "wind", "wind-rise-" + f.times[i], "К " + f.clock(f.times[i])
                        + " ветер усилится до " + Math.round(wind) + " км/ч. Проверь куртку и снуд.", conditions(f, i));
                break;
            }
        }
        for (int i = index + 1; i < f.times.length && f.times[i] <= now + 3600; i++) {
            String next = modeOutfit(f, i, mode, rows);
            if (!next.isEmpty() && !current.isEmpty() && !next.equals(current)) {
                NotificationHub.add(c, "outfitSoon", "outfit-soon-" + f.times[i] + "-" + next,
                        "К " + f.clock(f.times[i]) + " пригодится комплект " + next,
                        withConditions(OutfitSummary.difference(currentItems, items(c, f, i, mode, rows, next, catalog)), f, i));
                break;
            }
        }
        returnRain(c, f, now);
        pool(c, f, now);
    }
    private static int atMinute(WeatherForecast f, long day, int minute) {
        Calendar c = f.local(day); c.set(Calendar.HOUR_OF_DAY, minute / 60); c.set(Calendar.MINUTE, minute % 60);
        c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        return f.index(c.getTimeInMillis() / 1000);
    }
    private static void returnRain(Context c, WeatherForecast f, long now) {
        SharedPreferences s = NotificationSettings.prefs(c);
        int departure = s.getInt("departure", 480), back = s.getInt("returnTime", 1080);
        Calendar day = f.local(now);
        long start = atTime(f, now, departure);
        if (now < start - 3600 || now >= start + 3600 || back <= departure) return;
        int a = atMinute(f, now, departure), b = atMinute(f, now, back);
        if (a >= 0 && b >= 0 && !f.rain(a) && f.rain(b))
            NotificationHub.add(c, "returnRain", "return-rain-" + f.day(now),
                    "К " + NotificationSettings.clock(back) + " ожидается дождь. Возьми зонт на обратную дорогу.");
    }
    static long atTime(WeatherForecast f, long day, int minute) {
        Calendar c = f.local(day); c.set(Calendar.HOUR_OF_DAY, minute / 60); c.set(Calendar.MINUTE, minute % 60);
        c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0); return c.getTimeInMillis() / 1000;
    }
    private static void pool(Context c, WeatherForecast f, long now) {
        List<PoolForecast.Period> periods = f.periods();
        JSONArray next = new JSONArray();
        for (PoolForecast.Period p : periods) {
            if (p.end <= now || p.start > now + 48 * 3600) continue;
            next.put(new JSONArray().put(p.start).put(p.end));
            if (p.start <= now && p.end - now <= 3600 && f.day(p.start).equals(f.day(now))) {
                boolean last = true;
                for (PoolForecast.Period later : periods) if (later.start > p.start && f.day(later.start).equals(f.day(now))) last = false;
                if (last) NotificationHub.add(c, "poolEnd", "pool-end-" + p.end,
                        "Последний комфортный период сегодня закончится в " + f.clock(p.end));
            }
        }
        SharedPreferences prefs = WeatherMonitorPlugin.prefs(c);
        String previous = prefs.getString("pool-forecast", "");
        try {
            if (!previous.isEmpty()) {
                JSONArray old = new JSONArray(previous);
                boolean changed = false;
                for (int i = 0; i < old.length(); i++) {
                    JSONArray a = old.getJSONArray(i); long start = a.getLong(0), end = a.getLong(1);
                    if (start <= now + 3600 || start > now + 24 * 3600) continue;
                    boolean same = false;
                    for (int j = 0; j < next.length(); j++) {
                        JSONArray b = next.getJSONArray(j);
                        if (b.getLong(0) == start && b.getLong(1) == end) same = true;
                    }
                    if (!same) changed = true;
                }
                for (int i = 0; i < next.length(); i++) {
                    JSONArray a = next.getJSONArray(i); long start = a.getLong(0), end = a.getLong(1);
                    if (start <= now + 3600 || start > now + 24 * 3600) continue;
                    boolean same = false;
                    for (int j = 0; j < old.length(); j++) {
                        JSONArray b = old.getJSONArray(j);
                        if (b.getLong(0) == start && b.getLong(1) == end) same = true;
                    }
                    if (!same) changed = true;
                }
                if (changed) NotificationHub.add(c, "poolShift", "pool-shift-" + f.day(now) + "-" + next.toString(),
                        "Прогноз комфортных периодов плавания изменился.\n" + poolPeriodText(f, next));
            }
        } catch (Exception ignored) {}
        prefs.edit().putString("pool-forecast", next.toString()).apply();
    }
    static String poolPeriodText(WeatherForecast f, JSONArray periods) throws Exception {
        if (periods.length() == 0) return "В ближайшие 48 часов подходящих периодов нет.";
        java.text.SimpleDateFormat day = new java.text.SimpleDateFormat("EEE, d MMM", new java.util.Locale("ru"));
        day.setTimeZone(f.zone);
        StringBuilder text = new StringBuilder("Подходящие периоды");
        for (int i = 0; i < periods.length(); i++) {
            JSONArray period = periods.getJSONArray(i);
            long start = period.getLong(0), end = period.getLong(1);
            text.append("\n").append(day.format(new java.util.Date(start * 1000))).append(" · ")
                    .append(f.clock(start)).append("–").append(f.clock(end));
        }
        return text.toString();
    }
    static void air(Context c, String config, WeatherForecast f, long now) {
        try {
            org.json.JSONObject data = WeatherForecast.get("https://air-quality-api.open-meteo.com/v1/air-quality?"
                    + WeatherForecast.coordinates(config) + "&current=european_aqi,european_aqi_pm2_5,european_aqi_pm10,european_aqi_ozone,european_aqi_nitrogen_dioxide,european_aqi_sulphur_dioxide");
            org.json.JSONObject air = data.getJSONObject("current");
            double aqi = air.optDouble("european_aqi", Double.NaN);
            if (aqi >= 61) {
                String[] keys = {"european_aqi_pm2_5","european_aqi_pm10","european_aqi_ozone","european_aqi_nitrogen_dioxide","european_aqi_sulphur_dioxide"};
                String[] names = {"мелкие частицы PM₂.₅","частицы PM₁₀","озон","диоксид азота","диоксид серы"};
                int best = 0;
                for (int i = 1; i < keys.length; i++) if (air.optDouble(keys[i], 0) > air.optDouble(keys[best], 0)) best = i;
                NotificationHub.add(c, "air", "air-" + f.day(now), "Плохое качество воздуха · индекс " + Math.round(aqi)
                        + ". Среди загрязнителей: " + names[best] + ".");
            }
        } catch (Exception ignored) {}
    }
}
