"use client";

import { useState } from "react";

/** Zweistufig: erst Hinweis mit Anzahl, dann ausdrücklich bestätigen. Beenden bei eBay lässt sich nicht rückgängig machen. */
export function BeendenKnopf({ tage, anzahl }: { tage: number; anzahl: number }) {
  const [stufe, setStufe] = useState<"zu" | "frage" | "laeuft" | "fertig">("zu");
  const [text, setText] = useState("");
  if (anzahl === 0) return null;
  async function los() {
    setStufe("laeuft");
    try {
      const res = await fetch("/api/ladenhueter-beenden", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tage, erwartet: anzahl }) });
      const j = await res.json();
      if (!res.ok) setText(j.message ?? "Nicht beendet.");
      else
        setText(`${j.beendet} beendet, ${j.schonBeendet} waren schon beendet, ${j.fehler.length} Fehler${j.fehler.length ? ` (${j.fehler.map((f: { itemId: string | null; meldung?: string }) => `${f.itemId}: ${f.meldung}`).join("; ")})` : ""}${j.nochOffen ? `. Noch ${j.nochOffen} offen: bitte noch einmal klicken.` : "."}`);
    } catch (e) {
      setText(`Fehler: ${e instanceof Error ? e.message : String(e)}`);
    }
    setStufe("fertig");
  }
  return (
    <div className="bst-note" style={{ marginTop: 8 }}>
      {stufe === "zu" && (
        <button type="button" className="bst-btn" onClick={() => setStufe("frage")}>
          Alle {anzahl.toLocaleString("de-DE")} markierten Ladenhüter bei eBay beenden …
        </button>
      )}
      {stufe === "frage" && (
        <>
          <b>
            {anzahl.toLocaleString("de-DE")} Angebote werden bei eBay beendet (mehr als {tage} Tage nicht verkauft, zum Auslisten markiert). Das lässt sich nicht rückgängig machen. Bestand und Preise bleiben unberührt, in LEC wird nichts gelöscht.
          </b>{" "}
          <button type="button" className="bst-btn" onClick={los}>
            Ja, jetzt beenden
          </button>{" "}
          <button type="button" className="bst-btn" onClick={() => setStufe("zu")}>
            Abbrechen
          </button>
        </>
      )}
      {stufe === "laeuft" && <span>Beende bei eBay, bitte warten …</span>}
      {stufe === "fertig" && <span>{text} Seite neu laden, um die Liste zu aktualisieren.</span>}
    </div>
  );
}
