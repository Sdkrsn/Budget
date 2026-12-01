package com.siddharth.expensetracker.sms;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import androidx.core.app.NotificationCompat;
import androidx.core.app.RemoteInput;

import com.siddharth.expensetracker.R;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Handles the "Approve" / "Decline" buttons on the transaction-capture notification, plus the
 * free-text "Log it" reply on the App-Close prompt. Approve/Log-it both queue something (in
 * SharedPreferences, native side) for the app to pick up next time it's opened; Decline just
 * dismisses it. None of this requires the app to be running.
 */
public class SmsActionReceiver extends BroadcastReceiver {

    public static final String ACTION_APPROVE = "com.siddharth.expensetracker.sms.APPROVE";
    public static final String ACTION_DECLINE = "com.siddharth.expensetracker.sms.DECLINE";
    public static final String ACTION_QUICK_LOG = "com.siddharth.expensetracker.sms.QUICK_LOG";
    public static final String EXTRA_AMOUNT = "amount";
    public static final String EXTRA_SIGN = "sign";
    public static final String EXTRA_ACCT_SUFFIX = "acct_suffix";
    public static final String EXTRA_RAW = "raw";
    public static final String EXTRA_BANK_HINT = "bank_hint";
    public static final String EXTRA_NOTIF_ID = "notif_id";

    /** Key of the RemoteInput attached to the "Log it" action — read back via RemoteInput.getResultsFromIntent. */
    public static final String KEY_QUICK_LOG_REPLY = "quick_log_reply";

    public static final String PREFS = SmsReceiver.PREFS;
    public static final String KEY_QUEUE = "approved_queue";
    public static final String KEY_QUICK_LOG_QUEUE = "quick_log_queue";

    /** Separate from QuickLogNotification.NOTIFICATION_ID — the "Logged" confirmation is a
     *  transient toast, never the standing notification itself, so confirming a log can never
     *  leave the shade without the "Log a payment" prompt. */
    private static final int CONFIRMATION_NOTIF_ID = 9002;

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        int notifId = intent.getIntExtra(EXTRA_NOTIF_ID, -1);

        if (ACTION_APPROVE.equals(action)) {
            if (notifId != -1) cancelNotification(context, notifId);
            playTone(ToneGenerator.TONE_PROP_ACK);
            double amount = intent.getDoubleExtra(EXTRA_AMOUNT, 0);
            int sign = intent.getIntExtra(EXTRA_SIGN, -1);
            String acctSuffix = intent.getStringExtra(EXTRA_ACCT_SUFFIX);
            String raw = intent.getStringExtra(EXTRA_RAW);
            String bankHint = intent.getStringExtra(EXTRA_BANK_HINT);
            enqueueApproved(context, amount, sign, acctSuffix, raw, bankHint);
        } else if (ACTION_DECLINE.equals(action)) {
            if (notifId != -1) cancelNotification(context, notifId);
            playTone(ToneGenerator.TONE_PROP_NACK);
            // Nothing more to do — it's already dismissed and never touches app data.
        } else if (ACTION_QUICK_LOG.equals(action)) {
            CharSequence reply = getQuickLogReply(intent);
            if (reply != null && reply.toString().trim().length() > 0) {
                String text = reply.toString().trim();
                playTone(ToneGenerator.TONE_PROP_ACK);
                enqueueQuickLog(context, text);
                showLoggedConfirmation(context, text);
            }
            // Either way — logged or left blank — the standing "Log a payment" notification
            // (id QuickLogNotification.NOTIFICATION_ID) is restored/kept so you're never left
            // without it after logging a payment; you shouldn't have to reopen the app for it.
            QuickLogNotification.postQuickLogNotification(context);
        }
    }

    private void cancelNotification(Context context, int notifId) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(notifId);
    }

    private CharSequence getQuickLogReply(Intent intent) {
        Bundle results = RemoteInput.getResultsFromIntent(intent);
        return results != null ? results.getCharSequence(KEY_QUICK_LOG_REPLY) : null;
    }

    /** A small transient "logged" toast confirming what was typed, separate from the standing
     *  notification so it can auto-dismiss on its own without taking the standing prompt with it. */
    private void showLoggedConfirmation(Context context, String text) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, SmsParser.CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentText("Logged — check Pending in Expenses")
            .setRemoteInputHistory(new CharSequence[]{text})
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setAutoCancel(true)
            .setTimeoutAfter(5000);
        nm.notify(CONFIRMATION_NOTIF_ID, builder.build());
    }

    private void enqueueQuickLog(Context context, String text) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_QUICK_LOG_QUEUE, "[]"));
            JSONObject entry = new JSONObject();
            entry.put("text", text);
            entry.put("ts", System.currentTimeMillis());
            arr.put(entry);
            prefs.edit().putString(KEY_QUICK_LOG_QUEUE, arr.toString()).apply();
        } catch (Exception ignored) {}
    }

    /** A short confirm/dismiss tone through the notification stream — no bundled audio asset needed. */
    private void playTone(int tone) {
        try {
            ToneGenerator tg = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 80);
            tg.startTone(tone, 150);
            new Handler(Looper.getMainLooper()).postDelayed(tg::release, 300);
        } catch (Exception ignored) {}
    }

    private void enqueueApproved(Context context, double amount, int sign, String acctSuffix, String raw, String bankHint) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_QUEUE, "[]"));
            JSONObject entry = new JSONObject();
            entry.put("amount", amount);
            entry.put("sign", sign);
            entry.put("acctSuffix", acctSuffix == null ? JSONObject.NULL : acctSuffix);
            entry.put("raw", raw == null ? "" : raw);
            entry.put("bankHint", bankHint == null ? "" : bankHint);
            entry.put("ts", System.currentTimeMillis());
            arr.put(entry);
            prefs.edit().putString(KEY_QUEUE, arr.toString()).apply();
        } catch (Exception ignored) {}
    }
}
