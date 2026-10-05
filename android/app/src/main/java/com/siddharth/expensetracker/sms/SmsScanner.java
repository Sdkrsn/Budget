package com.siddharth.expensetracker.sms;

import android.content.ContentResolver;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.provider.Telephony;

/**
 * Reads the shared SMS inbox (content://sms/inbox) for anything newer than
 * the last scan and runs it through the same debit-detection + approval
 * notification as the live receiver. This is the reliable path — see
 * SmsReceiver for why the live broadcast alone can't be trusted.
 */
public final class SmsScanner {

    private static final String KEY_LAST_SCAN = "last_scan_ts";

    private SmsScanner() {}

    /** Call when granting permission for the first time, so we don't dredge up years of old SMS. */
    public static void markCaughtUpToNow(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(SmsParser.PREFS, Context.MODE_PRIVATE);
        if (prefs.getLong(KEY_LAST_SCAN, -1) == -1) {
            prefs.edit().putLong(KEY_LAST_SCAN, System.currentTimeMillis()).apply();
        }
    }

    private static final String TAG = "SmsScanner";

    public static void scan(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(SmsParser.PREFS, Context.MODE_PRIVATE);
        long since = prefs.getLong(KEY_LAST_SCAN, System.currentTimeMillis());
        long newestSeen = since;
        android.util.Log.i(TAG, "Scanning since=" + since);

        ContentResolver resolver = context.getContentResolver();
        String[] projection = { Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE };
        String selection = Telephony.Sms.DATE + " > ?";
        String[] selectionArgs = { String.valueOf(since) };

        try (Cursor cursor = resolver.query(
            Telephony.Sms.Inbox.CONTENT_URI, projection, selection, selectionArgs, Telephony.Sms.DATE + " ASC"
        )) {
            if (cursor == null) return;
            int addressIdx = cursor.getColumnIndex(Telephony.Sms.ADDRESS);
            int bodyIdx = cursor.getColumnIndex(Telephony.Sms.BODY);
            int dateIdx = cursor.getColumnIndex(Telephony.Sms.DATE);

            while (cursor.moveToNext()) {
                String body = cursor.getString(bodyIdx);
                long date = cursor.getLong(dateIdx);
                if (date > newestSeen) newestSeen = date;

                SmsParser.Transaction txn = SmsParser.extractTransaction(body);
                android.util.Log.i(TAG, "Row date=" + date + " txn=" + (txn == null ? "null" : (txn.sign + "/" + txn.amount)));
                if (txn == null) continue;
                txn.bankHint = cursor.getString(addressIdx);

                if (SmsParser.isRecentDuplicate(prefs, txn.amount, txn.sign, date)) {
                    android.util.Log.i(TAG, "Skipping duplicate amount=" + txn.amount);
                    continue;
                }
                SmsParser.rememberAmount(prefs, txn.amount, txn.sign, date);
                SmsParser.showApprovalNotification(context, txn, body, date);
            }
        } catch (SecurityException e) {
            android.util.Log.e(TAG, "READ_SMS not granted", e);
        }

        prefs.edit().putLong(KEY_LAST_SCAN, newestSeen).apply();
    }
}
