package io.github.drpack.weatherstreet;

import org.junit.Test;
import java.util.TimeZone;
import java.util.List;
import static org.junit.Assert.*;

public class SunTimesTest {
    @Test public void selectsFollowingSunriseAndSubtractsEightHours() {
        List<SunTimes.Event> events = SunTimes.events(new long[]{100000, 186400},
                new long[]{60000, 150000, 236400}, 90000);
        assertEquals(2, events.size());
        assertEquals(150000, events.get(0).sunrise);
        assertEquals(150000 - 28800, events.get(0).bedtime());
    }
    @Test public void noNotificationWithoutFollowingSunrise() {
        assertTrue(SunTimes.events(new long[]{100000}, new long[]{0, 90000}, 90000).isEmpty());
        assertTrue(SunTimes.events(new long[]{100000}, new long[]{200000}, 90000).isEmpty());
    }
    @Test public void bedtimeUsesLocationTime() {
        assertEquals("Сейчас закат. Чтобы проснуться с рассветом в 06:00, ложись спать сегодня в 22:00 — это 8 часов сна.",
                SunTimes.message(18 * 3600, 30 * 3600, TimeZone.getTimeZone("UTC")));
    }
}
