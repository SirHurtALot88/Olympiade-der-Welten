package de.enterich.lecwidget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONObject;

/**
 * Einrichtung: LEC-Adresse und Widget-Schlüssel. Kommt auch direkt aus LEC über lecwidget://einrichten?u=…&k=…
 * oder nimmt eine eingefügte Widget-Adresse (…/api/widget?k=…) und zieht Schlüssel und Adresse heraus.
 */
public class EinrichtenActivity extends Activity {
    private EditText basisFeld, schluesselFeld;
    private TextView status;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        int pad = dp(20);
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setPadding(pad, pad, pad, pad);
        scroll.addView(l);

        l.addView(text("LEC Widget", 24, true));
        l.addView(text("Zeigt Umsatz, Plan, Versand, Renner und Top-Seller aus Lord Enterich Cards auf dem Startbildschirm. Jeder Kasten öffnet LEC an der passenden Stelle.", 15, false));

        l.addView(abstand(16));
        l.addView(text("LEC-Adresse", 13, true));
        basisFeld = feld(Speicher.basis(this), InputType.TYPE_TEXT_VARIATION_URI);
        l.addView(basisFeld);

        l.addView(abstand(12));
        l.addView(text("Widget-Schlüssel (oder die ganze Widget-Adresse einfügen)", 13, true));
        schluesselFeld = feld(Speicher.schluessel(this), InputType.TYPE_TEXT_VARIATION_URI);
        l.addView(schluesselFeld);

        l.addView(abstand(12));
        Button speichern = new Button(this);
        speichern.setText("Speichern und testen");
        speichern.setOnClickListener(x -> speichernUndTesten());
        l.addView(speichern);

        status = text("", 15, false);
        l.addView(status);

        l.addView(abstand(20));
        Button anheften = new Button(this);
        anheften.setText("Widget auf den Startbildschirm legen");
        anheften.setOnClickListener(x -> anheften());
        l.addView(anheften);
        l.addView(text("Danach das Widget lange drücken und an den Ecken auf die gewünschte Größe ziehen, z. B. eine ganze Seite. "
                + "Oben rechts auf „Stand“ tippen lädt sofort neu, sonst alle 15 Minuten.", 14, false));

        l.addView(abstand(20));
        l.addView(text("Den Schlüssel gibt es in LEC unter Einstellungen > Handy-Widget. Er erlaubt nur das Lesen dieser Summen, nicht das Login.", 13, false));

        setContentView(scroll);
        uebernehmeLink(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        uebernehmeLink(intent);
    }

    private void uebernehmeLink(Intent intent) {
        Uri u = intent != null ? intent.getData() : null;
        if (u == null || !"lecwidget".equals(u.getScheme())) return;
        String k = u.getQueryParameter("k");
        String basis = u.getQueryParameter("u");
        if (basis != null && !basis.isEmpty()) basisFeld.setText(basis);
        if (k != null && !k.isEmpty()) {
            schluesselFeld.setText(k);
            speichernUndTesten();
        }
    }

    private void speichernUndTesten() {
        String basis = basisFeld.getText().toString().trim();
        String k = schluesselFeld.getText().toString().trim();
        // Eingefügte Adresse wie https://…/api/widget?k=… oder …/api/widget/bild?k=…
        if (k.startsWith("http")) {
            Uri u = Uri.parse(k);
            String kk = u.getQueryParameter("k");
            if (kk != null) {
                k = kk;
                basis = u.getScheme() + "://" + u.getAuthority();
            }
        }
        while (basis.endsWith("/")) basis = basis.substring(0, basis.length() - 1);
        if (!basis.startsWith("http")) basis = "https://" + basis;
        if (k.isEmpty()) {
            status.setText("Bitte den Widget-Schlüssel eintragen.");
            return;
        }
        basisFeld.setText(basis);
        schluesselFeld.setText(k);
        Speicher.setzeZugang(this, basis, k);
        status.setText("Teste …");
        new Thread(() -> {
            String fehler = Abruf.holen(getApplicationContext());
            String ergebnis;
            if (fehler == null) {
                String monat = "";
                try {
                    JSONObject d = new JSONObject(Speicher.json(this));
                    JSONObject m = d.optJSONObject("monat");
                    if (m != null) monat = " Monat bisher " + m.optString("umsatzText") + ".";
                } catch (Exception ignore) {
                }
                ergebnis = "Verbunden." + monat + (LecWidget.anzahl(this) == 0 ? " Jetzt das Widget auf den Startbildschirm legen." : " Das Widget ist aktualisiert.");
            } else {
                ergebnis = "Nicht verbunden: " + fehler + ". Adresse und Schlüssel prüfen.";
            }
            LecWidget.alleZeichnen(getApplicationContext());
            if (fehler == null) Planer.regelmaessig(getApplicationContext());
            runOnUiThread(() -> status.setText(ergebnis));
        }).start();
    }

    private void anheften() {
        AppWidgetManager m = getSystemService(AppWidgetManager.class);
        if (m != null && m.isRequestPinAppWidgetSupported()) {
            m.requestPinAppWidget(new ComponentName(this, LecWidget.class), null, null);
        } else {
            status.setText("Startbildschirm lange drücken > Widgets > LEC Widget wählen.");
        }
    }

    private TextView text(String s, int sp, boolean fett) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        if (fett) t.setTypeface(t.getTypeface(), android.graphics.Typeface.BOLD);
        t.setPadding(0, dp(4), 0, dp(4));
        return t;
    }

    private EditText feld(String wert, int typ) {
        EditText e = new EditText(this);
        e.setSingleLine(true);
        e.setInputType(InputType.TYPE_CLASS_TEXT | typ | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        e.setText(wert);
        e.setGravity(Gravity.START);
        e.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return e;
    }

    private TextView abstand(int dp) {
        TextView t = new TextView(this);
        t.setHeight(dp(dp));
        return t;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
