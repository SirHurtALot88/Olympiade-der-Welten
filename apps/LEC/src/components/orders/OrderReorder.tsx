"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { NachkaufHinweis } from "./NachkaufHinweis";

const QTYS = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20];
const dayFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });

/**
 * Nachbestellen direkt an der Bestellposition: Cardmarket-Link zum Nachkaufen und "Nachbestellt" mit Menge,
 * ohne den Artikel zu oeffnen. Dieselbe Markierung wie im Artikel-Fenster (/api/article-reordered).
 */
export function OrderReorder({ articleId, suggestedQty, cardmarketUrl, reorderedAt, reorderedQty, priceStepLine = null, haendlerPreis = null }: { articleId: string; suggestedQty: number | null; cardmarketUrl: string | null; reorderedAt: string | null; reorderedQty: number | null; priceStepLine?: string | null; haendlerPreis?: number | null }) {
  const router = useRouter();
  const start = suggestedQty && suggestedQty > 0 ? suggestedQty : 3;
  const [qty, setQty] = useState(start);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function set(reordered: boolean) {
    setBusy(true);
    setFailed(false);
    try {
      const r = await fetch(`/api/article-reordered/${encodeURIComponent(articleId)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reordered, qty: reordered ? qty : null }) });
      if (r.ok) router.refresh();
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const options = QTYS.includes(start) ? QTYS : [...QTYS, start].sort((a, b) => a - b);
  return (
    <div className="bst-ek bst-reorder">
      {reorderedAt ? (
        <>
          <span className="bst-pill good">
            nachbestellt am {dayFmt.format(new Date(reorderedAt))}
            {reorderedQty ? ` · ${reorderedQty} Stk` : ""}
          </span>
          <button type="button" className="bst-btn" disabled={busy} onClick={() => set(false)} title="Zurücknehmen: der Hinweis „Nachbestellen“ kommt wieder, wenn der Artikel knapp ist.">
            Zurücknehmen
          </button>
        </>
      ) : (
        <>
          {cardmarketUrl && (
            <a className="bst-btn" href={cardmarketUrl} target="_blank" rel="noopener noreferrer" title="Öffnet die Karte bei Cardmarket (nur Deutsch, ab NM), dort kaufst du nach.">
              Bei Cardmarket nachbestellen ↗
            </a>
          )}
          <label>
            Menge{" "}
            <select value={qty} onChange={(e) => setQty(Number(e.target.value))} aria-label="Menge nachbestellt">
              {options.map((n) => (
                <option key={n} value={n}>
                  {n} Stk
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="bst-btn pri" disabled={busy} onClick={() => set(true)} title="Du hast nachbestellt: der Hinweis „Nachbestellen“ verschwindet, bis der Bestand steigt.">
            Nachbestellt
          </button>
        </>
      )}
      {failed && <span className="bst-pill crit">Speichern fehlgeschlagen</span>}
      {!reorderedAt && <NachkaufHinweis priceStepLine={priceStepLine} haendlerPreis={haendlerPreis} />}
    </div>
  );
}
