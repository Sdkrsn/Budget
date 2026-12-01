package com.siddharth.expensetracker.sms;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.RemoteInput;

import com.siddharth.expensetracker.R;

/**
 * Standing local notification that prompts the user to log a UPI payment manually.
 * Replaces the now-removed AppCloseWatcherService (AccessibilityService that blocked GPay/BHIM).
 * 
 * This notification:
 * - Is always present in the notification shade
 * - Posts on app launch and after device boot (BootReceiver)
 * - Provides a quick "Log it" action with RemoteInput for the user to type what they paid for
 * - Avoids the RBI/NPCI anti-fraud rule that blocks UPI PIN entry if any AccessibilityService is enabled
 * 
 * The old flow: Accessibility Service detects GPay/BHIM losing focus → auto-prompt
 * The new flow: Standing notification always visible → user taps "Log it" → RemoteInput → SmsActionReceiver queues it
 */
public class QuickLogNotification {

    private static final String CHANNEL_ID = "budget.quick_log";
    static final int NOTIFICATION_ID = 9001; // package-private: SmsActionReceiver restores this id after each log

    /**
     * Posts or updates the standing "Log a payment" notification.
     * Call this on app launch and after boot (via BootReceiver).
     */
    public static void postQuickLogNotification(Context context) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        // Create notification channel for Android 8.0+ (IMPORTANCE_LOW for silent, non-urgent)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Quick Log Payments",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Tap to quickly log a payment you just made");
            nm.createNotificationChannel(channel);
        }

        // Intent for the "Log it" quick-reply action — routes to SmsActionReceiver
        Intent logItIntent = new Intent(context, SmsActionReceiver.class);
        logItIntent.setAction(SmsActionReceiver.ACTION_QUICK_LOG);
        logItIntent.putExtra(SmsActionReceiver.EXTRA_NOTIF_ID, NOTIFICATION_ID);

        // Must be MUTABLE — RemoteInput needs to attach its result extras onto this
        // PendingIntent, which FLAG_IMMUTABLE blocks outright (throws on notify()).
        PendingIntent logItPending = PendingIntent.getBroadcast(
                context,
                NOTIFICATION_ID,
                logItIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE
        );

        // RemoteInput for free-text entry
        RemoteInput remoteInput = new RemoteInput.Builder(SmsActionReceiver.KEY_QUICK_LOG_REPLY)
                .setLabel("What did you pay for?")
                .build();

        // Build the notification
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle("Log a payment")
                .setContentText("Tap to quickly log what you just paid for")
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setAutoCancel(false)
                .setOngoing(true) // always on — swiping it away shouldn't be how you lose it
                .addAction(
                        new NotificationCompat.Action.Builder(
                                R.drawable.ic_stat_notify,
                                "Log it",
                                logItPending
                        )
                                .addRemoteInput(remoteInput)
                                .build()
                );

        nm.notify(NOTIFICATION_ID, builder.build());
    }

    /**
     * Dismiss the standing notification (e.g., if user opts out or uninstalls the feature).
     */
    public static void dismissQuickLogNotification(Context context) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(NOTIFICATION_ID);
        }
    }
}
