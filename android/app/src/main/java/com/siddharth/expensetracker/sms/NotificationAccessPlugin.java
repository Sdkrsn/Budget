package com.siddharth.expensetracker.sms;

import android.content.Intent;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * "Notification access" (needed for PaymentNotificationListenerService, to read GPay's payment
 * notifications) isn't a normal runtime permission — Android only lets the user grant it from
 * Settings itself, with no in-app dialog and no completion callback. So this just checks current
 * status, and opens that Settings screen; the JS side re-checks status when the app resumes.
 */
@CapacitorPlugin(name = "NotificationAccess")
public class NotificationAccessPlugin extends Plugin {

    @PluginMethod
    public void checkAccess(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", isGranted());
        call.resolve(ret);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    private boolean isGranted() {
        String pkg = getContext().getPackageName();
        return NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(pkg);
    }
}
