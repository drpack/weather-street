package io.github.drpack.weatherstreet;

import org.json.JSONObject;

final class UpdateManifest {
    final long code, bytes;
    final String version, sha256;
    UpdateManifest(long code, long bytes, String version, String sha256) {
        this.code = code; this.bytes = bytes; this.version = version; this.sha256 = sha256;
    }
    static UpdateManifest parse(JSONObject json) throws Exception {
        if (json.getInt("schemaVersion") != 1) throw new IllegalArgumentException("Unsupported update manifest");
        long code = json.getLong("versionCode"), bytes = json.getLong("bytes");
        String version = json.getString("versionName"), hash = json.getString("sha256");
        if (code <= 0 || bytes < 1024 || bytes > 500L * 1024 * 1024 || !hash.matches("[a-f0-9]{64}")
                || version.length() > 40 || !version.matches("[0-9A-Za-z ._+-]+"))
            throw new IllegalArgumentException("Invalid update manifest");
        return new UpdateManifest(code, bytes, version, hash);
    }
    String downloadUrl() {
        return "https://drpack.github.io/weather-street/downloads/what-to-wear.apk?sha256=" + sha256;
    }
}
