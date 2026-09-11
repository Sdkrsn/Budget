package com.siddharth.expensetracker.sms;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * Backstop for banks that never send a transaction SMS for UPI payments (SBI, in this app's
 * original case) — reads Google Pay's own payment notification instead, the instant it posts,
 * regardless of which bank was behind the payment. Only runs at all once the user explicitly
 * grants "Notification access" for this app in Android Settings (Settings.ACTION_NOTIFICATION_
 * LISTENER_SETTINGS) — there's no runtime permission dialog for this, unlike SMS.
 *
 * Reuses the exact same approve/decline notification, SharedPreferences queue, and dedupe
 * window as the SMS pipeline (SmsParser), so a GPay-sourced item flows through the identical
 * "tap Approve → lands in Pending tray" path the rest of the app already knows about.
 */
public class PaymentNotificationListenerService extends NotificationListenerService {

    // Google Pay (India) package name.
    private static final String PKG_GPAY = "com.google.android.apps.nbu.paisa.user";

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            handle(sbn);
        } catch (Exception ignored) {
            // A malformed/unexpected notification here should never crash the listener —
            // that would silently kill capture for every other notification after it too.
        }
    }

    private void handle(StatusBarNotification sbn) {
        if (sbn == null || sbn.getPackageName() == null) return;
        if (!PKG_GPAY.equals(sbn.getPackageName())) return;
        if (sbn.getNotification() == null) return;

        Bundle extras = sbn.getNotification().extras;
        if (extras == null) return;

        CharSequence title = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        CharSequence text = extras.getCharSequence(Notification.EXTRA_TEXT);

        StringBuilder combined = new StringBuilder();
        if (title != null) combined.append(title).append(" ");
        combined.append(bigText != null ? bigText : (text != null ? text : ""));
        String body = combined.toString().trim();
        if (body.isEmpty()) return;

        SmsParser.Transaction txn = GPayNotificationParser.extractTransaction(body);
        if (txn == null) return;

        long now = System.currentTimeMillis();
        SharedPreferences prefs = getApplicationContext().getSharedPreferences(SmsParser.PREFS, MODE_PRIVATE);
        if (SmsParser.isRecentDuplicate(prefs, txn.amount, txn.sign, now)) return;
        SmsParser.rememberAmount(prefs, txn.amount, txn.sign, now);

        SmsParser.showApprovalNotification(getApplicationContext(), txn, body, now, "a GPay notification");
    }
}
