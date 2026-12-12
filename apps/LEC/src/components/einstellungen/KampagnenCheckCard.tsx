"use client";

import { useState } from "react";
import type { KampagnenPruefung } from "@/lib/ebay/kampagnen";

/** Kampagnen-Prüfung (nur lesend): welche Art Kampagne läuft, und ob LEC Angebote einzeln in eine Kampagne mit Satz je Angebot legen kann. */
export function KampagnenCheckCard() {
  const [r, setR] = useState<KampagnenPruefung | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function pruefe() {
    setBusy(true);
    setFehler(null);
    try {
      const res = await fetch("/api/ebay/kampagnen", { method: "POST" });
      const b = (await res.json().catch(() => ({}))) as { result?: KampagnenPruefung; message?: string };
      if (res.ok && b.result) setR(b.result);
      else setFehler(b.message ?? `Fehler ${res.status}`);
    } catch {
      setFehler("Keine Verbindung zum Server.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="bst-card">
      <h3>eBay-Kampagnen prüfen</h3>
      <p className="bst-sub">Nur lesend: Welche Werbekampagnen laufen, mit dynamischem oder festem Satz, regelbasiert oder mit einzeln ausgewählten Angeboten. Davon hängt ab, ob LEC Sätze je Angebot (4–15 %) setzen kann.</p>
      <button type="button" className="chip" onClick={() => void pruefe()} disabled={busy}>
        {busy ? "Prüft …" : "Kampagnen prüfen"}
      </button>
      {fehler && <p style={{ color: "var(--crit)", fontSize: 12.5 }}>{fehler}</p>}
      {r && (
        <div style={{ marginTop: 10, fontSize: 13 }}>
          <p style={{ fontWeight: 600, color: r.verschiebbar ? "var(--good)" : "var(--warn)" }}>{r.fazit}</p>
          <table className="bst-table" style={{ width: "100%", fontSize: 12.5 }}>
            <thead>
              <tr><th>Kampagne</th><th>Status</th><th>Modell</th><th>Satz</th><th>Auswahl</th><th className="num">Anzeigen</th></tr>
            </thead>
            <tbody>
              {r.kampagnen.map((k) => (
                <tr key={k.id}>
                  <td>{k.name}</td>
                  <td>{k.status}</td>
                  <td>{k.modell === "COST_PER_SALE" ? "allgemein (je Verkauf)" : k.modell === "COST_PER_CLICK" ? "Priorität (je Klick)" : k.modell}</td>
                  <td>{k.satzArt === "dynamisch" ? `dynamisch${k.deckel != null ? `, Deckel ${k.deckel} %` : ""}` : k.satz != null ? `fest ${k.satz} %` : k.satzArt}</td>
                  <td>{k.regelbasiert ? "regelbasiert" : "einzeln"}</td>
                  <td className="num">{k.anzeigen ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
