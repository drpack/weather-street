package io.github.drpack.weatherstreet;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private static final String MANIFEST = "https://raw.githubusercontent.com/drpack/weather-street/main/android-update.json";
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile UpdateManifest latest;

    private static long versionCode(PackageInfo p) {
        return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
    }
    private static PackageInfo installed(Context c) throws Exception {
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        return c.getPackageManager().getPackageInfo(c.getPackageName(), flags);
    }
    private static Set<Signature> signers(PackageInfo p) {
        Signature[] signatures = Build.VERSION.SDK_INT >= 28 && p.signingInfo != null
                ? p.signingInfo.getApkContentsSigners() : p.signatures;
        return signatures == null ? new HashSet<>() : new HashSet<>(Arrays.asList(signatures));
    }
    private static HttpURLConnection connect(String address) throws Exception {
        URL url = new URL(address);
        if (!"https".equals(url.getProtocol())) throw new IllegalArgumentException("HTTPS required");
        HttpURLConnection conn = (HttpURLConnection)url.openConnection();
        conn.setConnectTimeout(15000); conn.setReadTimeout(30000);
        conn.setUseCaches(false); conn.setRequestProperty("User-Agent", "WeatherStreet-Android");
        return conn;
    }
    private static JSONObject readManifest() throws Exception {
        HttpURLConnection conn = connect(MANIFEST + "?t=" + System.currentTimeMillis());
        try {
            if (conn.getResponseCode() != 200) throw new Exception("Сервер обновлений недоступен");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = conn.getInputStream()) {
                byte[] buf = new byte[4096]; int n;
                while ((n = in.read(buf)) != -1) {
                    if (out.size() + n > 65536) throw new Exception("Слишком большой файл версий");
                    out.write(buf, 0, n);
                }
            }
            return new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
        } finally { conn.disconnect(); }
    }
    private static File apkFile(Context c, UpdateManifest m) throws Exception {
        File dir = new File(c.getCacheDir(), "updates");
        if (!dir.exists() && !dir.mkdirs()) throw new Exception("Нет места для обновления");
        return new File(dir, "weather-street-" + m.code + "-" + m.sha256 + ".apk");
    }
    private static String hash(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buf = new byte[65536]; int n;
            while ((n = in.read(buf)) != -1) digest.update(buf, 0, n);
        }
        StringBuilder s = new StringBuilder();
        for (byte b : digest.digest()) s.append(String.format(java.util.Locale.ROOT, "%02x", b & 255));
        return s.toString();
    }
    private static void verify(Context c, File file, UpdateManifest m) throws Exception {
        if (!file.isFile() || file.length() != m.bytes || !hash(file).equals(m.sha256))
            throw new Exception("Контрольная сумма APK не совпала");
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo archive = c.getPackageManager().getPackageArchiveInfo(file.getAbsolutePath(), flags);
        PackageInfo current = installed(c);
        if (archive == null || !c.getPackageName().equals(archive.packageName) || versionCode(archive) != m.code
                || m.code <= versionCode(current) || signers(current).isEmpty() || !signers(current).equals(signers(archive)))
            throw new Exception("Пакет или подпись APK не совпадает с установленным приложением");
    }
    private void progress(long done, long total) {
        JSObject data = new JSObject(); data.put("downloaded", done); data.put("total", total);
        notifyListeners("downloadProgress", data);
    }
    private void download(UpdateManifest m, File file) throws Exception {
        File part = new File(file.getParentFile(), file.getName() + ".part.apk");
        Exception failure = null;
        for (int attempt = 0; attempt < 3 && !cancelled.get(); attempt++) {
            HttpURLConnection conn = null;
            try {
                long offset = part.isFile() ? part.length() : 0;
                if (offset > m.bytes) { part.delete(); offset = 0; }
                if (offset == m.bytes) return;
                conn = connect(m.downloadUrl());
                if (offset > 0) conn.setRequestProperty("Range", "bytes=" + offset + "-");
                int status = conn.getResponseCode();
                if (status == 200) offset = 0;
                else if (status != 206 || offset == 0 || conn.getHeaderField("Content-Range") == null
                        || !conn.getHeaderField("Content-Range").startsWith("bytes " + offset + "-"))
                    throw new Exception("Ошибка загрузки APK: HTTP " + status);
                long done = offset, last = 0;
                try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(part, offset > 0)) {
                    byte[] buf = new byte[65536]; int n;
                    while (!cancelled.get() && (n = in.read(buf)) != -1) {
                        done += n;
                        if (done > m.bytes) throw new Exception("APK больше ожидаемого размера");
                        out.write(buf, 0, n);
                        if (System.currentTimeMillis() - last > 400) { progress(done, m.bytes); last = System.currentTimeMillis(); }
                    }
                }
                if (cancelled.get()) throw new Exception("Загрузка отменена");
                if (done != m.bytes) throw new Exception("Загрузка прервалась");
                progress(done, m.bytes); return;
            } catch (Exception e) {
                failure = e;
                if (attempt < 2 && !cancelled.get()) Thread.sleep(1000L * (attempt + 1));
            } finally { if (conn != null) conn.disconnect(); }
        }
        throw failure != null ? failure : new Exception("Загрузка отменена");
    }
    @PluginMethod public void check(PluginCall call) {
        io.execute(() -> {
            try {
                UpdateManifest m = UpdateManifest.parse(readManifest());
                long current = versionCode(installed(getContext()));
                latest = m;
                JSObject result = new JSObject(); result.put("available", m.code > current);
                result.put("versionName", m.version); result.put("versionCode", m.code);
                result.put("releaseNotes", m.notes);
                result.put("currentVersionCode", current); result.put("bytes", m.bytes); call.resolve(result);
            } catch (Exception e) { latest = null; call.reject("Не удалось проверить обновления", e); }
        });
    }
    @PluginMethod public void downloadUpdate(PluginCall call) {
        io.execute(() -> {
            UpdateManifest m = latest;
            if (m == null) { call.reject("Сначала проверь обновления"); return; }
            cancelled.set(false);
            try {
                Context c = getContext();
                if (m.code <= versionCode(installed(c))) throw new Exception("Эта версия уже установлена");
                File file = apkFile(c, m), part = new File(file.getParentFile(), file.getName() + ".part.apk");
                if (!file.exists()) {
                    download(m, file);
                    if (cancelled.get()) throw new Exception("Загрузка отменена");
                    try { verify(c, part, m); } catch (Exception e) { part.delete(); throw e; }
                    if (!part.renameTo(file)) throw new Exception("Не удалось сохранить APK");
                } else {
                    try { verify(c, file, m); } catch (Exception e) { file.delete(); throw e; }
                }
                JSObject result = new JSObject(); result.put("ready", true); call.resolve(result);
            } catch (Exception e) { call.reject(e.getMessage() == null ? "Ошибка загрузки" : e.getMessage(), e); }
        });
    }
    @PluginMethod public void cancelDownload(PluginCall call) { cancelled.set(true); call.resolve(); }
    @PluginMethod public void canInstall(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(result);
    }
    @PluginMethod public void installUpdate(PluginCall call) {
        io.execute(() -> {
            try {
                Context c = getContext(); UpdateManifest m = latest;
                if (m == null) throw new Exception("Сначала проверь обновления");
                File file = apkFile(c, m); verify(c, file, m);
                getActivity().runOnUiThread(() -> {
                    try {
                        JSObject result = new JSObject();
                        if (Build.VERSION.SDK_INT >= 26 && !c.getPackageManager().canRequestPackageInstalls()) {
                            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                    Uri.parse("package:" + c.getPackageName()));
                            getActivity().startActivity(settings); result.put("permissionRequired", true);
                        } else {
                            Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".updates", file);
                            Intent intent = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            getActivity().startActivity(intent); result.put("permissionRequired", false);
                        }
                        call.resolve(result);
                    } catch (Exception e) { call.reject("Не удалось открыть установщик", e); }
                });
            } catch (Exception e) { call.reject(e.getMessage() == null ? "Ошибка проверки APK" : e.getMessage(), e); }
        });
    }
}
