package io.github.drpack.weatherstreet;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

final class OutfitSummary {
    static JSONObject load(Context context) {
        try (InputStream in = context.getAssets().open("public/outfit-items.json")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096]; int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            return new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
        } catch (Exception e) { return new JSONObject(); }
    }
    static List<String> labels(JSONObject data, String code) {
        List<String> result = new ArrayList<>();
        JSONObject codes = data.optJSONObject("byCode");
        JSONArray list = codes == null ? null : codes.optJSONArray(code);
        if (list != null) for (int i = 0; i < list.length(); i++) result.add(list.optString(i));
        return result;
    }
    static List<String> labelsAt(JSONObject data, int temperature, boolean car, String code) {
        JSONObject temperatures = data.optJSONObject("byTemperature");
        JSONObject row = temperatures == null ? null : temperatures.optJSONObject(String.valueOf(temperature));
        JSONObject outfit = row == null ? null : row.optJSONObject(car ? "car" : "walk");
        if (outfit == null || !code.equals(outfit.optString("code"))) return labels(data, code);
        return list(outfit.optJSONArray("labels"));
    }
    static List<String> list(JSONArray array) {
        List<String> result = new ArrayList<>();
        if (array != null) for (int i = 0; i < array.length(); i++) result.add(array.optString(i));
        return result;
    }
    static List<String> saved(String json, JSONObject data, String code) {
        try { return list(new JSONArray(json)); } catch (Exception e) { return labels(data, code); }
    }
    private static String join(String separator, List<String> values) {
        StringBuilder text = new StringBuilder();
        for (String value : values) {
            if (text.length() > 0) text.append(separator);
            text.append(value);
        }
        return text.toString();
    }
    static String difference(List<String> before, List<String> after) {
        Set<String> old = new LinkedHashSet<>(before), next = new LinkedHashSet<>(after);
        List<String> added = new ArrayList<>(), removed = new ArrayList<>();
        for (String item : next) if (!old.contains(item)) added.add(item);
        for (String item : old) if (!next.contains(item)) removed.add(item);
        List<String> lines = new ArrayList<>();
        if (!added.isEmpty()) lines.add("Добавь: " + join(", ", added) + ".");
        if (!removed.isEmpty()) lines.add("Можно снять: " + join(", ", removed) + ".");
        return join("\n", lines);
    }
    static String difference(Context c, String before, String after) {
        JSONObject data = load(c);
        List<String> old = labels(data, before), next = labels(data, after);
        return old.isEmpty() || next.isEmpty() ? "" : difference(old, next);
    }
}
