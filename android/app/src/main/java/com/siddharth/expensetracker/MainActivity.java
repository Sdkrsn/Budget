package com.siddharth.expensetracker;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.siddharth.expensetracker.sms.SmsReaderPlugin;
import com.siddharth.expensetracker.sms.NotificationAccessPlugin;
import com.siddharth.expensetracker.sms.AccessibilityAccessPlugin;
import com.siddharth.expensetracker.sms.QuickLogNotification;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SmsReaderPlugin.class);
        registerPlugin(NotificationAccessPlugin.class);
        registerPlugin(AccessibilityAccessPlugin.class);
        super.onCreate(savedInstanceState);

        // Repost the standing "Log a payment" notification on app launch (ensures it's always visible)
        QuickLogNotification.postQuickLogNotification(this);

        // Capacitor's Bridge doesn't wire the hardware/gesture back action to the WebView's own
        // navigation history on its own — without this, every back press or swipe-back gesture
        // closes the whole app instead of stepping back through the app's screens (React Router
        // pushes real WebView history entries, e.g. Home -> Accounts, so canGoBack() reflects the
        // app's actual navigation depth). Only falls through to the default "close app" behavior
        // once there's nowhere left to go back to, e.g. at Home.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView().canGoBack()) {
                    getBridge().getWebView().goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });
    }
}
