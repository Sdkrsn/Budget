package com.siddharth.expensetracker.sms;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.view.accessibility.AccessibilityEvent;

import androidx.core.app.NotificationCompat;
import androidx.core.app.RemoteInput;

import com.siddharth.expensetracker.MainActivity;
import com.siddharth.expensetracker.R;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Backstop #2 for SBI (which posts neither a transaction SMS nor a bank notification for UPI
 * payments): watches for GPay/BHIM losing window focus back to the launcher or another app, and
 * asks "did you just pay?" — a much smaller ask than reading full screen content (only window
 * focus events, never node content), but Android shows the same "can observe your actions"
 * accessibility warning regardless of scope.
 *
 * Skips the prompt entirely when PaymentNotificationListenerService already caught a real
 * transaction moments earlier (see SmsParser.hadRecentCapture) — otherwise every balance check
 * or QR scan in GPay would also pop a prompt, which trains the user to dismiss it reflexively.
 */
public class AppCloseWatcherService extends AccessibilityService {

    private static final Set<String> WATCHED_PACKAGES = new HashSet<>(Arrays.asList(
        "com.google.android.apps.nbu.paisa.user", // Google Pay
        "in.org.npci.upiapp"                       // BHIM
    ));

    private static final String PREFS = "app_close_watcher_prefs";
    private static final String KEY_LAST_PROMPT_TS = "last_prompt_ts";
    private static final long MIN_PROMPT_GAP_MS = 20 * 1000;      // never nag more than once per 20s
    private static final long STALE_FOCUS_MS = 5 * 60 * 1000;      // ignore focus tracked before a service restart
    private static final long SUPPRESS_IF_REAL_CAPTURE_MS = 15 * 1000;

    private String lastWatchedPackage = null;
    private long lastWatchedAt = 0;

    @Override
    protected void onServiceConnected() {
        AccessibilityServiceInfo info = new AccessibilityServiceInfo();
        info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED;
        info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC;
        info.notificationTimeout = 200;
        setServiceInfo(info);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        try {
            handle(event);
        } catch (Exception ignored) {
            // Never let a single malformed event kill the watcher for the rest of the session.
        }
    }

    @Override
    public void onInterrupt() {}

    private void handle(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        CharSequence pkgSeq = event.getPackageName();
        if (pkgSeq == null) return;
        String pkg = pkgSeq.toString();

        if (WATCHED_PACKAGES.contains(pkg)) {
            lastWatchedPackage = pkg;
            lastWatchedAt = System.currentTimeMillis();
            return;
        }

        String left = lastWatchedPackage;
        if (left == null) return;
        lastWatchedPackage = null;
        if (System.currentTimeMillis() - lastWatchedAt > STALE_FOCUS_MS) return;

        maybePrompt(left);
    }

    private void maybePrompt(String pkg) {
        long now = System.currentTimeMillis();

        SharedPreferences capturePrefs = getApplicationContext().getSharedPreferences(SmsParser.PREFS, MODE_PRIVATE);
        if (SmsParser.hadRecentCapture(capturePrefs, now, SUPPRESS_IF_REAL_CAPTURE_MS)) return;

        SharedPreferences prefs = getApplicationContext().getSharedPreferences(PREFS, MODE_PRIVATE);
        if (now - prefs.getLong(KEY_LAST_PROMPT_TS, 0) < MIN_PROMPT_GAP_MS) return;
        prefs.edit().putLong(KEY_LAST_PROMPT_TS, now).apply();

        String appLabel = pkg.contains("nbu.paisa") ? "Google Pay" : "BHIM";
        showPrompt(appLabel);
    }

    private void showPrompt(String appLabel) {
        Context context = getApplicationContext();
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                SmsParser.CHANNEL_ID, "Transaction capture", NotificationManager.IMPORTANCE_HIGH
            );
            nm.createNotificationChannel(channel);
        }

        int notifId = (int) (System.currentTimeMillis() % Integer.MAX_VALUE);

        // Tapping the notification body (not an action button) still just opens the app.
        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(
            context, notifId, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        // "Log it" attaches an inline RemoteInput — tapping it opens a text box right in the
        // notification shade (no need to unlock/open the app). The typed sentence ("paid 30 for
        // egg puff from my sbi account") is parsed on the JS side, which has the live category
        // and account list SmsActionReceiver has no access to. The PendingIntent MUST be mutable
        // for RemoteInput to attach its result extras — FLAG_IMMUTABLE silently breaks this on
        // Android 12+.
        Intent logIntent = new Intent(context, SmsActionReceiver.class);
        logIntent.setAction(SmsActionReceiver.ACTION_QUICK_LOG);
        logIntent.putExtra(SmsActionReceiver.EXTRA_NOTIF_ID, notifId);
        PendingIntent logPending = PendingIntent.getBroadcast(
            context, notifId + 2, logIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE
        );
        RemoteInput remoteInput = new RemoteInput.Builder(SmsActionReceiver.KEY_QUICK_LOG_REPLY)
            .setLabel("e.g. \"paid 30 for egg puff from sbi\"")
            .build();
        NotificationCompat.Action logAction = new NotificationCompat.Action.Builder(
            R.drawable.ic_stat_notify, "Log it", logPending
        ).addRemoteInput(remoteInput).build();

        // "Didn't pay" reuses the Decline path purely to cancel this notification + give a
        // quiet tap-confirmation tone — it never touches the approved-transaction queue.
        Intent dismissIntent = new Intent(context, SmsActionReceiver.class);
        dismissIntent.setAction(SmsActionReceiver.ACTION_DECLINE);
        dismissIntent.putExtra(SmsActionReceiver.EXTRA_NOTIF_ID, notifId);
        PendingIntent dismissPending = PendingIntent.getBroadcast(
            context, notifId + 1, dismissIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, SmsParser.CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle("Just paid with " + appLabel + "?")
            .setContentText("Tap \"Log it\" and type what it was for, or \"Didn't pay\" to dismiss.")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(openPending)
            .addAction(logAction)
            .addAction(R.drawable.ic_stat_notify, "Didn't pay", dismissPending);

        nm.notify(notifId, builder.build());
    }
}
