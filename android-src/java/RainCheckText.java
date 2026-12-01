package th.ac.nstru.dailyreport;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Typeface;

import androidx.core.content.res.ResourcesCompat;

/** วาดข้อความเป็นภาพด้วยฟอนต์ IBM Plex Sans Thai
 *  (วิดเจ็ตหน้าจอหลักใช้ฟอนต์ของแอปใน TextView ตรง ๆ ไม่ได้ — ถ้าใส่ จะขึ้น "Can't load widget")
 *  ภาพวางใน ImageView แบบ fit* จึงย่อให้พอดีช่องเอง ข้อความไม่ล้น ไม่ถูกตัด */
final class RainCheckText {
    private static Typeface semi, med;

    private RainCheckText() {}

    private static Typeface face(Context c, boolean bold) {
        try {
            if (bold) {
                if (semi == null) semi = ResourcesCompat.getFont(c, R.font.rc_plex_semibold);
                if (semi != null) return semi;
            } else {
                if (med == null) med = ResourcesCompat.getFont(c, R.font.rc_plex_medium);
                if (med != null) return med;
            }
        } catch (Exception ignored) {
        }
        return bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT;
    }

    private static Paint paint(Context c, float sp, int color, boolean bold) {
        float scale = c.getResources().getDisplayMetrics().scaledDensity;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(face(c, bold));
        p.setTextSize(Math.max(6f, sp) * scale);
        p.setColor(color);
        return p;
    }

    /** ขอบบน-ล่างแบบพอดีตัว (ไม่ใช้ระยะบรรทัดเต็มของฟอนต์ ซึ่งสูงเกินไปสำหรับภาษาไทย) แต่ไม่ตัดสระบน/ล่าง */
    private static float[] box(Paint p, String text) {
        Rect r = new Rect();
        p.getTextBounds(text, 0, text.length(), r);
        float em = p.getTextSize();
        float top = Math.min(r.top, -0.74f * em) - 0.06f * em;
        float bot = Math.max(r.bottom, 0.02f * em) + 0.06f * em;
        return new float[]{top, bot};
    }

    /** sp = ขนาดตัวอักษรตามดีไซน์ · ภาพมีขนาดจริงตาม sp (ช่องแคบกว่า ImageView จะย่อให้) */
    static Bitmap render(Context c, String text, float sp, int color, boolean bold) {
        if (text == null || text.length() == 0) text = " ";
        Paint p = paint(c, sp, color, bold);
        float[] tb = box(p, text);
        int w = clamp((int) Math.ceil(p.measureText(text)) + 2, 1600);
        int h = clamp((int) Math.ceil(tb[1] - tb[0]), 400);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        new Canvas(b).drawText(text, 1, -tb[0], p);
        return b;
    }

    /** ป้ายมน (สตรีก / เลเวล) แบบเดียวกับในแอป */
    static Bitmap pill(Context c, String text, float sp, int color, int bg) {
        if (text == null || text.length() == 0) text = " ";
        Paint p = paint(c, sp, color, true);
        float[] tb = box(p, text);
        float em = p.getTextSize(), ph = 0.7f * em, pv = 0.3f * em;
        float tw = p.measureText(text), th = tb[1] - tb[0];
        int w = clamp((int) Math.ceil(tw + 2 * ph), 1600), h = clamp((int) Math.ceil(th + 2 * pv), 400);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint bp = new Paint(Paint.ANTI_ALIAS_FLAG);
        bp.setColor(bg);
        cv.drawRoundRect(new RectF(0, 0, w, h), h / 2f, h / 2f, bp);
        cv.drawText(text, ph, pv - tb[0], p);
        return b;
    }

    private static int clamp(int v, int max) {
        return Math.max(1, Math.min(v, max));
    }
}
