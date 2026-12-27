package io.github.drpack.weatherstreet;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(name = "DeviceLocation", permissions = {
        @Permission(alias = "location", strings = {Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION})
})
public class DeviceLocationPlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private LocationListener listener;
    private Runnable timeout;
    private PluginCall pending;
    private boolean granted(String permission) {
        return ContextCompat.checkSelfPermission(getContext(), permission) == PackageManager.PERMISSION_GRANTED;
    }
    private boolean allowed() {
        return granted(Manifest.permission.ACCESS_COARSE_LOCATION) || granted(Manifest.permission.ACCESS_FINE_LOCATION);
    }
    private LocationManager manager() { return (LocationManager)getContext().getSystemService(Context.LOCATION_SERVICE); }
    private boolean enabled(LocationManager lm, String provider) {
        try { return lm != null && lm.isProviderEnabled(provider); } catch (Exception e) { return false; }
    }
    private JSObject status() {
        LocationManager lm = manager();
        JSObject result = new JSObject();
        result.put("granted", allowed());
        result.put("servicesEnabled", enabled(lm, LocationManager.NETWORK_PROVIDER) || enabled(lm, "fused")
                || enabled(lm, LocationManager.GPS_PROVIDER) && granted(Manifest.permission.ACCESS_FINE_LOCATION));
        return result;
    }
    @PluginMethod public void getStatus(PluginCall call) { call.resolve(status()); }
    @PluginMethod public void requestAccess(PluginCall call) {
        if (allowed()) { call.resolve(status()); return; }
        requestPermissionForAlias("location", call, "locationPermissionResult");
    }
    @PermissionCallback private void locationPermissionResult(PluginCall call) { call.resolve(status()); }
    private void finish(Location location, String error) {
        PluginCall call = pending;
        if (call == null) return;
        pending = null;
        if (timeout != null) main.removeCallbacks(timeout);
        if (listener != null) {
            try { manager().removeUpdates(listener); } catch (Exception ignored) {}
        }
        listener = null; timeout = null;
        if (location == null) { call.reject("Не удалось определить местоположение", error); return; }
        JSObject coords = new JSObject(), result = new JSObject();
        coords.put("latitude", location.getLatitude()); coords.put("longitude", location.getLongitude());
        coords.put("accuracy", location.getAccuracy());
        result.put("coords", coords); result.put("timestamp", location.getTime()); call.resolve(result);
    }
    private boolean fresh(Location location) {
        if (location == null) return false;
        long age = SystemClock.elapsedRealtimeNanos() - location.getElapsedRealtimeNanos();
        return age >= 0 && age <= 300L * 1000000000L;
    }
    @PluginMethod public void locate(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!allowed()) { call.reject("Нет доступа к местоположению", "PERMISSION_DENIED"); return; }
            LocationManager lm = manager();
            if (lm == null) { call.reject("Служба местоположения недоступна", "LOCATION_UNAVAILABLE"); return; }
            if (pending != null) finish(null, "CANCELLED");
            java.util.List<String> providers = new java.util.ArrayList<>();
            if (enabled(lm, LocationManager.NETWORK_PROVIDER)) providers.add(LocationManager.NETWORK_PROVIDER);
            if (enabled(lm, "fused")) providers.add("fused");
            if (enabled(lm, LocationManager.GPS_PROVIDER) && granted(Manifest.permission.ACCESS_FINE_LOCATION))
                providers.add(LocationManager.GPS_PROVIDER);
            if (providers.isEmpty()) { call.reject("Служба местоположения выключена", "LOCATION_DISABLED"); return; }
            Location cached = null;
            for (String provider : providers) {
                try {
                    Location l = lm.getLastKnownLocation(provider);
                    if (fresh(l) && (cached == null || l.getElapsedRealtimeNanos() > cached.getElapsedRealtimeNanos())) cached = l;
                } catch (Exception ignored) {}
            }
            pending = call;
            if (cached != null) { finish(cached, null); return; }
            listener = new LocationListener() {
                @Override public void onLocationChanged(Location location) { if (this == listener) finish(location, null); }
                @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
                @Override public void onProviderEnabled(String provider) {}
                @Override public void onProviderDisabled(String provider) {}
            };
            int started = 0;
            for (String provider : providers) {
                try { lm.requestLocationUpdates(provider, 0L, 0f, listener, Looper.getMainLooper()); started++; }
                catch (Exception ignored) {}
            }
            if (started == 0) { finish(null, "LOCATION_UNAVAILABLE"); return; }
            timeout = () -> finish(null, "LOCATION_TIMEOUT");
            main.postDelayed(timeout, 18000);
        });
    }
    @Override protected void handleOnDestroy() {
        main.post(() -> finish(null, "CANCELLED"));
        super.handleOnDestroy();
    }
}
