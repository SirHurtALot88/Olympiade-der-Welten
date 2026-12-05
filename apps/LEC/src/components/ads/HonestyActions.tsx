"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Start- und Ende-Knopf der Ehrlichkeitsprobe. */
export function HonestyActions({ running, id, recommended }: { running: boolean; id?: string; recommended: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function call(body: Record<string, unknown>) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/ads/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Fehlgeschlagen.");
      else router.refresh();
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ads-actions">
      {running ? (
        <button className="bst-btn" disabled={busy} onClick={() => confirm("Test jetzt beenden? Gruppe A geht zurück auf ihren alten Satz.") && call({ action: "end", id })}>
          Test beenden
        </button>
      ) : (
        <button
          className="bst-btn pri"
          disabled={busy}
          onClick={() => (recommended || confirm("Der Januar ist durch die Preisrunde gestört, empfohlen ist der Start ab Februar. Trotzdem jetzt starten?")) && call({ action: "start" })}
        >
          Ehrlichkeitsprobe starten
        </button>
      )}
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}
