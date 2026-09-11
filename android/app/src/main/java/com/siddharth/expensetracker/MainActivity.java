package com.siddharth.expensetracker;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.siddharth.expensetracker.sms.SmsReaderPlugin;
import com.siddharth.expensetracker.sms.NotificationAccessPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SmsReaderPlugin.class);
        registerPlugin(NotificationAccessPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
