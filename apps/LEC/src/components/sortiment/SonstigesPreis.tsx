"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Preis eines Angebots außerhalb von Sammelkarten bei eBay setzen (Euro-Schritte, Endung ,99); überträgt nur den Preis. */
export function SonstigesPreis({ itemId, aktuell }: { itemId: string; aktuell: number | null }) {
  const router = useRouter();
  const [preis, setPreis] = useState(aktuell === null ? "" : aktuell.toFixed(2).replace(".", ","));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function setzen() {
    const zahl = Number(preis.replace(",", "."));
    if (!Number.isFinite(zahl)) return setMsg({ ok: false, text: "Zahl eingeben." });
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/sonstiges/preis", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId, preis: zahl }) });
      const b = (await res.json().catch(() => ({}))) as { error?: string; preis?: number; hinweise?: string[] };
      if (!res.ok) setMsg({ ok: false, text: b.error ?? `Fehler ${res.status}` });
      else {
        setMsg({ ok: true, text: `${(b.preis ?? zahl).toFixed(2).replace(".", ",")} € bei eBay gesetzt.${b.hinweise?.length ? ` ${b.hinweise.join(" ")}` : ""}` });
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
      <input value={preis} onChange={(e) => setPreis(e.target.value)} inputMode="decimal" aria-label="Preis in Euro" style={{ width: 64 }} disabled={busy} />
      <button type="button" className="bst-btn" disabled={busy} onClick={() => void setzen()}>
        {busy ? "…" : "Preis setzen"}
      </button>
      {msg && <span className="bst-sub" style={{ color: msg.ok ? undefined : "var(--bad, #f85149)" }}>{msg.text}</span>}
    </span>
  );
}
