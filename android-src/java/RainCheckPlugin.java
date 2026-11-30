package th.ac.nstru.dailyreport;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** สะพานระหว่างหน้าแอป (JS) กับวิดเจ็ต Rain Check
 *  drain()          → คำตอบที่กดจากวิดเจ็ต (JSON array) แล้วล้างคิว
 *  setState({json}) → สกิน สตรีก เลเวล ภารกิจ แล้ววาดวิดเจ็ตใหม่ */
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
        call.resolve();
    }
}
