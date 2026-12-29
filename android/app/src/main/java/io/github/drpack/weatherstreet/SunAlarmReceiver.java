package io.github.drpack.weatherstreet;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import java.util.TimeZone;

public class SunAlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        if (!SunAlerts.ACTION.equals(intent.getAction())) {
            SunAlerts.restore(context);
            return;
        }
        String config = intent.getStringExtra("config");
        long sunset = intent.getLongExtra("sunset", 0), sunrise = intent.getLongExtra("sunrise", 0);
        long now = System.currentTimeMillis() / 1000;
        if (config == null || !config.equals(WeatherMonitorPlugin.prefs(context).getString("config", ""))
                || sunset <= 0 || sunrise <= sunset || now < sunset || now > sunset + 3600) return;
        TimeZone zone = TimeZone.getTimeZone(intent.getStringExtra("zone") == null ? "UTC" : intent.getStringExtra("zone"));
        String message = SunTimes.message(sunset, sunrise, zone);
        NotificationHub.postImmediate(context, "sunBedtime", "sunset-" + sunset, message);
    }
}
