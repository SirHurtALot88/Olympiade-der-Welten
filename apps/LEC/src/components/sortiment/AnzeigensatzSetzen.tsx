"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const MIN = 2;
const MAX = 20;
const pc = (n: number) => `${n.toFixed(1).replace(".", ",")} %`;
const klemme = (n: number) => Math.min(MAX, Math.max(MIN, Math.round(n * 2) / 2));

/**
 * Anzeigensatz von Hand setzen und direkt bei eBay setzen (Chris 15.12.2026), analog zum Preis. Regler und −/+ in 0,5-%-Schritten, 2 bis 20 %.
 * Der Handsatz bleibt stehen, die Regeln senken ihn nicht von sich aus.
 */
export function AnzeigensatzSetzen({ articleId, aktuell, onDone }: { articleId: string; aktuell: number; onDone?: (rate: number) => void }) {
  const router = useRouter();
  const [satz, setSatz] = useState(klemme(aktuell));
  const [basis, setBasis] = useState(aktuell);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function setzen() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/article-ad-rate/${encodeURIComponent(articleId)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ rate: satz }) });
      const b = (await res.json().catch(() => ({}))) as { message?: string; ebay?: boolean };
      if (!res.ok) setMsg({ ok: false, text: b.message ?? `Fehler ${res.status}` });
      else {
        setBasis(satz);
        setMsg({ ok: true, text: b.ebay === false ? (b.message ?? "Gespeichert.") : `Bei eBay gesetzt: ${pc(satz)}` });
        onDone?.(satz);
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "Keine Verbindung zum Server." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bd-preis" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Anzeigensatz {pc(basis)} →</span>
      <button type="button" className="chip" disabled={busy || satz <= MIN} onClick={() => setSatz(klemme(satz - 0.5))} aria-label="0,5 Prozentpunkte weniger">
        −
      </button>
      <input type="range" min={MIN} max={MAX} step={0.5} value={satz} disabled={busy} onChange={(e) => setSatz(klemme(Number(e.target.value)))} aria-label="Anzeigensatz in Prozent" style={{ width: 140 }} />
      <button type="button" className="chip" disabled={busy || satz >= MAX} onClick={() => setSatz(klemme(satz + 0.5))} aria-label="0,5 Prozentpunkte mehr">
        +
      </button>
      <b style={{ fontVariantNumeric: "tabular-nums", minWidth: 52, textAlign: "center" }}>{pc(satz)}</b>
      <button type="button" className="chip bd-dt-primary" disabled={busy || Math.abs(satz - basis) < 0.05} onClick={() => void setzen()} title="Setzt nur den Anzeigensatz direkt bei eBay (Preis und Bestand bleiben unberührt). Ein Handsatz wird von den Regeln nicht gesenkt.">
        {busy ? "Setze …" : "Satz bei eBay setzen"}
      </button>
      {msg && <small style={{ color: msg.ok ? "var(--good)" : "var(--crit)", flexBasis: "100%" }}>{msg.text}</small>}
    </div>
  );
}
