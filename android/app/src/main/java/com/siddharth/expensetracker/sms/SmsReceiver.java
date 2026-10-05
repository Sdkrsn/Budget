package com.siddharth.expensetracker.sms;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Telephony;
import android.telephony.SmsMessage;

/**
 * Best-effort live listener: catches an incoming debit SMS immediately, IF
 * nothing higher-priority (typically the phone's default SMS app) aborts the
 * broadcast first — which it very often does, since Android lets the default
 * SMS app consume SMS_RECEIVED before other apps see it. SmsScanner (reading
 * the shared SMS inbox on a timer/app-resume) is the reliable path; this is
 * just a bonus for when it isn't swallowed upstream.
 */
public class SmsReceiver extends BroadcastReceiver {

    public static final String PREFS = SmsParser.PREFS;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;

        SmsMessage[] messages = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (messages == null || messages.length == 0) return;

        StringBuilder bodyBuilder = new StringBuilder();
        for (SmsMessage msg : messages) {
            if (msg != null && msg.getMessageBody() != null) {
                bodyBuilder.append(msg.getMessageBody());
            }
        }
        String body = bodyBuilder.toString();
        SmsParser.Transaction txn = SmsParser.extractTransaction(body);
        if (txn == null) return;
        txn.bankHint = messages[0].getOriginatingAddress();

        long now = System.currentTimeMillis();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (SmsParser.isRecentDuplicate(prefs, txn.amount, txn.sign, now)) return;
        SmsParser.rememberAmount(prefs, txn.amount, txn.sign, now);

        SmsParser.showApprovalNotification(context, txn, body, now);
    }
}
