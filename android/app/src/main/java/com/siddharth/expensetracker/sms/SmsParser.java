package com.siddharth.expensetracker.sms;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import com.siddharth.expensetracker.MainActivity;
import com.siddharth.expensetracker.R;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shared parsing/dedupe/notification logic used by both the live broadcast
 * receiver (works when nothing else aborts it first) and the SMS-inbox
 * scanner (the reliable fallback — see SmsScanner for why it's needed).
 *
 * Covers both directions: a card/account DEBIT ("...has been debited for
 * Rs.X...", "...spent...", "...paid...") and a bank account CREDIT
 * ("...has credit for Rs.X...", "...credited...", "...deposited..."),
 * since bank accounts send both, not just the credit card.
 */
final class SmsParser {

    static final String PREFS = "sms_reader_prefs";
    static final String KEY_RECENT = "recent_amounts";
    static final String KEY_LAST_CAPTURE_TS = "last_capture_ts";
    static final String CHANNEL_ID = "sms_capture";
    private static final long DEDUPE_WINDOW_MS = 5 * 60 * 1000;

    private static final Pattern AMOUNT_PATTERN = Pattern.compile(
        "(?:Rs\\.?|INR)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DEBIT_PATTERN = Pattern.compile(
        "debit(?:ed)?|spent|purchase|paid|txn|withdrawn",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern CREDIT_PATTERN = Pattern.compile(
        "credit(?:ed)?|deposited|received",
        Pattern.CASE_INSENSITIVE
    );
    // Matches the account/card identifier banks put in these alerts, e.g.
    // "A/C XXXXX224470", "a/c XX4521", "card ending 4521", "account no. 4521".
    private static final Pattern ACCOUNT_PATTERN = Pattern.compile(
        "(?:A/?[Cc]\\.?|account|card)\\s*(?:no\\.?|number|ending)?\\s*[Xx*]*([0-9]{3,6})",
        Pattern.CASE_INSENSITIVE
    );

    private SmsParser() {}

    /** A parsed transaction: magnitude, direction, and (if present) which account it's for. */
    static final class Transaction {
        final double amount;
        final int sign; // +1 credit (money in), -1 debit (money out)
        final String acctSuffix; // trailing digits identifying the account/card, or null
        String bankHint; // sender address or email sender name — identifies the bank when no digits are present

        Transaction(double amount, int sign, String acctSuffix) {
            this.amount = amount;
            this.sign = sign;
            this.acctSuffix = acctSuffix;
        }
    }

    /** Returns the parsed transaction if this body looks like a bank/card debit or credit alert, else null. */
    static Transaction extractTransaction(String body) {
        if (body == null || body.isEmpty()) return null;

        int sign;
        if (DEBIT_PATTERN.matcher(body).find()) {
            sign = -1;
        } else if (CREDIT_PATTERN.matcher(body).find()) {
            sign = 1;
        } else {
            return null;
        }

        Matcher amountMatcher = AMOUNT_PATTERN.matcher(body);
        if (!amountMatcher.find()) return null;
        double amount;
        try {
            amount = Double.parseDouble(amountMatcher.group(1).replace(",", ""));
        } catch (NumberFormatException e) {
            return null;
        }
        if (amount <= 0) return null;

        String acctSuffix = null;
        Matcher acctMatcher = ACCOUNT_PATTERN.matcher(body);
        if (acctMatcher.find()) {
            acctSuffix = acctMatcher.group(1);
        }

        return new Transaction(amount, sign, acctSuffix);
    }

    static boolean isRecentDuplicate(SharedPreferences prefs, double amount, int sign, long now) {
        JSONArray recent = readJsonArray(prefs, KEY_RECENT);
        for (int i = 0; i < recent.length(); i++) {
            JSONObject entry = recent.optJSONObject(i);
            if (entry == null) continue;
            boolean sameAmount = Math.abs(entry.optDouble("amount", -1) - amount) < 0.01;
            boolean sameSign = entry.optInt("sign", -1) == sign;
            boolean withinWindow = (now - entry.optLong("ts", 0)) < DEDUPE_WINDOW_MS;
            if (sameAmount && sameSign && withinWindow) return true;
        }
        return false;
    }

    static void rememberAmount(SharedPreferences prefs, double amount, int sign, long now) {
        JSONArray recent = readJsonArray(prefs, KEY_RECENT);
        JSONArray fresh = new JSONArray();
        for (int i = 0; i < recent.length(); i++) {
            JSONObject entry = recent.optJSONObject(i);
            if (entry != null && (now - entry.optLong("ts", 0)) < DEDUPE_WINDOW_MS) {
                fresh.put(entry);
            }
        }
        try {
            JSONObject entry = new JSONObject();
            entry.put("amount", amount);
            entry.put("sign", sign);
            entry.put("ts", now);
            fresh.put(entry);
        } catch (Exception ignored) {}
        prefs.edit().putString(KEY_RECENT, fresh.toString()).apply();
    }

    /** Marks that a real transaction was just captured (SMS or UPI-app notification) — lets
     *  AppCloseWatcherService skip its own "did you just pay?" prompt when this already fired. */
    static void rememberCaptureNow(SharedPreferences prefs) {
        prefs.edit().putLong(KEY_LAST_CAPTURE_TS, System.currentTimeMillis()).apply();
    }

    static boolean hadRecentCapture(SharedPreferences prefs, long now, long windowMs) {
        return (now - prefs.getLong(KEY_LAST_CAPTURE_TS, 0)) < windowMs;
    }

    private static JSONArray readJsonArray(SharedPreferences prefs, String key) {
        try {
            return new JSONArray(prefs.getString(key, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static final String TAG = "SmsParser";

    static void showApprovalNotification(Context context, Transaction txn, String rawBody, long uniqueSeed) {
        showApprovalNotification(context, txn, rawBody, uniqueSeed, "an SMS");
    }

    static void showApprovalNotification(Context context, Transaction txn, String rawBody, long uniqueSeed, String sourceLabel) {
        try {
            doShowApprovalNotification(context, txn, rawBody, uniqueSeed, sourceLabel);
        } catch (Exception e) {
            android.util.Log.e(TAG, "showApprovalNotification failed", e);
        }
    }

    private static void doShowApprovalNotification(Context rawContext, Transaction txn, String rawBody, long uniqueSeed, String sourceLabel) {
        // rawContext can be a ReceiverRestrictedContext (e.g. handed to us mid-broadcast, or very
        // early in the Activity/plugin lifecycle) — notifications posted through one of those can
        // get silently cleaned up once that transient scope ends. Always use the stable, long-lived
        // Application context for anything that needs to outlive the current callback.
        Context context = rawContext.getApplicationContext();
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            android.util.Log.e(TAG, "NotificationManager is null");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "Transaction capture", NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Asks you to approve or decline a transaction detected from an SMS");
            nm.createNotificationChannel(channel);
        }

        int notificationId = (int) (uniqueSeed % Integer.MAX_VALUE);
        String amountLabel = (txn.amount == Math.floor(txn.amount)) ? String.valueOf((long) txn.amount) : String.valueOf(txn.amount);
        boolean isDebit = txn.sign < 0;

        PendingIntent approvePending = actionPendingIntent(context, SmsActionReceiver.ACTION_APPROVE, txn, rawBody, notificationId, notificationId * 2);
        PendingIntent declinePending = actionPendingIntent(context, SmsActionReceiver.ACTION_DECLINE, txn, rawBody, notificationId, notificationId * 2 + 1);

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(
            context, notificationId, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = "₹" + amountLabel + (isDebit ? " spent" : " received") + " — is this real?";
        StringBuilder text = new StringBuilder("Detected from " + sourceLabel);
        if (txn.acctSuffix != null && txn.acctSuffix.length() >= 4) {
            text.append(" on ••").append(txn.acctSuffix.substring(txn.acctSuffix.length() - 4));
        }
        text.append(". Spam/duplicate, or should I add it?");

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(title)
            .setContentText(text.toString())
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(openPending)
            .addAction(R.drawable.ic_stat_notify, "Approve", approvePending)
            .addAction(R.drawable.ic_stat_notify, "Decline", declinePending);

        nm.notify(notificationId, builder.build());
    }

    private static PendingIntent actionPendingIntent(Context context, String action, Transaction txn, String rawBody, int notifId, int requestCode) {
        Intent intent = new Intent(context, SmsActionReceiver.class);
        intent.setAction(action);
        intent.putExtra(SmsActionReceiver.EXTRA_AMOUNT, txn.amount);
        intent.putExtra(SmsActionReceiver.EXTRA_SIGN, txn.sign);
        intent.putExtra(SmsActionReceiver.EXTRA_ACCT_SUFFIX, txn.acctSuffix);
        intent.putExtra(SmsActionReceiver.EXTRA_RAW, rawBody);
        intent.putExtra(SmsActionReceiver.EXTRA_BANK_HINT, txn.bankHint);
        intent.putExtra(SmsActionReceiver.EXTRA_NOTIF_ID, notifId);
        return PendingIntent.getBroadcast(
            context, requestCode, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
