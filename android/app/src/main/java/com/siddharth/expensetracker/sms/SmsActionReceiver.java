package com.siddharth.expensetracker.sms;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Handles the "Approve" / "Decline" buttons on the transaction-capture notification.
 * Approve queues the transaction (in SharedPreferences, native side) for the app to
 * pick up next time it's opened; Decline just dismisses it. Neither requires the
 * app to be running.
 */
public class SmsActionReceiver extends BroadcastReceiver {

    public static final String ACTION_APPROVE = "com.siddharth.expensetracker.sms.APPROVE";
    public static final String ACTION_DECLINE = "com.siddharth.expensetracker.sms.DECLINE";
    public static final String EXTRA_AMOUNT = "amount";
    public static final String EXTRA_SIGN = "sign";
    public static final String EXTRA_ACCT_SUFFIX = "acct_suffix";
    public static final String EXTRA_RAW = "raw";
    public static final String EXTRA_NOTIF_ID = "notif_id";

    public static final String PREFS = SmsReceiver.PREFS;
    public static final String KEY_QUEUE = "approved_queue";

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        int notifId = intent.getIntExtra(EXTRA_NOTIF_ID, -1);
        if (notifId != -1) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(notifId);
        }

        if (ACTION_APPROVE.equals(action)) {
            playTone(ToneGenerator.TONE_PROP_ACK);
            double amount = intent.getDoubleExtra(EXTRA_AMOUNT, 0);
            int sign = intent.getIntExtra(EXTRA_SIGN, -1);
            String acctSuffix = intent.getStringExtra(EXTRA_ACCT_SUFFIX);
            String raw = intent.getStringExtra(EXTRA_RAW);
            enqueueApproved(context, amount, sign, acctSuffix, raw);
        } else if (ACTION_DECLINE.equals(action)) {
            playTone(ToneGenerator.TONE_PROP_NACK);
        }
        // Decline otherwise has nothing more to do — it's already dismissed and never touches app data.
    }

    /** A short confirm/dismiss tone through the notification stream — no bundled audio asset needed. */
    private void playTone(int tone) {
        try {
            ToneGenerator tg = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 80);
            tg.startTone(tone, 150);
            new Handler(Looper.getMainLooper()).postDelayed(tg::release, 300);
        } catch (Exception ignored) {}
    }

    private void enqueueApproved(Context context, double amount, int sign, String acctSuffix, String raw) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_QUEUE, "[]"));
            JSONObject entry = new JSONObject();
            entry.put("amount", amount);
            entry.put("sign", sign);
            entry.put("acctSuffix", acctSuffix == null ? JSONObject.NULL : acctSuffix);
            entry.put("raw", raw == null ? "" : raw);
            entry.put("ts", System.currentTimeMillis());
            arr.put(entry);
            prefs.edit().putString(KEY_QUEUE, arr.toString()).apply();
        } catch (Exception ignored) {}
    }
}
