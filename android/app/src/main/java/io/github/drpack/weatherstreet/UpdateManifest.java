package io.github.drpack.weatherstreet;

import org.json.JSONObject;
import org.json.JSONArray;

final class UpdateManifest {
    final long code, bytes;
    final String version, sha256;
    final JSONArray notes;
    UpdateManifest(long code, long bytes, String version, String sha256, JSONArray notes) {
        this.code = code; this.bytes = bytes; this.version = version; this.sha256 = sha256;
        this.notes = notes;
    }
    static UpdateManifest parse(JSONObject json) throws Exception {
        if (json.getInt("schemaVersion") != 1) throw new IllegalArgumentException("Unsupported update manifest");
        long code = json.getLong("versionCode"), bytes = json.getLong("bytes");
        String version = json.getString("versionName"), hash = json.getString("sha256");
        if (code <= 0 || bytes < 1024 || bytes > 500L * 1024 * 1024 || !hash.matches("[a-f0-9]{64}")
                || version.length() > 40 || !version.matches("[0-9A-Za-z ._+-]+"))
            throw new IllegalArgumentException("Invalid update manifest");
        JSONArray source = json.optJSONArray("releaseNotes"), notes = new JSONArray();
        if (source != null) for (int i = 0; i < Math.min(12, source.length()); i++) {
            Object value = source.opt(i);
            if (value instanceof String) {
                String note = ((String)value).trim();
                if (!note.isEmpty() && note.length() <= 300) notes.put(note);
            }
        }
        return new UpdateManifest(code, bytes, version, hash, notes);
    }
    String downloadUrl() {
        return "https://drpack.github.io/weather-street/downloads/what-to-wear.apk?sha256=" + sha256;
    }
}
