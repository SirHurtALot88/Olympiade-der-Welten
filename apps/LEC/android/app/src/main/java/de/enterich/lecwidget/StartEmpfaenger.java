package de.enterich.lecwidget;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Nach Neustart oder App-Update den regelmäßigen Abruf wieder einplanen. */
public class StartEmpfaenger extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String a = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        if (LecWidget.anzahl(context) > 0) {
            Planer.regelmaessig(context);
            Planer.sofort(context);
        }
    }
}
