package com.starly.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugins propios de la app: deben registrarse antes de crear el puente
        registerPlugin(ImpresoraPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
