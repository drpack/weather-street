package io.github.drpack.weatherstreet;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(WeatherMonitorPlugin.class);
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(DeviceLocationPlugin.class);
        super.onCreate(state);
    }
}
