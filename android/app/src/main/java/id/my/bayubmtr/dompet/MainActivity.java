package id.my.bayubmtr.dompet;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(GoogleAuthPlugin.class);
        registerPlugin(NativeExportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
