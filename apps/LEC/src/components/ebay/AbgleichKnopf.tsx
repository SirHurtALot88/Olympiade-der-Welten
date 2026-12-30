"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Knopf „Jetzt mit eBay abgleichen“: startet den direkten Abgleich aller aktiven Angebote (nur lesen bei eBay). */
export function AbgleichKnopf() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function los() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ebay/angebote-abgleich", { method: "POST" });
      const b = (await res.json().catch(() => ({}))) as { message?: string; stand?: { angebote: number; zugeordnet: number; preiseGeaendert: number; nummernKorrigiert: number } };
      if (!res.ok) setMsg({ ok: false, text: b.message ?? `Fehler ${res.status}` });
      else {
        const s = b.stand;
        setMsg({ ok: true, text: s ? `Fertig: ${s.angebote} aktive Angebote, ${s.zugeordnet} zugeordnet, ${s.preiseGeaendert} Preise neu, ${s.nummernKorrigiert} Nummern korrigiert.` : "Fertig." });
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "Keine Verbindung zum Server." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" className="bst-btn" onClick={los} disabled={busy}>
        {busy ? "Gleiche ab …" : "Jetzt mit eBay abgleichen"}
      </button>
      {msg && <span style={{ fontSize: 13, color: msg.ok ? "var(--good, #3fb950)" : "var(--bad, #f85149)" }}>{msg.text}</span>}
    </div>
  );
}
