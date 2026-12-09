"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
/** Auf die Preisstufe x,99 bringen (Chris' Preisregel: Euro-Schritte). */
const stufe = (n: number) => Math.max(0.99, Math.floor(n) + 0.99);

/**
 * VK direkt bei eBay setzen (Chris 09.12.2026: „wir können nun direkt hier im Artikel den Preis umstellen“). Ersetzt den Link
 * „Preis ändern ↗“ zum eBay-Formular. Vorgabe ist der Preis-Schritt aus der Preisrunde (falls einer ansteht), sonst der jetzige VK.
 */
export function EbayPreisSetzen({ articleId, vk, vorschlag, onDone }: { articleId: string; vk: number | null; vorschlag?: number | null; onDone?: (price: number) => void }) {
  const router = useRouter();
  const start = vorschlag ?? (vk != null ? stufe(vk) : 0.99);
  const [preis, setPreis] = useState(start);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function setzen() {
    if (!window.confirm(`Preis bei eBay auf ${eur(preis)} setzen${vk != null ? ` (jetzt ${eur(vk)})` : ""}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/article-price/${encodeURIComponent(articleId)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ price: preis }) });
      const b = (await res.json().catch(() => ({}))) as { message?: string; hinweise?: string[] };
      if (!res.ok) setMsg({ ok: false, text: b.message ?? `Fehler ${res.status}` });
      else {
        setMsg({ ok: true, text: `Bei eBay gesetzt: ${eur(preis)}${b.hinweise?.length ? ` · ${b.hinweise.join(" · ")}` : ""}` });
        onDone?.(preis);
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
      <span style={{ fontSize: 12.5, color: "var(--muted)" }}>VK bei eBay{vk != null ? ` ${eur(vk)}` : ""} →</span>
      <button type="button" className="chip" disabled={busy || preis <= 0.99} onClick={() => setPreis(stufe(preis - 1))} aria-label="1 € weniger">
        −1 €
      </button>
      <b style={{ fontVariantNumeric: "tabular-nums", minWidth: 64, textAlign: "center" }}>{eur(preis)}</b>
      <button type="button" className="chip" disabled={busy} onClick={() => setPreis(stufe(preis + 1))} aria-label="1 € mehr">
        +1 €
      </button>
      <button type="button" className="chip bd-dt-primary" disabled={busy || (vk != null && Math.abs(preis - vk) < 0.005)} onClick={() => void setzen()} title="Setzt nur den Preis direkt bei eBay (Bestand bleibt unberührt).">
        {busy ? "Setze …" : "Bei eBay setzen"}
      </button>
      {msg && <small style={{ color: msg.ok ? "var(--good)" : "var(--crit)", flexBasis: "100%" }}>{msg.text}</small>}
    </div>
  );
}
