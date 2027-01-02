"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { TrashState } from "@/lib/ads/trashRegel";

/** Trash-Regel (Chris 02.01.2027): Schalter zum Abstellen, letzter Lauf und „Preise zurücknehmen“. */
export function TrashRegelKarte({ stand }: { stand: TrashState }) {
  const router = useRouter();
  const [an, setAn] = useState(stand.an);
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const lauf = stand.letzterLauf;

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setMeldung(null);
    try {
      const res = await fetch("/api/trash-regel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const b = (await res.json().catch(() => ({}))) as Record<string, unknown> & { message?: string };
      if (!res.ok) {
        setMeldung(b.message ?? `Fehler ${res.status}`);
        return null;
      }
      return b;
    } catch {
      setMeldung("Keine Verbindung zum Server.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bst-card">
      <h3>Trash-Regel: günstige Karten auf 3,99 €</h3>
      <p className="bst-sub">
        Nachts (2 bis 5 Uhr) gehen Einzelkarten zwischen 3,99 € und 5 € auf 3,99 €: nach 90 Tagen ohne Verkauf, wenn die Werbung seit 7 Tagen auf 20 % steht, sonst nach 180 Tagen. Nie tiefer.
        Karten in Tests und in der Ladenhüter-Gruppe bleiben außen vor, ebenso Karten, deren Preis du nach einer Senkung selbst geändert hast (90 Tage).
      </p>
      <div className="bst-actions">
        <button type="button" className="chip" disabled={busy} aria-pressed={an} onClick={async () => { const b = await post({ action: "schalter", an: !an }); if (b) { setAn(!an); router.refresh(); } }}>
          Trash-Regel: {an ? "AN" : "AUS"}
        </button>
        {lauf && !lauf.zurueckgenommen && lauf.gesenkt.length > 0 && (
          <button
            type="button"
            className="chip"
            disabled={busy}
            onClick={async () => {
              if (!window.confirm(`Die ${lauf.gesenkt.length} Preise des letzten Laufs zurücknehmen? Die Regel wird dabei ausgeschaltet.`)) return;
              const b = await post({ action: "zurueck" });
              if (b) { setAn(false); setMeldung(`${b.zurueck} Preise zurückgesetzt${Number(b.fehler) > 0 ? `, ${b.fehler} Fehler` : ""}.`); router.refresh(); }
            }}
          >
            Letzten Lauf zurücknehmen
          </button>
        )}
      </div>
      {lauf ? (
        <p className="bst-sub">
          Letzter Lauf {lauf.tag}: {lauf.gesenkt.length} gesenkt{lauf.fehler.length ? `, ${lauf.fehler.length} Fehler` : ""}{lauf.rest ? `, ${lauf.rest} folgen` : ""}{lauf.zurueckgenommen ? " (zurückgenommen)" : ""}.
          {lauf.gesenkt.length > 0 && ` ${lauf.gesenkt.slice(0, 8).map((g) => g.name).join("; ")}${lauf.gesenkt.length > 8 ? " …" : ""}`}
        </p>
      ) : (
        <p className="bst-sub">Noch kein Lauf.</p>
      )}
      {meldung && <div className="bst-note">{meldung}</div>}
    </section>
  );
}
