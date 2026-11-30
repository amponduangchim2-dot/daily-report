package th.ac.nstru.dailyreport;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RainCheckPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
