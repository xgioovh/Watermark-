package com.watermark.estudio;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public class AppBridge {
        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> finish());
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GalleryPickerPlugin.class);
        super.onCreate(savedInstanceState);

        int bgColor = Color.parseColor("#EEF2FA");
        Window window = getWindow();
        if (window != null) {
            window.setBackgroundDrawable(new ColorDrawable(bgColor));
            window.setStatusBarColor(bgColor);
            window.setNavigationBarColor(bgColor);
            View decor = window.getDecorView();
            if (decor != null) {
                decor.setBackgroundColor(bgColor);
                int flags = decor.getSystemUiVisibility();
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                decor.setSystemUiVisibility(flags);
            }
        }

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setBackgroundColor(bgColor);
            webView.addJavascriptInterface(new AppBridge(), "AppBridge");
        }

        // Route Android back gestures & 3-button back through web app step-by-step unwinding
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView webView = getBridge().getWebView();
                    webView.evaluateJavascript(
                        "(function(){ return window.__wmHandleBack ? !!window.__wmHandleBack() : false; })()",
                        result -> {
                            if (!"true".equals(result)) {
                                runOnUiThread(() -> finish());
                            }
                        }
                    );
                } else {
                    finish();
                }
            }
        });
    }
}
