package io.github.drpack.weatherstreet;

import java.util.ArrayList;
import java.util.List;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;

final class SunTimes {
    static final class Event {
        final long sunset, sunrise;
        Event(long sunset, long sunrise) { this.sunset = sunset; this.sunrise = sunrise; }
        long bedtime() { return sunrise - 8 * 3600; }
    }
    static List<Event> events(long[] sunsets, long[] sunrises, long now) {
        List<Event> result = new ArrayList<>();
        for (long sunset : sunsets) {
            if (sunset <= now || sunset > now + 3 * 86400L) continue;
            long next = Long.MAX_VALUE;
            for (long sunrise : sunrises) if (sunrise > sunset && sunrise < next) next = sunrise;
            if (next != Long.MAX_VALUE && next - sunset <= 86400L) result.add(new Event(sunset, next));
        }
        return result;
    }
    private static Calendar local(long time, TimeZone zone) {
        Calendar c = Calendar.getInstance(zone); c.setTimeInMillis(time * 1000); return c;
    }
    private static String clock(Calendar c) {
        return String.format(Locale.ROOT, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }
    static String message(long sunset, long sunrise, TimeZone zone) {
        long bedtime = sunrise - 8 * 3600;
        Calendar s = local(sunset, zone), b = local(bedtime, zone), r = local(sunrise, zone);
        boolean sameDay = s.get(Calendar.YEAR) == b.get(Calendar.YEAR)
                && s.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR);
        String when = sameDay ? "сегодня" : "в " + b.get(Calendar.DAY_OF_MONTH) + " число";
        if (bedtime <= sunset) return "Сейчас закат. Чтобы проснуться с рассветом в " + clock(r)
                + ", для 8 часов сна нужно было лечь в " + clock(b) + ".";
        return "Сейчас закат. Чтобы проснуться с рассветом в " + clock(r)
                + ", ложись спать " + when + " в " + clock(b) + " — это 8 часов сна.";
    }
}
