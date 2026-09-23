package com.siddharth.expensetracker.sms;

import android.content.Intent;
import android.provider.Settings;
import android.text.TextUtils;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Like NotificationAccessPlugin: "Accessibility service" access for AppCloseWatcherService isn't
 * a normal runtime permission either — only grantable from Android Settings itself, no in-app
 * dialog, no completion callback. This just checks current status and opens that Settings screen;
 * the JS side re-checks status when the app resumes.
 */
@CapacitorPlugin(name = "AccessibilityAccess")
public class AccessibilityAccessPlugin extends Plugin {

    @PluginMethod
    public void checkAccess(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", isGranted());
        call.resolve(ret);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    private boolean isGranted() {
        String expected = getContext().getPackageName() + "/" + AppCloseWatcherService.class.getName();
        String enabled = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (TextUtils.isEmpty(enabled)) return false;
        for (String service : enabled.split(":")) {
            if (service.equalsIgnoreCase(expected)) return true;
        }
        return false;
    }
}
