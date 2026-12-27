package io.github.drpack.weatherstreet;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.UUID;

@CapacitorPlugin(name = "NotificationInbox")
public class NotificationInboxPlugin extends Plugin {
    private static final String EXTRA = "weather_notification_summary";
    static PendingIntent open(Context context, JSONArray items, long time) {
        JSONObject summary = new JSONObject();
        try { summary.put("items", items); summary.put("time", time); } catch (Exception ignored) {}
        Intent intent = new Intent(context, MainActivity.class)
                .setAction("io.github.drpack.weatherstreet.OPEN_NOTIFICATION")
                .setData(Uri.parse("weather-street://notification/" + UUID.randomUUID()))
                .putExtra(EXTRA, summary.toString())
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    @Override protected void handleOnNewIntent(Intent intent) {
        if (intent != null && intent.hasExtra(EXTRA)) notifyListeners("opened", new JSObject(), true);
    }
    @PluginMethod public void takeOpened(PluginCall call) {
        try {
            Intent intent = getActivity().getIntent();
            String value = intent == null ? null : intent.getStringExtra(EXTRA);
            if (intent != null) intent.removeExtra(EXTRA);
            JSObject result = new JSObject();
            if (value != null) result.put("summary", new JSObject(value));
            call.resolve(result);
        } catch (Exception e) { call.reject("Не удалось открыть сводку"); }
    }
}
