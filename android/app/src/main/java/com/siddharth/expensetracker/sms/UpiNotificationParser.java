package com.siddharth.expensetracker.sms;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parses Google Pay's own payment notification text — the backstop for banks (like SBI, in
 * this app's original use case) that don't send a transaction SMS for UPI payments at all,
 * so there's nothing for SmsParser to ever catch. GPay itself always shows a notification the
 * instant a payment completes, regardless of which bank sent it or whether that bank texts.
 *
 * The exact wording is a best-effort match against Google Pay's common phrasing ("₹500 paid
 * to X", "You received ₹500 from Y") and is NOT verified against a live sample — if it isn't
 * catching real payments, or is catching things it shouldn't, the fix is almost always a
 * one-line regex tweak once we see the actual notification text that didn't match.
 */
final class GPayNotificationParser {

    private static final Pattern AMOUNT_PATTERN = Pattern.compile("₹\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)");

    private static final Pattern DEBIT_PATTERN = Pattern.compile("\\b(?:paid|sent)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern CREDIT_PATTERN = Pattern.compile("\\breceived\\b", Pattern.CASE_INSENSITIVE);

    // A request, a not-yet-final status, or a reminder — never a completed transaction, even if
    // "paid"/"received"/an amount also happen to appear in the same text.
    private static final Pattern EXCLUDE_PATTERN = Pattern.compile(
        "request|pending|processing|fail|declin|remind|scheduled|expir",
        Pattern.CASE_INSENSITIVE
    );

    private GPayNotificationParser() {}

    static SmsParser.Transaction extractTransaction(String body) {
        if (body == null || body.isEmpty()) return null;
        if (EXCLUDE_PATTERN.matcher(body).find()) return null;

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

        // GPay's text doesn't name which bank account was used, so there's no suffix to route by —
        // the app falls back to its usual default-account guess, and the user can correct it at confirm time.
        return new SmsParser.Transaction(amount, sign, null);
    }
}
