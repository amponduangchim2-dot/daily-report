package th.ac.nstru.dailyreport;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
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

    /** sp = ขนาดตัวอักษรตามดีไซน์ · ภาพที่ได้มีขนาดจริงตาม sp (ถ้าช่องเล็กกว่า ImageView จะย่อให้) */
    static Bitmap render(Context c, String text, float sp, int color, boolean bold) {
        if (text == null || text.length() == 0) text = " ";
        float scale = c.getResources().getDisplayMetrics().scaledDensity;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(face(c, bold));
        p.setTextSize(Math.max(6f, sp) * scale);
        p.setColor(color);
        Paint.FontMetrics fm = p.getFontMetrics();
        int w = (int) Math.ceil(p.measureText(text)) + 2;
        int h = (int) Math.ceil(fm.bottom - fm.top) + 2;
        w = Math.max(1, Math.min(w, 1600));
        h = Math.max(1, Math.min(h, 400));
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        new Canvas(b).drawText(text, 1, 1 - fm.top, p);
        return b;
    }
}
