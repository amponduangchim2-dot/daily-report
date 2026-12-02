package th.ac.nstru.dailyreport;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.Calendar;

/** วิดเจ็ต Rain Check — ถาม "ตอนนี้ฝนตกไหม?" ทุก 30 นาที
 *  คลาสย่อย 3 ขนาด: 2×4 / 2×2 / 1×4 (ใช้ id ของ view ชุดเดียวกันทุก layout) */
public abstract class RainCheckWidget extends AppWidgetProvider {
    public static final String ACTION_ANSWER = "th.ac.nstru.dailyreport.RC_ANSWER";
    /** v1.3.6: รีเฟรชตรงรอบ :00 / :30 และเมื่อแตะวิดเจ็ตตอน "ตอบแล้ว" */
    public static final String ACTION_REFRESH = "th.ac.nstru.dailyreport.RC_REFRESH";
    public static final String ACTION_REASK = "th.ac.nstru.dailyreport.RC_REASK";
    private static final long SLOT = 1800000L;
    private static final Class<?>[] ALL = {RainCheckWidget24.class, RainCheckWidget22.class, RainCheckWidget14.class};

    protected abstract int layout();

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, build(c, layout(), getClass()));
        scheduleNext(c);
    }

    @Override
    public void onEnabled(Context c) {
        scheduleNext(c);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        super.onReceive(c, i);
        if (i != null && ACTION_ANSWER.equals(i.getAction())) {
            String v = i.getStringExtra("v");
            if ("sun".equals(v) || "drizzle".equals(v) || "heavy".equals(v)) {
                RainCheckStore.add(c, v, System.currentTimeMillis());
                try {
                    Toast.makeText(c, "บันทึกแล้ว: " + label(v) + " · เปิดแอปเพื่อรวมเป็นสภาพอากาศกลาง", Toast.LENGTH_SHORT).show();
                } catch (Exception ignored) {
                }
                updateAll(c);
            }
        } else if (i != null && ACTION_REFRESH.equals(i.getAction())) {
            updateAll(c);
        } else if (i != null && ACTION_REASK.equals(i.getAction())) {
            RainCheckStore.forceAsk(c, System.currentTimeMillis() / SLOT);   // แตะ "ตอบแล้ว" = แก้คำตอบรอบนี้
            updateAll(c);
        }
    }

    /** ปลุกวิดเจ็ตตอนขึ้นรอบใหม่ (:00 / :30) — ไม่ใช้ alarm แบบตรงเวลา จึงไม่ต้องขอสิทธิ์พิเศษ และไม่ปลุกเครื่องกลางดึก
     *  เครื่องหลับอยู่ → อัปเดตทันทีที่เปิดจอ */
    static void scheduleNext(Context c) {
        try {
            android.app.AlarmManager am = (android.app.AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(c, RainCheckWidget24.class);
            i.setAction(ACTION_REFRESH);
            PendingIntent pi = PendingIntent.getBroadcast(c, 77, i, flags());
            long next = (System.currentTimeMillis() / SLOT + 1) * SLOT + 1000L;
            am.setWindow(android.app.AlarmManager.RTC, next, 60000L, pi);
        } catch (Exception ignored) {
        }
    }

    public static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : ALL) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids == null || ids.length == 0) continue;
            int lay = k == RainCheckWidget22.class ? R.layout.rc_widget_22 : k == RainCheckWidget14.class ? R.layout.rc_widget_14 : R.layout.rc_widget_24;
            for (int id : ids) m.updateAppWidget(id, build(c, lay, k));
        }
        scheduleNext(c);
    }

    static String label(String v) {
        if ("drizzle".equals(v)) return "ปรอย ๆ";
        if ("heavy".equals(v)) return "ตกหนัก";
        return "ไม่ตก";
    }

    private static int col(JSONObject s, String k, String def) {
        try {
            return Color.parseColor(s.optString(k, def));
        } catch (Exception e) {
            return Color.parseColor(def);
        }
    }

    private static int flags() {
        int f = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) f |= PendingIntent.FLAG_IMMUTABLE;
        return f;
    }

    private static PendingIntent answer(Context c, Class<?> k, String v, int code) {
        Intent i = new Intent(c, k);
        i.setAction(ACTION_ANSWER);
        i.setData(Uri.parse("rc://answer/" + v + "/" + k.getSimpleName()));
        i.putExtra("v", v);
        return PendingIntent.getBroadcast(c, code, i, flags());
    }

    private static PendingIntent openApp(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (i == null) i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 90, i, flags());
    }

    /** ขนาดตัวอักษร (sp) ตามดีไซน์ ของแต่ละขนาดวิดเจ็ต */
    private static final class Sz {
        final float loc, chip, q, btn, mission, big, title, sub;
        final String question;
        Sz(float loc, float chip, float q, float btn, float mission, float big, float title, float sub, String question) {
            this.loc = loc; this.chip = chip; this.q = q; this.btn = btn; this.mission = mission; this.big = big; this.title = title; this.sub = sub; this.question = question;
        }
    }

    private static Sz sizes(Class<?> k) {
        // ขนาดเดียวกับการ์ด Rain Check ในแอป (px ในแอป = dp/sp ในวิดเจ็ต)
        if (k == RainCheckWidget22.class) return new Sz(13, 13, 16, 13, 11, 32, 12, 11, "ฝนตกไหม?");
        if (k == RainCheckWidget14.class) return new Sz(11, 11, 14, 12, 11, 20, 13, 11, "ฝนตกไหม?");
        return new Sz(13, 12, 18, 14, 12, 26, 17, 13, "ตอนนี้ฝนตกไหม?");
    }

    private static void txt(Context c, RemoteViews rv, int id, String text, float sp, int color, boolean bold) {
        try {
            rv.setImageViewBitmap(id, RainCheckText.render(c, text, sp, color, bold));
            rv.setContentDescription(id, text);
        } catch (Exception ignored) {
        }
    }

    static RemoteViews build(Context c, int lay, Class<?> k) {
        JSONObject s = RainCheckStore.state(c);
        Sz z = sizes(k);
        RemoteViews rv = new RemoteViews(c.getPackageName(), lay);
        int bg = col(s, "bg", "#1E2024"), tx = col(s, "text", "#F2F3F5"), sub = col(s, "sub", "#C9CDD3"), flame = col(s, "flame", "#FFB259"), accent = col(s, "accent", "#8EC1FF");
        boolean game = s.optBoolean("game", true);

        rv.setInt(R.id.rc_bg, "setColorFilter", bg);
        int chip = col(s, "chip", "#2A2D33");
        String loc = s.optString("loc", "Daily Report");
        int streak = s.optInt("streak", 0), level = s.optInt("level", 1);
        txt(c, rv, R.id.rc_loc, k == RainCheckWidget24.class ? loc + " · GPS" : loc, z.loc, sub, false);
        txt(c, rv, R.id.rc_q, z.question, z.q, tx, true);
        if (k == RainCheckWidget24.class) {           // ป้ายมน 2 อัน เหมือนในแอป
            try {
                rv.setImageViewBitmap(R.id.rc_streak, RainCheckText.pill(c, streak + " วัน", z.chip, flame, chip));
                rv.setImageViewBitmap(R.id.rc_level, RainCheckText.pill(c, "Lv." + level, z.chip, accent, chip));
            } catch (Exception ignored) {
            }
            rv.setViewVisibility(R.id.rc_level, game ? View.VISIBLE : View.GONE);
        } else if (k == RainCheckWidget22.class) {    // ตัวเลขสตรีกอย่างเดียว
            txt(c, rv, R.id.rc_streak, String.valueOf(streak), z.chip, flame, true);
        } else {                                      // "1 วัน · Lv.1"
            txt(c, rv, R.id.rc_streak, streak + " วัน · Lv." + level, z.chip, flame, false);
        }
        rv.setViewVisibility(R.id.rc_streak, game ? View.VISIBLE : View.GONE);
        rv.setViewVisibility(R.id.rc_foot, game ? View.VISIBLE : View.GONE);
        rv.setProgressBar(R.id.rc_xp, 100, Math.max(0, Math.min(100, s.optInt("pct", 0))), false);
        txt(c, rv, R.id.rc_mission, Math.min(4, s.optInt("mission", 0)) + "/4 วันนี้", z.mission, sub, false);

        String[] vs = {"sun", "drizzle", "heavy"};
        int[] bgId = {R.id.rc_b_sun_bg, R.id.rc_b_drz_bg, R.id.rc_b_hvy_bg};
        int[] icId = {R.id.rc_i_sun, R.id.rc_i_drz, R.id.rc_i_hvy};
        int[] txId = {R.id.rc_t_sun, R.id.rc_t_drz, R.id.rc_t_hvy};
        int[] btId = {R.id.rc_b_sun, R.id.rc_b_drz, R.id.rc_b_hvy};
        String[][] cs = {{"sunBg", "#33261A", "sunFg", "#FFB259"}, {"drzBg", "#1C2E45", "drzFg", "#9CCBFF"}, {"hvyBg", "#2F6FE0", "hvyFg", "#FFFFFF"}};
        int base = k == RainCheckWidget22.class ? 20 : k == RainCheckWidget14.class ? 40 : 0;
        for (int n = 0; n < 3; n++) {
            int b = col(s, cs[n][0], cs[n][1]), f = col(s, cs[n][2], cs[n][3]);
            rv.setInt(bgId[n], "setColorFilter", b);
            rv.setInt(icId[n], "setColorFilter", f);
            txt(c, rv, txId[n], label(vs[n]), z.btn, f, true);
            rv.setContentDescription(btId[n], "ตอบ: " + label(vs[n]));
            rv.setOnClickPendingIntent(btId[n], answer(c, k, vs[n], 10 + base + n));
        }

        long lastT = RainCheckStore.lastT(c);
        long now = System.currentTimeMillis();
        boolean answered = lastT > 0 && lastT / SLOT == now / SLOT && RainCheckStore.forceAsk(c) != now / SLOT;
        rv.setViewVisibility(R.id.rc_ask, answered ? View.GONE : View.VISIBLE);
        rv.setViewVisibility(R.id.rc_done, answered ? View.VISIBLE : View.GONE);
        if (k != RainCheckWidget14.class) rv.setViewVisibility(R.id.rc_q, answered ? View.GONE : View.VISIBLE);
        if (answered) {
            String v = RainCheckStore.lastV(c);
            int n = "drizzle".equals(v) ? 1 : "heavy".equals(v) ? 2 : 0;
            int b = col(s, cs[n][0], cs[n][1]), f = col(s, cs[n][2], cs[n][3]);
            Calendar next = Calendar.getInstance();
            next.setTimeInMillis((now / 1800000L + 1) * 1800000L);
            String hm = String.format(java.util.Locale.US, "%02d:%02d", next.get(Calendar.HOUR_OF_DAY), next.get(Calendar.MINUTE));
            boolean outside = k == RainCheckWidget24.class;
            rv.setInt(R.id.rc_d_bg, "setColorFilter", b);
            txt(c, rv, R.id.rc_d_big, "OK", z.big, f, true);
            txt(c, rv, R.id.rc_d_title, "บันทึกแล้ว · " + label(v), z.title, outside ? tx : f, true);
            txt(c, rv, R.id.rc_d_sub, "ถามใหม่ " + hm + " น. · แตะเพื่อแก้", z.sub, outside ? sub : f, false);
            Intent re = new Intent(c, k);
            re.setAction(ACTION_REASK);
            re.setData(Uri.parse("rc://reask/" + k.getSimpleName()));
            rv.setOnClickPendingIntent(R.id.rc_done, PendingIntent.getBroadcast(c, 60 + base, re, flags()));
        }
        rv.setOnClickPendingIntent(R.id.rc_loc, openApp(c));
        return rv;
    }
}
