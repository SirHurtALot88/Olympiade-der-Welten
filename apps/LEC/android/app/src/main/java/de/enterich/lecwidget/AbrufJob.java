package de.enterich.lecwidget;

import android.app.job.JobParameters;
import android.app.job.JobService;

public class AbrufJob extends JobService {
    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            Abruf.holen(getApplicationContext());
            LecWidget.alleZeichnen(getApplicationContext());
            jobFinished(params, false);
        }, "lec-abruf").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
