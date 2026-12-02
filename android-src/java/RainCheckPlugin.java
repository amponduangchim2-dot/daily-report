package th.ac.nstru.dailyreport;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** สะพานระหว่างหน้าแอป (JS) กับวิดเจ็ต Rain Check
 *  drain()          → คำตอบที่กดจากวิดเจ็ต (JSON array) แล้วล้างคิว
 *  setState({json}) → สกิน สตรีก เลเวล ภารกิจ แล้ววาดวิดเจ็ตใหม่ + ตั้งเวลาแจ้งเตือนสรุป
 *  askNotify()      → ขอสิทธิ์แจ้งเตือน (Android 13+) */
@CapacitorPlugin(name = "RainCheck")
public class RainCheckPlugin extends Plugin {
    @PluginMethod
    public void drain(PluginCall call) {
        JSObject r = new JSObject();
        r.put("items", RainCheckStore.drain(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void setState(PluginCall call) {
        String j = call.getString("json", "{}");
        RainCheckStore.setState(getContext(), j);
        RainCheckWidget.updateAll(getContext());
        RainCheckNotify.schedule(getContext());
        call.resolve();
    }

    /** v1.4: ขอสิทธิ์แจ้งเตือน (Android 13+) เมื่อผู้ใช้เปิด "เตือนเวลาสรุป" */
    @PluginMethod
    public void askNotify(PluginCall call) {
        JSObject r = new JSObject();
        boolean ok = RainCheckNotify.allowed(getContext());
        if (!ok && android.os.Build.VERSION.SDK_INT >= 33 && getActivity() != null) {
            getActivity().requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7802);
        }
        r.put("granted", ok);
        call.resolve(r);
    }
}
