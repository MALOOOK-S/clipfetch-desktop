package com.clipfetch.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ClipfetchEnginePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
