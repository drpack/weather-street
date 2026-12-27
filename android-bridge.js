import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
if (Capacitor.isNativePlatform()) {
  window.WeatherStreetNative = {
    geolocation: Geolocation,
    notifications: LocalNotifications,
    monitor: registerPlugin('WeatherMonitor'),
    updater: registerPlugin('AppUpdater'),
    location: registerPlugin('DeviceLocation'),
    inbox: registerPlugin('NotificationInbox')
  };
}
