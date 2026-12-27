# Android

The Android project uses Capacitor 7 and bundles the same character, wardrobe and web interface. The website continues to work independently.

## Build

Install Node.js 20+, JDK 21 and Android SDK Platform 35 / Build Tools 35. Set `ANDROID_HOME` and `JAVA_HOME` to the SDK and JDK directories.

1. Run `npm ci`.
2. Run `node scripts/build-android-web.cjs`.
3. Run `npx cap sync android`.
4. For a debug build, run `android/gradlew.bat -p android :app:assembleDebug` on Windows.

For a signed release, set `WEATHER_KEYSTORE` to the absolute path of the JKS and `WEATHER_KEY_PASSWORD` to its password, then run `android/gradlew.bat -p android :app:assembleRelease`. The alias is `weather-street`. Keep the signing key and password private and backed up. Android updates must use the same signing key.

The public download is assembled by `build_static.js` from the checked parts in `downloads/apk-parts`. After signing a new release, run `node scripts/split-apk.cjs PATH_TO_APK` and remove obsolete parts from older releases before publishing. The manifest contains the APK SHA-256.

The current release uses a verified delta against the original APK parts to reuse unchanged assets. To update this delta, run `node scripts/apk-delta.cjs PATH_TO_APK` and publish `downloads/apk-delta` together with the original parts. The build verifies both checksums. If replacing the base instead, remove the delta first.

## Weather notifications

In the Android app, select a location and enable “Уведомления о погоде”. The app requests notification permission and checks Open-Meteo in the background for changes to the recommended outfit or signs of ice. It uses the last selected location and travel mode. WorkManager requests checks every 30 minutes; Android may delay them under battery restrictions. No separate push server is required. Ice detection in the background is an estimate based on current conditions and can differ from the site's history-based calculation.

Pool notifications use the same setting. The app schedules a notification one hour before each upcoming comfortable period, using the pool opening hours, wind and temperature thresholds, and thunderstorm rule. The forecast is checked again before notifying. Android may delay background work, so delivery is best effort. If a period is discovered less than an hour ahead, the notification can arrive immediately. No notification is sent for an already started period.

Notification settings in the Android app control each alert type and quiet hours. Quiet hours default to 22:00–07:00 in the phone's time zone and suppress alerts. The 19:00 summary uses the selected location's time zone and forecasts tomorrow's outfit for the configured departure time. The return-rain alert uses the departure and return times in settings. Nearby alerts are combined into one notification. Weather checks run approximately every 30 minutes and may be delayed by Android.
