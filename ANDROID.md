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

## Weather notifications

In the Android app, select a location and enable “Уведомления о погоде”. The app requests notification permission and checks Open-Meteo in the background for changes to the recommended outfit or signs of ice. It uses the last selected location and travel mode. WorkManager requests checks every 30 minutes; Android may delay them under battery restrictions. No separate push server is required. Ice detection in the background is an estimate based on current conditions and can differ from the site's history-based calculation.
