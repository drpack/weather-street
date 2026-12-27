package io.github.drpack.weatherstreet;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(WeatherMonitorPlugin.class);
        registerPlugin(AppUpdaterPlugin.class);
        super.onCreate(state);
    }
}
