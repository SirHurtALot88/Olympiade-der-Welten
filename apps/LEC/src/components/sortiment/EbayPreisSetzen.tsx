"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { starteAuftrag, usePreisAuftrag } from "@/components/shell/preisAuftraege";

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
/** Auf die Preisstufe x,99 bringen (Chris' Preisregel: Euro-Schritte). */
const stufe = (n: number) => Math.max(0.99, Math.floor(n) + 0.99);

/**
 * VK direkt bei eBay setzen (Chris 09.12.2026: „wir können nun direkt hier im Artikel den Preis umstellen“). Ersetzt den Link
 * „Preis ändern ↗“ zum eBay-Formular. Vorgabe ist der Preis-Schritt aus der Preisrunde (falls einer ansteht), sonst der jetzige VK.
 */
export function EbayPreisSetzen({ articleId, name, vk, vorschlag, onDone }: { articleId: string; name?: string; vk: number | null; vorschlag?: number | null; onDone?: (price: number) => void }) {
  const router = useRouter();
  const start = vorschlag ?? (vk != null ? stufe(vk) : 0.99);
  const [preis, setPreis] = useState(start);
  // Der Auftrag läuft im Hintergrund weiter (Chris 29.12.2026, Performance): Fenster schließen und die nächste Karte bearbeiten geht sofort,
  // Ergebnis und Fehler stehen zusätzlich unten rechts in der Preis-Leiste und hier, wenn das Fenster wieder offen ist.
  const auftrag = usePreisAuftrag(articleId);
  const busy = auftrag?.zustand === "laeuft";
  const msg = auftrag && auftrag.zustand !== "laeuft" ? { ok: auftrag.zustand === "ok", text: auftrag.text ?? "" } : null;
  const offen = useRef(true);
  useEffect(() => () => {
    offen.current = false;
  }, []);

  function setzen() {
    const p = preis;
    void starteAuftrag(articleId, name ?? articleId, p).then((r) => {
      if (!r.ok) return;
      if (offen.current) onDone?.(p);
      router.refresh();
    });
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
        {busy ? (auftrag?.text ?? "Setze …") : "Bei eBay setzen"}
      </button>
      {msg && <small style={{ color: msg.ok ? "var(--good)" : "var(--crit)", flexBasis: "100%" }}>{msg.text}</small>}
    </div>
  );
}
