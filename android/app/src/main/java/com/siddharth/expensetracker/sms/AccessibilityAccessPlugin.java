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
 * DEPRECATED: Accessibility service support has been removed.
 * 
 * AppCloseWatcherService was an AccessibilityService that watched for GPay/BHIM losing focus
 * to trigger payment capture. However, the RBI/NPCI anti-fraud rule blocks UPI PIN entry if
 * ANY AccessibilityService is enabled on the device (banks can't distinguish legitimate narrow
 * watchers from banking trojans that read PINs off-screen).
 * 
 * This has been replaced with QuickLogNotification (a standing local notification with a "Log it"
 * quick-reply), which requires no Accessibility Service and thus doesn't trigger PIN lockouts.
 * 
 * This plugin now always returns false and does not prompt for Accessibility access.
 */
@CapacitorPlugin(name = "AccessibilityAccess")
public class AccessibilityAccessPlugin extends Plugin {

    @PluginMethod
    public void checkAccess(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", false); // AppCloseWatcherService no longer exists
        call.resolve(ret);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        // No longer prompting for Accessibility access since we don't use it
        call.resolve();
    }
}
