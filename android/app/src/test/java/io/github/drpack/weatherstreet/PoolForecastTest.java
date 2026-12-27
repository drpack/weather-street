package io.github.drpack.weatherstreet;

import org.junit.Test;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;
import static org.junit.Assert.*;

public class PoolForecastTest {
    private final TimeZone zone = TimeZone.getTimeZone("Europe/Moscow");
    private long time(int month, int day, int hour) {
        Calendar c = Calendar.getInstance(zone);
        c.clear(); c.set(2026, month - 1, day, hour, 0, 0);
        return c.getTimeInMillis() / 1000;
    }
    @Test public void thresholdsAndStorms() {
        long t = time(12, 26, 15);
        assertTrue(PoolForecast.comfortable(t, zone, -15, 5, 10, 0));
        assertTrue(PoolForecast.comfortable(t, zone, -15, 5.49, 10.49, 0));
        assertFalse(PoolForecast.comfortable(t, zone, -15, 5.5, 10, 0));
        assertFalse(PoolForecast.comfortable(t, zone, -15, 5, 10.5, 0));
        assertFalse(PoolForecast.comfortable(t, zone, -15, 6, 10, 0));
        assertTrue(PoolForecast.comfortable(t, zone, -4, 15, 25, 0));
        assertFalse(PoolForecast.comfortable(t, zone, 6, 20, 31, 0));
        assertFalse(PoolForecast.comfortable(t, zone, 20, 2, 3, 95));
        assertFalse(PoolForecast.comfortable(t, zone, Double.NaN, 2, 3, 0));
    }
    @Test public void holidayHoursAndPeriods() {
        assertTrue(PoolForecast.comfortable(time(12, 31, 11), zone, 10, 1, 2, 0));
        assertFalse(PoolForecast.comfortable(time(12, 31, 12), zone, 10, 1, 2, 0));
        assertFalse(PoolForecast.comfortable(time(1, 1, 13), zone, 10, 1, 2, 0));
        assertTrue(PoolForecast.comfortable(time(1, 1, 14), zone, 10, 1, 2, 0));
        long a = time(12, 26, 14);
        List<PoolForecast.Period> p = PoolForecast.periods(new long[]{a,a+3600,a+7200,a+10800},
                new double[]{10,10,10,10}, new double[]{1,1,30,1}, new double[]{2,2,2,2},
                new int[]{0,0,0,0}, zone);
        assertEquals(2, p.size()); assertEquals(a, p.get(0).start);
        assertEquals(a+7200, p.get(0).end); assertEquals(a+10800, p.get(1).start);
    }
}
