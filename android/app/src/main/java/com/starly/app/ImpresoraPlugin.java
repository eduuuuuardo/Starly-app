package com.starly.app;

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Abre el diálogo de impresión de Android con la página actual (el WebView aplica los estilos @media print,
 * así que solo sale el ticket). Desde ahí se elige la impresora o "Guardar como PDF".
 */
@CapacitorPlugin(name = "Impresora")
public class ImpresoraPlugin extends Plugin {

    @PluginMethod
    public void imprimir(PluginCall call) {
        String titulo = call.getString("titulo", "Ticket Starly");
        getActivity().runOnUiThread(() -> {
            PrintManager impresora = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            PrintDocumentAdapter documento = getBridge().getWebView().createPrintDocumentAdapter(titulo);
            impresora.print(titulo, documento, new PrintAttributes.Builder().build());
            call.resolve();
        });
    }
}
