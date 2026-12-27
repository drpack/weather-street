package io.github.drpack.weatherstreet;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;

/** Hourly pool rules, matching WeatherTools.poolStatusAt. Times are Unix seconds. */
final class PoolForecast {
    static final class Period {
        final long start;
        long end;
        Period(long start) { this.start = start; this.end = start + 3600; }
    }

    static boolean comfortable(long time, TimeZone zone, double temp, double wind, double gust, int code) {
        if (!Double.isFinite(temp) || !Double.isFinite(wind) || !Double.isFinite(gust)
                || wind < 0 || gust < 0 || code == 95 || code == 96 || code == 97 || code == 99) return false;
        Calendar local = Calendar.getInstance(zone);
        local.setTimeInMillis(time * 1000);
        int month = local.get(Calendar.MONTH), day = local.get(Calendar.DAY_OF_MONTH), hour = local.get(Calendar.HOUR_OF_DAY);
        int open = month == Calendar.JANUARY && day == 1 ? 14 : 7;
        int close = month == Calendar.DECEMBER && day == 31 ? 12 : 22;
        if (hour < open || hour >= close) return false;
        long t = Math.round(temp);
        int maxWind, maxGust;
        if (t >= -33 && t <= -15) { maxWind = 5; maxGust = 10; }
        else if (t >= -14 && t <= -5) { maxWind = 10; maxGust = 15; }
        else if (t >= -4 && t <= 5) { maxWind = 15; maxGust = 25; }
        else if (t >= 6 && t <= 43) { maxWind = 20; maxGust = 30; }
        else return false;
        // Match the whole km/h values shown in the interface and used by the web rules.
        return Math.round(wind) <= maxWind && Math.round(gust) <= maxGust;
    }

    static List<Period> periods(long[] times, double[] temps, double[] winds, double[] gusts,
            int[] codes, TimeZone zone) {
        List<Period> result = new ArrayList<>();
        Period active = null;
        for (int i = 0; i < times.length; i++) {
            boolean ok = i < temps.length && i < winds.length && i < gusts.length && i < codes.length
                    && codes[i] >= 0 && comfortable(times[i], zone, temps[i], winds[i], gusts[i], codes[i]);
            if (!ok) { active = null; continue; }
            if (active == null || active.end != times[i]) {
                active = new Period(times[i]);
                result.add(active);
            } else active.end = times[i] + 3600;
        }
        return result;
    }
}
