package com.siddharth.expensetracker.sms;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Reposts the standing "Log a payment" notification after a reboot — ongoing notifications
 *  don't survive a restart on their own. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            QuickLogNotification.show(context.getApplicationContext());
        }
    }
}
