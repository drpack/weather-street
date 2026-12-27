package io.github.drpack.weatherstreet;

import org.junit.Test;
import static org.junit.Assert.*;

public class NotificationSettingsTest {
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
