"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** "Jetzt prüfen": ruft den kompakten Bestellabruf (nur neueste Bestellungen) und lädt die Seite neu. */
export function OrdersSyncButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/orders-sync", { method: "POST" });
      const d = (await r.json().catch(() => null)) as { error?: string; message?: string; report?: { newRefs: string[]; fetched: number } } | null;
      if (!r.ok) setMsg(d?.message ?? d?.error ?? "Abruf fehlgeschlagen.");
      else {
        const n = d?.report?.newRefs.length ?? 0;
        setMsg(n > 0 ? `${n} neue Bestellung${n === 1 ? "" : "en"}` : "Keine neue Bestellung");
        router.refresh();
      }
    } catch {
      setMsg("Abruf fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="bst-sync">
      <button type="button" className="bst-btn" disabled={busy} onClick={() => void run()}>
        {busy ? "Prüfe …" : "Jetzt prüfen"}
      </button>
      {msg && <span className="bst-foot" role="status">{msg}</span>}
    </span>
  );
}
