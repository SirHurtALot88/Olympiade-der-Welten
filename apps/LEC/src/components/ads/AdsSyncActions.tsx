"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** „Jetzt abrufen“: Anzeigenzahlen der letzten 14 Tage über die eBay-Schnittstelle holen (dauert oft eine Minute). */
export function AdsSyncActions({ connected }: { connected: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/ebay/ads-sync", { method: "POST" });
      const d = (await r.json().catch(() => null)) as { message?: string } | null;
      if (!r.ok) setMsg(d?.message ?? "Abruf fehlgeschlagen.");
      else {
        setMsg("Abgerufen.");
        router.refresh();
      }
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ads-actions">
      <button className="bst-btn" disabled={busy || !connected} onClick={run} title={connected ? undefined : "Erst in den Einstellungen mit eBay verbinden."}>
        {busy ? "Ruft ab…" : "Jetzt abrufen"}
      </button>
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}
