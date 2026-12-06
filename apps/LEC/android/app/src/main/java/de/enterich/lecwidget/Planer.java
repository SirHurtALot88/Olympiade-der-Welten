package de.enterich.lecwidget;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;

/** Abruf alle 15 Minuten (Android-Minimum) plus sofortiger Abruf auf Wunsch. */
final class Planer {
    private static final int JOB_REGELMAESSIG = 1;
    private static final int JOB_SOFORT = 2;

    private Planer() {}

    static void regelmaessig(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js == null || js.getPendingJob(JOB_REGELMAESSIG) != null) return;
        js.schedule(new JobInfo.Builder(JOB_REGELMAESSIG, new ComponentName(c, AbrufJob.class))
                .setPeriodic(15 * 60 * 1000L)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build());
    }

    static void sofort(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js == null) return;
        js.schedule(new JobInfo.Builder(JOB_SOFORT, new ComponentName(c, AbrufJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .build());
    }

    static void allesStoppen(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js != null) js.cancelAll();
    }
}
