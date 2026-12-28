package io.github.drpack.weatherstreet;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "WeatherMonitor")
public class WeatherMonitorPlugin extends Plugin {
    static final String PREFS = "weather_monitor";
    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
    @PluginMethod public void getState(PluginCall call) {
        JSObject result = new JSObject();
        result.put("enabled", prefs(getContext()).getBoolean("enabled", false));
        call.resolve(result);
    }
    @PluginMethod public void getNotificationSettings(PluginCall call) {
        try { call.resolve(new JSObject(NotificationSettings.read(getContext()).toString())); }
        catch (Exception e) { call.reject("Cannot read settings"); }
    }
    @PluginMethod public void setNotificationSettings(PluginCall call) {
        try {
            NotificationSettings.save(getContext(), call.getData());
            EveningWorker.cancel(getContext());
            if (prefs(getContext()).getBoolean("enabled", false)) {
                Constraints network = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
                WorkManager.getInstance(getContext()).enqueueUniqueWork("settings-refresh", ExistingWorkPolicy.REPLACE,
                        new OneTimeWorkRequest.Builder(WeatherWorker.class).setConstraints(network).build());
            }
            call.resolve();
        } catch (Exception e) { call.reject("Cannot save settings"); }
    }
    @PluginMethod public void configure(PluginCall call) {
        Double lat = call.getDouble("latitude"), lon = call.getDouble("longitude");
        String mode = call.getString("mode", "walk");
        if (lat == null || lon == null || !Double.isFinite(lat) || !Double.isFinite(lon)
                || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
            call.reject("Invalid coordinates"); return;
        }
        SharedPreferences p = prefs(getContext());
        String key = lat + "," + lon + "," + ("pool".equals(mode) ? "pool" : "car".equals(mode) ? "car" : "walk");
        if (!key.equals(p.getString("config", ""))) {
            p.edit().putString("config", key).remove("last").remove("pool-delivered").remove("alert-outfit").remove("alert-outfit-items")
                    .remove("alert-ice").remove("pool-forecast").apply();
            PoolWorker.cancel(getContext());
            EveningWorker.cancel(getContext());
            PoolWorker.refresh(getContext());
        }
        call.resolve();
    }
    @PluginMethod public void setEnabled(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        SharedPreferences p = prefs(getContext());
        if (enabled && !p.contains("config")) { call.reject("Select a location first"); return; }
        p.edit().putBoolean("enabled", enabled).remove("last").remove("pool-delivered").apply();
        WorkManager manager = WorkManager.getInstance(getContext());
        if (enabled) {
            Constraints constraints = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
            manager.enqueueUniquePeriodicWork("weather-monitor", ExistingPeriodicWorkPolicy.UPDATE,
                new PeriodicWorkRequest.Builder(WeatherWorker.class, 30, TimeUnit.MINUTES)
                    .setConstraints(constraints).build());
            manager.enqueueUniqueWork("weather-monitor-initial", ExistingWorkPolicy.REPLACE,
                new OneTimeWorkRequest.Builder(WeatherWorker.class).setConstraints(constraints).build());
            PoolWorker.refresh(getContext());
        } else {
            PoolWorker.cancel(getContext());
            EveningWorker.cancel(getContext());
            manager.cancelUniqueWork("weather-monitor");
            manager.cancelUniqueWork("weather-monitor-initial");
        }
        call.resolve();
    }
}
