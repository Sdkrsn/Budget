package com.siddharth.expensetracker.sms;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "SmsReader",
    permissions = {
        @Permission(
            strings = { Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS },
            alias = "sms"
        )
    }
)
public class SmsReaderPlugin extends Plugin {

    // PermissionState#toString() returns the lowercase state name ("granted"), not the
    // enum constant name ("GRANTED") — comparing case-sensitively here always failed and
    // silently skipped the inbox scan, even when the permission truly was granted.
    private boolean isSmsGranted() {
        return "granted".equalsIgnoreCase(getPermissionState("sms").toString());
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", isSmsGranted());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestSmsPermission(PluginCall call) {
        requestPermissionForAlias("sms", call, "permissionCallback");
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        boolean granted = isSmsGranted();
        if (granted) {
            SmsScanner.markCaughtUpToNow(getContext());
        }
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void scanForNewSms(PluginCall call) {
        if (isSmsGranted()) {
            SmsScanner.scan(getContext());
        }
        call.resolve();
    }

    @PluginMethod
    public void drainApprovedQueue(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(SmsActionReceiver.PREFS, Context.MODE_PRIVATE);
        JSArray results = new JSArray();
        try {
            JSONArray arr = new JSONArray(prefs.getString(SmsActionReceiver.KEY_QUEUE, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                JSObject item = new JSObject();
                item.put("amount", o.getDouble("amount"));
                item.put("sign", o.optInt("sign", -1));
                item.put("acctSuffix", o.isNull("acctSuffix") ? null : o.optString("acctSuffix", null));
                item.put("raw", o.optString("raw", ""));
                item.put("bankHint", o.optString("bankHint", ""));
                item.put("ts", o.getLong("ts"));
                results.put(item);
            }
        } catch (Exception ignored) {}
        prefs.edit().remove(SmsActionReceiver.KEY_QUEUE).apply();
        JSObject ret = new JSObject();
        ret.put("items", results);
        call.resolve(ret);
    }

    @PluginMethod
    public void drainQuickLogQueue(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(SmsActionReceiver.PREFS, Context.MODE_PRIVATE);
        JSArray results = new JSArray();
        try {
            JSONArray arr = new JSONArray(prefs.getString(SmsActionReceiver.KEY_QUICK_LOG_QUEUE, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                JSObject item = new JSObject();
                item.put("text", o.getString("text"));
                item.put("ts", o.getLong("ts"));
                results.put(item);
            }
        } catch (Exception ignored) {}
        prefs.edit().remove(SmsActionReceiver.KEY_QUICK_LOG_QUEUE).apply();
        JSObject ret = new JSObject();
        ret.put("items", results);
        call.resolve(ret);
    }
}
