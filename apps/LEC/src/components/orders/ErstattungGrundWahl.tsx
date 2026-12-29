"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const TEXT = { weg: "Karte weg (nicht angekommen, Kulanz)", zurueck: "Karte wieder da (Storno, Rücksendung)" } as const;

/** Grund einer eBay-Erstattung wählen (Chris 29.12.2026): entscheidet, ob Einkauf und Porto als Verlust zählen. */
export function ErstattungGrundWahl({ orderRef, grund, offen, versandt }: { orderRef: string; grund: "weg" | "zurueck"; offen: boolean; versandt: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function setze(g: "weg" | "zurueck") {
    setBusy(true);
    setFehler(null);
    try {
      const r = await fetch("/api/erstattung", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref: orderRef, grund: g }) });
      if (r.ok) router.refresh();
      else setFehler("Speichern hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 10 }}>
      <div className="bst-sub" style={{ marginBottom: 6 }}>
        {offen ? <b>Grund noch wählen.</b> : "Grund:"} {offen ? `Bis dahin rechnet LEC mit „${TEXT[grund]}“.` : TEXT[grund]}
        {!versandt ? " (nie versandt)" : ""}
      </div>
      <div className="bst-row" style={{ gap: 8, flexWrap: "wrap" }}>
        {(["weg", "zurueck"] as const).map((g) => (
          <button key={g} type="button" className="bst-btn" disabled={busy || (!offen && grund === g)} onClick={() => setze(g)} aria-pressed={!offen && grund === g}>
            {!offen && grund === g ? "✓ " : ""}
            {TEXT[g]}
          </button>
        ))}
      </div>
      {fehler && <div className="bst-note">{fehler}</div>}
    </div>
  );
}
