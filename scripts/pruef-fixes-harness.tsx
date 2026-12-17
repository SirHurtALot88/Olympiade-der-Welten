/** HARNESS Sichtprüfung der kleinen Fixes aus dem Prüf-Durchgang 16.12.: die ECHTE Abgabe-Rückfrage (`useAbgabeFrage`) und die ECHTE Wertungsart-Marke. Aufruf über aufnahme-pruef-fixes.mjs. */
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { useAbgabeFrage } from "@/app/foundation/legacy-lineup-lab/AbgabeFrage";
import { WertungsartMarke } from "@/app/foundation/legacy-lineup-lab/WertungsartMarke";
import { wertungsModusAnzeige } from "@/lib/resolve/wertungs-modus";
import "@/components/foundation/broadcast/broadcast.css";
import "@/app/foundation/legacy-lineup-lab/einsatzliste-modern.css";

const q = new URLSearchParams(location.search);
const ansicht = q.get("ansicht") || "abgabe";

function Abgabe() {
  const abgabe = useAbgabeFrage();
  const [antwort, setAntwort] = useState("noch keine");
  const leer = q.get("modus") !== "gesetzt";
  return (
    // Bewusst OHNE `.bc` außen: so sitzt der Dialog wie in der echten Einsatzliste (Fehler 17.12.: Farben fehlten).
    <div style={{ height: "100vh", padding: 24, color: "#eee", background: "#16130d", zoom: 0.8 }}>
      <div style={{ marginBottom: 12 }}>Aufstellung (Platzhalter hinter dem Dialog)</div>
      <button
        type="button"
        data-testid="harness-abgeben"
        onClick={async () => {
          const ja = await abgabe.frage({
            titel: "Aufstellung abgeben?",
            zeilen: [leer ? "Keine Formkarte, kein Kapitän" : "Formkarte(n) gesetzt · Kapitän gesetzt"],
            warnung: leer ? "Ohne Formkarte und ohne Kapitän ist das fast nie Absicht und danach nicht mehr zu ändern." : null,
            hinweis: "Danach lassen sich Aufstellung, Kapitän und Formkarten für diesen Spieltag nicht mehr ändern.",
            jaText: "Abgeben und festlegen",
          });
          setAntwort(ja ? "ja" : "nein");
        }}
      >
        Weiter Abgeben
      </button>
      <div data-testid="harness-antwort" style={{ marginTop: 12 }}>Antwort: {antwort}</div>
      {abgabe.dialog}
    </div>
  );
}

function Marke() {
  const m = wertungsModusAnzeige("time-trial", "team", 6, false)!;
  return (
    <div className="bc elm" style={{ height: "100vh", padding: 24 }}>
      <div style={{ border: "1px solid var(--bc-linie)", borderRadius: 6, padding: 16, width: "60vw" }}>
        <div style={{ color: "var(--bc-leise)", marginBottom: 8 }}>Feld der Einsatzliste (Platzhalter)</div>
        <WertungsartMarke modus={m} />
      </div>
    </div>
  );
}

createRoot(document.getElementById("wurzel")!).render(ansicht === "marke" ? <Marke /> : <Abgabe />);
document.title = "harness-bereit";
