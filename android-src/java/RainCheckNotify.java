package th.ac.nstru.dailyreport;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import org.json.JSONObject;

import java.util.Calendar;

/** v1.4 — แจ้งเตือน "ถึงเวลาสรุป Rain Check" ตามเวลาที่ตั้ง (ค่าเริ่มต้น 17:00)
 *  แตะแจ้งเตือน → เปิดแอป → แอปสรุปคำตอบลงรายงานประจำวันเอง
 *  ไม่ทำงานถ้าผู้ใช้ปิดใน ตั้งค่าวิดเจ็ต หรือไม่อนุญาตการแจ้งเตือน (Android 13+) */
public class RainCheckNotify extends BroadcastReceiver {
    static final String ACTION = "th.ac.nstru.dailyreport.RC_SUMMARY";
    static final String CH = "rc_summary";

    @Override
    public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (ACTION.equals(a)) {
            show(c);
        }
        schedule(c);   // BOOT_COMPLETED / MY_PACKAGE_REPLACED / หลังแจ้งเตือน → ตั้งรอบถัดไป
        if (!ACTION.equals(a)) {
            // v1.5.1: เปิดเครื่องใหม่ / อัปเดตแอป → Android ล้าง alarm ทั้งหมด ต้องตั้งรอบรีเฟรชวิดเจ็ตใหม่ด้วย
            try { RainCheckWidget.updateAll(c); RainCheckWidget.scheduleNext(c); } catch (Exception ignored) { }
        }
    }

    static int flags() {
        return PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
    }

    static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, RainCheckNotify.class);
        i.setAction(ACTION);
        return PendingIntent.getBroadcast(c, 78, i, flags());
    }

    static void schedule(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = alarmIntent(c);
            JSONObject s = RainCheckStore.state(c);
            if (!s.optBoolean("notify", true)) {
                am.cancel(pi);
                return;
            }
            int h = Math.max(0, Math.min(23, s.optInt("sumAt", 17)));
            Calendar k = Calendar.getInstance();
            k.set(Calendar.HOUR_OF_DAY, h);
            k.set(Calendar.MINUTE, 0);
            k.set(Calendar.SECOND, 30);
            k.set(Calendar.MILLISECOND, 0);
            if (k.getTimeInMillis() <= System.currentTimeMillis()) k.add(Calendar.DAY_OF_MONTH, 1);
            am.setWindow(AlarmManager.RTC_WAKEUP, k.getTimeInMillis(), 5 * 60000L, pi);
        } catch (Exception ignored) {
        }
    }

    static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT < 33) return true;
        return c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
    }

    static void show(Context c) {
        try {
            if (!allowed(c)) return;
            JSONObject s = RainCheckStore.state(c);
            if (!s.optBoolean("notify", true)) return;
            // วันอาทิตย์ไม่เตือน (สอดคล้องกับสตรีกที่ข้ามวันอาทิตย์)
            if (Calendar.getInstance().get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY) return;
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null) {
                NotificationChannel ch = new NotificationChannel(CH, "สรุป Rain Check ประจำวัน", NotificationManager.IMPORTANCE_DEFAULT);
                ch.setDescription("เตือนให้เปิดแอปเพื่อสรุปสภาพอากาศลงรายงานประจำวัน");
                nm.createNotificationChannel(ch);
            }
            Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
            if (open == null) return;
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(c, 79, open, flags());
            String loc = s.optString("loc", "หน้างาน");
            android.app.Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new android.app.Notification.Builder(c, CH)
                    : new android.app.Notification.Builder(c);
            b.setSmallIcon(c.getApplicationInfo().icon)
                    .setContentTitle("ถึงเวลาสรุป Rain Check")
                    .setContentText("แตะเพื่อลงสภาพอากาศวันนี้ในรายงาน · " + loc)
                    .setContentIntent(pi)
                    .setAutoCancel(true);
            nm.notify(7801, b.build());
        } catch (Exception ignored) {
        }
    }
}
