"use client";

import { useState } from "react";
import type { KampagnenPruefung } from "@/lib/ebay/kampagnen";
import type { Ueberblick } from "@/lib/ebay/anzeigenSetzen";

/** Kampagnen-Prüfung (nur lesend): welche Art Kampagne läuft, und ob LEC Angebote einzeln in eine Kampagne mit Satz je Angebot legen kann. */
export function KampagnenCheckCard() {
  const [r, setR] = useState<KampagnenPruefung | null>(null);
  const [u, setU] = useState<Ueberblick | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function pruefe() {
    setBusy(true);
    setFehler(null);
    try {
      const res = await fetch("/api/ebay/kampagnen", { method: "POST" });
      const b = (await res.json().catch(() => ({}))) as { result?: KampagnenPruefung; ueberblick?: Ueberblick | null; message?: string };
      if (res.ok && b.result) {
        setR(b.result);
        setU(b.ueberblick ?? null);
      }
      else setFehler(b.message ?? `Fehler ${res.status}`);
    } catch {
      setFehler("Keine Verbindung zum Server.");
    } finally {
      setBusy(false);
    }
  }
  async function uebernehmen(id: string, name: string, anzahl: number) {
    const ok = window.confirm(
      `Die Kampagne „${name}“ (${anzahl} Angebote) wird bei eBay BEENDET.\n\nDanach legt LEC sofort alle aktiven Angebote in die Kampagne „LEC Satz je Angebot“ (Satz je Angebot, sonst 9 %), damit keine Lücke ohne Werbung entsteht. Du zahlst dann nur noch den LEC-Satz, nicht zusätzlich den der alten Kampagne.\n\nWirklich beenden und übernehmen?`,
    );
    if (!ok) return;
    setBusy(true);
    setFehler(null);
    setMeldung(null);
    try {
      const res = await fetch("/api/ebay/anzeigen-setzen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "alte-uebernehmen", campaignId: id, bestaetigt: true }) });
      const b = (await res.json().catch(() => ({}))) as { beendet?: string; ergebnis?: { zaehler: Record<string, number> }; message?: string; error?: string };
      if (res.ok && b.ergebnis) {
        const z = b.ergebnis.zaehler;
        setMeldung(`„${b.beendet}“ ist beendet. LEC-Kampagne: ${z.gesetzt} neu, ${z.aktualisiert} geändert, ${z.verschoben} verschoben, ${z.blockiert} blockiert, ${z.fehler} Fehler, ${z.abweichungen} Abweichungen. Bitte noch einmal „Kampagnen prüfen“.`);
      } else setFehler(b.message ?? b.error ?? `Fehler ${res.status}`);
    } catch {
      setFehler("Keine Verbindung zum Server.");
    } finally {
      setBusy(false);
    }
  }
  const regel = r ? r.kampagnen.filter((k) => k.status === "RUNNING" && k.modell === "COST_PER_SALE" && k.regelbasiert && k.name !== "LEC Satz je Angebot") : [];
  return (
    <section className="bst-card">
      <h3>eBay-Kampagnen prüfen</h3>
      <p className="bst-sub">Nur lesend: Welche Werbekampagnen laufen, mit dynamischem oder festem Satz, regelbasiert oder mit einzeln ausgewählten Angeboten. Davon hängt ab, ob LEC Sätze je Angebot (4–15 %) setzen kann.</p>
      <button type="button" className="chip" onClick={() => void pruefe()} disabled={busy}>
        {busy ? "Prüft …" : "Kampagnen prüfen"}
      </button>
      {fehler && <p style={{ color: "var(--crit)", fontSize: 12.5 }}>{fehler}</p>}
      {meldung && <p style={{ color: "var(--good)", fontSize: 12.5 }}>{meldung}</p>}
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
          {u && (
            <div style={{ marginTop: 10 }}>
              <p style={{ fontWeight: 600 }}>
                Deine {u.gesamt} aktiven Angebote: {u.kampagnen.filter((k) => k.meineAngebote > 0).map((k) => `${k.meineAngebote} in „${k.name}“`).join(", ") || "in keiner Kampagne"}
                {u.ohneKampagne > 0 ? `, ${u.ohneKampagne} ohne Kampagne` : ""}.
              </p>
              <p>
                LEC-Kampagne „LEC Satz je Angebot“: {u.lecVorhanden ? "vorhanden" : "noch nicht angelegt (wird beim ersten Setzen angelegt)"}. Blockiert (regelbasierte Kampagne): {u.blockiert}.
                {u.doppelt > 0 ? ` ACHTUNG: ${u.doppelt} Angebote stecken in mehr als einer Kampagne.` : ""}
              </p>
            </div>
          )}
          {regel.map((k) => (
            <div key={k.id} className="bst-note" style={{ marginTop: 10 }}>
              Die Kampagne „{k.name}“ ist regelbasiert; ihre Angebote kann LEC nicht einzeln umstellen.
              <br />
              <button type="button" className="chip" disabled={busy} onClick={() => void uebernehmen(k.id, k.name, k.anzeigen ?? u?.kampagnen.find((x) => x.id === k.id)?.anzeigen ?? 0)}>
                Alte Kampagne beenden und alle Angebote in die LEC-Kampagne übernehmen
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
