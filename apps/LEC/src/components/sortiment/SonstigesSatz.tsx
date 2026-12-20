"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Anzeigensatz eines Angebots außerhalb von Sammelkarten setzen (2 bis 20 %); überträgt nur dieses Angebot zu eBay. */
export function SonstigesSatz({ itemId, aktuell, vorschlag }: { itemId: string; aktuell: number | null; vorschlag: number | null }) {
  const router = useRouter();
  const [satz, setSatz] = useState(String(vorschlag ?? aktuell ?? 9).replace(".", ","));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function setzen() {
    const zahl = Number(satz.replace(",", "."));
    if (!Number.isFinite(zahl)) return setMsg({ ok: false, text: "Zahl eingeben." });
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/sonstiges/satz", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId, satz: zahl }) });
      const b = (await res.json().catch(() => ({}))) as { error?: string; satz?: number };
      if (!res.ok) setMsg({ ok: false, text: b.error ?? `Fehler ${res.status}` });
      else {
        setMsg({ ok: true, text: `${String(b.satz).replace(".", ",")} % bei eBay gesetzt.` });
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "Keine Verbindung." });
    } finally {
      setBusy(false);
    }
  }
  return (
    <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      <input value={satz} onChange={(e) => setSatz(e.target.value)} inputMode="decimal" aria-label="Anzeigensatz in Prozent" style={{ width: 52 }} disabled={busy} />
      <button type="button" className="bst-btn" disabled={busy} onClick={() => void setzen()}>
        {busy ? "…" : "Setzen"}
      </button>
      {msg && <span className="bst-sub" style={{ color: msg.ok ? undefined : "var(--bad, #f85149)" }}>{msg.text}</span>}
    </span>
  );
}
