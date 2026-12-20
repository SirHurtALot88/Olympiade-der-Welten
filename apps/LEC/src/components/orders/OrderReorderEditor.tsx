"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const inputStyle = { width: 90, padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--panel2)", color: "inherit", font: "inherit" } as const;

/** "Nachbestellt" direkt an der Bestellposition eintragen (Menge, optional neuer EK) oder wieder zurücknehmen; gleiche Route wie im Artikel. */
export function OrderReorderEditor({ articleId, reorderedLabel }: { articleId: string; reorderedLabel: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState("3");
  const [ek, setEk] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(reordered: boolean) {
    setBusy(true);
    try {
      const q = Number(qty);
      const e = Number(ek.trim().replace(",", "."));
      const r = await fetch(`/api/article-reordered/${encodeURIComponent(articleId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reordered, qty: reordered && Number.isInteger(q) && q >= 1 ? q : null, ek: reordered && Number.isFinite(e) && e > 0 ? e : null }),
      });
      if (r.ok) {
        setOpen(false);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const qtyOk = Number.isInteger(Number(qty)) && Number(qty) >= 1 && Number(qty) <= 10000;
  if (reorderedLabel) {
    return (
      <div className="bst-ek bst-reorder">
        <span className="bst-pill good">{reorderedLabel}</span>
        <button type="button" className="bst-btn" disabled={busy} onClick={() => save(false)}>
          Zurücknehmen
        </button>
      </div>
    );
  }
  return (
    <div className="bst-ek bst-reorder">
      {!open ? (
        <button type="button" className="bst-btn" onClick={() => setOpen(true)}>
          Nachbestellt eintragen
        </button>
      ) : (
        <div className="bst-ek-form">
          <label>
            Menge{" "}
            <input inputMode="numeric" style={{ ...inputStyle, width: 60 }} value={qty} onChange={(e) => setQty(e.target.value)} />
          </label>
          <label>
            Schätz-EK je Stück (€, optional, wird mit dem echten EK aus Billbee ersetzt){" "}
            <input inputMode="decimal" style={inputStyle} value={ek} onChange={(e) => setEk(e.target.value)} placeholder="0,00" />
          </label>
          <button type="button" className="bst-btn" disabled={busy || !qtyOk} onClick={() => save(true)}>
            Eintragen
          </button>
          <button type="button" className="bst-btn" onClick={() => setOpen(false)}>
            Abbrechen
          </button>
        </div>
      )}
    </div>
  );
}
