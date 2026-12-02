package th.ac.nstru.dailyreport;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;

import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/** ที่เก็บข้อมูลของวิดเจ็ต Rain Check (SharedPreferences)
 *  - queue : คำตอบที่กดจากวิดเจ็ต รอแอปดึงไปบันทึก (drain)
 *  - last  : คำตอบล่าสุด ใช้ตัดสินว่ารอบ 30 นาทีนี้ตอบแล้วหรือยัง
 *  - state : สกิน สตรีก เลเวล ฯลฯ ที่แอปส่งมา (setState) */
public final class RainCheckStore {
    private static final String PREFS = "rain_check_widget";
    private static final int MAX_QUEUE = 200;

    private RainCheckStore() {}

    private static SharedPreferences sp(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static synchronized void add(Context c, String v, long t) {
        try {
            JSONArray q = new JSONArray(sp(c).getString("queue", "[]"));
            JSONObject o = new JSONObject();
            o.put("t", t);
            o.put("v", v);
            Location l = state(c).optBoolean("gps", true) ? lastLocation(c) : null;   // v1.4: ผู้ใช้ปิดการเก็บตำแหน่งได้
            if (l != null) {
                o.put("lat", l.getLatitude());
                o.put("lon", l.getLongitude());
                o.put("acc", Math.round(l.getAccuracy()));
            }
            q.put(o);
            while (q.length() > MAX_QUEUE) q.remove(0);
            sp(c).edit().putString("queue", q.toString()).putLong("lastT", t).putString("lastV", v).putLong("forceAsk", -1L).apply();
        } catch (Exception e) {
            sp(c).edit().putLong("lastT", t).putString("lastV", v).apply();
        }
    }

    public static synchronized String drain(Context c) {
        String q = sp(c).getString("queue", "[]");
        sp(c).edit().putString("queue", "[]").apply();
        return q;
    }

    public static void setState(Context c, String json) {
        sp(c).edit().putString("state", json == null ? "{}" : json).apply();
    }

    public static JSONObject state(Context c) {
        try {
            return new JSONObject(sp(c).getString("state", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    /** รอบ 30 นาทีที่ผู้ใช้แตะ "แก้คำตอบ" — แสดงปุ่มถามอีกครั้งจนจบรอบนั้น */
    public static void forceAsk(Context c, long slot) {
        sp(c).edit().putLong("forceAsk", slot).apply();
    }

    public static long forceAsk(Context c) {
        return sp(c).getLong("forceAsk", -1L);
    }

    public static long lastT(Context c) {
        return sp(c).getLong("lastT", 0L);
    }

    public static String lastV(Context c) {
        return sp(c).getString("lastV", "");
    }

    /** ตำแหน่งล่าสุดที่เครื่องรู้ (ไม่ขอสิทธิ์ใหม่จากวิดเจ็ต ไม่เปิด GPS ค้าง) */
    static Location lastLocation(Context c) {
        boolean fine = ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!fine && !coarse) return null;
        try {
            LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) return null;
            Location best = null;
            for (String p : lm.getProviders(true)) {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            }
            if (best != null && System.currentTimeMillis() - best.getTime() > 30L * 60L * 1000L) return null;
            return best;
        } catch (SecurityException e) {
            return null;
        } catch (Exception e) {
            return null;
        }
    }
}
