package de.enterich.lecwidget;

import android.content.Context;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Holt /api/widget (nur Summen, nur lesend) mit dem Widget-Schlüssel. Läuft nie auf dem Haupt-Thread. */
final class Abruf {
    private Abruf() {}

    /** @return null bei Erfolg, sonst ein kurzer Fehlertext für die Anzeige. */
    static String holen(Context c) {
        if (!Speicher.eingerichtet(c)) return "Noch nicht eingerichtet";
        HttpURLConnection con = null;
        try {
            URL url = new URL(Speicher.basis(c) + "/api/widget");
            con = (HttpURLConnection) url.openConnection();
            con.setConnectTimeout(15000);
            con.setReadTimeout(30000);
            con.setRequestProperty("Authorization", "Bearer " + Speicher.schluessel(c));
            con.setRequestProperty("Accept", "application/json");
            int code = con.getResponseCode();
            if (code == 401 || code == 403) {
                String f = "Schlüssel ungültig";
                Speicher.merkeFehler(c, f);
                return f;
            }
            if (code != 200) {
                String f = "LEC antwortet nicht (" + code + ")";
                Speicher.merkeFehler(c, f);
                return f;
            }
            String text = lies(con.getInputStream());
            new JSONObject(text); // nur gültige Antworten speichern
            Speicher.merkeErfolg(c, text);
            return null;
        } catch (Exception e) {
            String f = "offline";
            Speicher.merkeFehler(c, f);
            return f;
        } finally {
            if (con != null) con.disconnect();
        }
    }

    private static String lies(InputStream in) throws java.io.IOException {
        try (InputStream s = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = s.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }
}
