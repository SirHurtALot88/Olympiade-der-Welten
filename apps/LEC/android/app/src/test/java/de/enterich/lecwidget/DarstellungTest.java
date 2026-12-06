package de.enterich.lecwidget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.RemoteViews;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;

/**
 * Zeichnet das Widget mit Beispielzahlen in mehreren Größen (Probebilder unter app/build/widget-proben) und prüft,
 * dass bei wenig Platz zuerst Top-Seller und Tagesbalken weichen. Mit -Dwidget.json=/pfad/zur/antwort.json
 * lässt sich eine echte /api/widget-Antwort zeichnen (die Datei gehört nicht ins Repo).
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "w411dp-h914dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class DarstellungTest {

    private Context vorbereiten() throws Exception {
        Context c = RuntimeEnvironment.getApplication();
        String pfad = System.getProperty("widget.json");
        String json;
        if (pfad != null && !pfad.isEmpty()) {
            json = new String(Files.readAllBytes(Paths.get(pfad)), StandardCharsets.UTF_8);
        } else {
            try (InputStream in = getClass().getClassLoader().getResourceAsStream("widget-beispiel.json")) {
                json = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            }
        }
        Speicher.setzeZugang(c, Speicher.STANDARD_BASIS, "test");
        Speicher.merkeErfolg(c, json);
        return c;
    }

    private View zeichne(Context c, String name, int breiteDp, int hoeheDp) throws Exception {
        RemoteViews rv = Darstellung.baue(c, breiteDp, hoeheDp);
        FrameLayout eltern = new FrameLayout(c);
        View v = rv.apply(c, eltern);
        float d = c.getResources().getDisplayMetrics().density;
        int w = Math.round(breiteDp * d), h = Math.round(hoeheDp * d);
        v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, w, h);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        b.eraseColor(0xFF3A3346);
        v.draw(new Canvas(b));
        File dir = new File("build/widget-proben");
        dir.mkdirs();
        try (FileOutputStream out = new FileOutputStream(new File(dir, name + ".png"))) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
        return v;
    }

    @Test
    public void ganzeSeite() throws Exception {
        View v = zeichne(vorbereiten(), "seite-4x5", 380, 600);
        assertEquals(View.VISIBLE, v.findViewById(R.id.top_liste).getVisibility());
        assertEquals(View.VISIBLE, v.findViewById(R.id.tage).getVisibility());
        // Jede Renner- und Top-Seller-Zeile ist einzeln antippbar (Artikel in LEC).
        assertTrue(v.findViewById(R.id.r0).hasOnClickListeners());
        assertTrue(v.findViewById(R.id.s0).hasOnClickListeners());
    }

    @Test
    public void grossUndKlein() throws Exception {
        Context c = vorbereiten();
        zeichne(c, "riesig-4x6", 380, 760);
        zeichne(c, "mittel-4x4", 380, 470);
        View klein = zeichne(c, "klein-4x3", 380, 340);
        assertEquals(View.GONE, klein.findViewById(R.id.top_liste).getVisibility());
        assertEquals(View.VISIBLE, klein.findViewById(R.id.tabelle).getVisibility());
    }

    /** Erst „nicht eingerichtet“, dann Daten: der Startbildschirm wendet das Update auf die alte Ansicht an (reapply). */
    @Test
    public void nachEinrichtungAllesWiederDa() throws Exception {
        Context c = RuntimeEnvironment.getApplication();
        c.getSharedPreferences("lec", Context.MODE_PRIVATE).edit().clear().commit();
        FrameLayout eltern = new FrameLayout(c);
        View v = Darstellung.baue(c, 380, 600).apply(c, eltern);
        assertEquals(View.GONE, v.findViewById(R.id.monat).getVisibility());
        vorbereiten();
        Darstellung.baue(c, 380, 600).reapply(c, v);
        for (int id : new int[]{R.id.monat, R.id.tage, R.id.tabelle, R.id.boxen, R.id.renner_liste, R.id.top_liste}) {
            assertEquals(View.VISIBLE, v.findViewById(id).getVisibility());
        }
        assertEquals(View.GONE, v.findViewById(R.id.hinweis).getVisibility());
    }

    @Test
    public void planWeichtAus() {
        Darstellung.Plan gross = Darstellung.plane(380, 600, 3);
        assertTrue(gross.top && gross.tage && gross.rennerListe);
        Darstellung.Plan klein = Darstellung.plane(380, 340, 3);
        assertTrue(!klein.top);
    }
}
