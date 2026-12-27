package io.github.drpack.weatherstreet;

import org.junit.Test;
import static org.junit.Assert.*;

public class NotificationSettingsTest {
    @Test public void removedTypesAreDisabled() {
        assertFalse(NotificationSettings.supported("evening"));
        assertTrue(NotificationSettings.supported("poolTomorrow"));
    }
    @Test public void notificationTimeParsing() {
        assertEquals(19 * 60, NotificationSettings.minutes("19:00", 0));
        assertEquals(9 * 60 + 35, NotificationSettings.minutes("09:35", 0));
        assertEquals(1140, NotificationSettings.minutes("25:10", 1140));
        assertEquals("19:00", NotificationSettings.clock(1140));
    }
    @Test public void overnightQuietHours() {
        assertTrue(NotificationSettings.withinQuiet(22 * 60, 22 * 60, 7 * 60));
        assertTrue(NotificationSettings.withinQuiet(3 * 60, 22 * 60, 7 * 60));
        assertFalse(NotificationSettings.withinQuiet(7 * 60, 22 * 60, 7 * 60));
        assertFalse(NotificationSettings.withinQuiet(19 * 60, 22 * 60, 7 * 60));
    }
    @Test public void daytimeAndEqualBounds() {
        assertTrue(NotificationSettings.withinQuiet(13 * 60, 12 * 60, 14 * 60));
        assertFalse(NotificationSettings.withinQuiet(14 * 60, 12 * 60, 14 * 60));
        assertFalse(NotificationSettings.withinQuiet(12 * 60, 12 * 60, 12 * 60));
    }
}
