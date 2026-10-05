package com.siddharth.expensetracker.sms;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Backstop for banks that never send a transaction SMS for UPI payments (SBI, in this app's
 * original case) — reads a UPI app's own payment notification instead, the instant it posts,
 * regardless of which bank was behind the payment. Watches both Google Pay and BHIM, since SBI
 * users route through either. Only runs at all once the user explicitly grants "Notification
 * access" for this app in Android Settings (Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS) —
 * there's no runtime permission dialog for this, unlike SMS.
 *
 * Reuses the exact same approve/decline notification, SharedPreferences queue, and dedupe
 * window as the SMS pipeline (SmsParser), so a GPay/BHIM-sourced item flows through the identical
 * "tap Approve → lands in Pending tray" path the rest of the app already knows about.
 */
public class PaymentNotificationListenerService extends NotificationListenerService {

    private static final Set<String> WATCHED_PACKAGES = new HashSet<>(Arrays.asList(
        "com.google.android.apps.nbu.paisa.user", // Google Pay (India)
        "in.org.npci.upiapp",                      // BHIM
        "com.google.android.gm"                    // Gmail — bank alert emails (Axis sends email, not SMS)
    ));

    private static final String PKG_GMAIL = "com.google.android.gm";
    private static final java.util.regex.Pattern BANK_NAME = java.util.regex.Pattern.compile(
        "axis|indus|sbi|state bank|hdfc|icici|kotak", java.util.regex.Pattern.CASE_INSENSITIVE);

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
        if (!WATCHED_PACKAGES.contains(sbn.getPackageName())) return;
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

        boolean fromGmail = PKG_GMAIL.equals(sbn.getPackageName());
        SmsParser.Transaction txn;
        if (fromGmail) {
            if (!BANK_NAME.matcher(body).find()) return;
            txn = SmsParser.extractTransaction(body);
            if (txn != null) txn.bankHint = title != null ? title.toString() : null;
        } else {
            txn = UpiNotificationParser.extractTransaction(body);
        }
        if (txn == null) return;

        long now = System.currentTimeMillis();
        SharedPreferences prefs = getApplicationContext().getSharedPreferences(SmsParser.PREFS, MODE_PRIVATE);
        if (SmsParser.isRecentDuplicate(prefs, txn.amount, txn.sign, now)) return;
        SmsParser.rememberAmount(prefs, txn.amount, txn.sign, now);
        SmsParser.rememberCaptureNow(prefs);

        String sourceLabel;
        if (fromGmail) sourceLabel = "a bank email";
        else if (sbn.getPackageName().contains("nbu.paisa")) sourceLabel = "a Google Pay notification";
        else sourceLabel = "a BHIM notification";
        SmsParser.showApprovalNotification(getApplicationContext(), txn, body, now, sourceLabel);
    }
}
