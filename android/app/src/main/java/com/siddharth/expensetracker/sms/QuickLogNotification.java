package com.siddharth.expensetracker.sms;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.RemoteInput;

import com.siddharth.expensetracker.MainActivity;
import com.siddharth.expensetracker.R;

/**
 * An always-present, undismissable "Log a payment" notification with the same free-text
 * "Log it" quick-reply box as the App-Close prompt — except this one needs no detection at
 * all, so it never touches Accessibility and never trips GPay/BHIM's "an accessibility
 * service is enabled" UPI block. The tradeoff is explicit: you remember to tap it yourself
 * right after paying, instead of the app noticing for you.
 *
 * Posted on every app launch (MainActivity) and after every reboot (BootReceiver), on a LOW
 * importance silent channel so it never buzzes — it's a standing quick-action, not an alert.
 */
public class QuickLogNotification {

    static final String CHANNEL_ID = "quick_log_standing";
    private static final int NOTIF_ID = 777001;

    public static void show(Context context) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "Quick log", NotificationManager.IMPORTANCE_LOW
            );
            channel.setShowBadge(false);
            nm.createNotificationChannel(channel);
        }

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(
            context, NOTIF_ID, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        // Must be MUTABLE for RemoteInput to attach its result extras (same reasoning as the
        // App-Close prompt's "Log it" action).
        Intent logIntent = new Intent(context, SmsActionReceiver.class);
        logIntent.setAction(SmsActionReceiver.ACTION_QUICK_LOG);
        logIntent.putExtra(SmsActionReceiver.EXTRA_NOTIF_ID, NOTIF_ID);
        PendingIntent logPending = PendingIntent.getBroadcast(
            context, NOTIF_ID + 2, logIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE
        );
        RemoteInput remoteInput = new RemoteInput.Builder(SmsActionReceiver.KEY_QUICK_LOG_REPLY)
            .setLabel("e.g. \"paid 30 for egg puff from sbi\"")
            .build();
        NotificationCompat.Action logAction = new NotificationCompat.Action.Builder(
            R.drawable.ic_stat_notify, "Log it", logPending
        ).addRemoteInput(remoteInput).build();

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle("Log a payment")
            .setContentText("Just paid? Tap and type what it was for.")
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .setShowWhen(false)
            .setContentIntent(openPending)
            .addAction(logAction);

        nm.notify(NOTIF_ID, builder.build());
    }
}
