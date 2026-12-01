package com.siddharth.expensetracker.sms;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Broadcast receiver that repost the standing "Log a payment" notification after device boot.
 * Triggered by BOOT_COMPLETED intent (requires android.permission.RECEIVE_BOOT_COMPLETED).
 * 
 * Ensures the QuickLogNotification is always visible to the user, even after a reboot,
 * since the system doesn't automatically restore custom notifications across boot.
 */
public class BootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            // Repost the standing "Log a payment" notification
            QuickLogNotification.postQuickLogNotification(context);
        }
    }
}
