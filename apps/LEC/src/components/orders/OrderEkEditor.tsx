"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const inputStyle = { width: 90, padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--panel2)", color: "inherit", font: "inherit" } as const;

/** EK einer Bestellposition von Hand anpassen (zum Beispiel Karte aus dem Display ohne eigenen Einkauf). */
export function OrderEkEditor({ orderRef, title, current, manual }: { orderRef: string; title: string; current: number | null; manual: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(ek: number | null) {
    setBusy(true);
    try {
      const r = await fetch("/api/order-ek", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref: orderRef, title, ek }) });
      if (r.ok) {
        setOpen(false);
        setVal("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const num = Number(val.replace(",", "."));
  return (
    <div className="bst-ek">
      {!open ? (
        <button type="button" className="bst-btn" onClick={() => setOpen(true)}>
          {manual ? "EK von Hand ändern" : "EK anpassen"}
        </button>
      ) : (
        <div className="bst-ek-form">
          <label>
            EK je Stück (€){" "}
            <input inputMode="decimal" style={inputStyle} value={val} onChange={(e) => setVal(e.target.value)} placeholder={current !== null ? current.toFixed(2).replace(".", ",") : "0,00"} />
          </label>
          <button type="button" className="bst-btn" disabled={busy || val.trim() === "" || !(num >= 0)} onClick={() => save(num)}>
            Setzen
          </button>
          <button type="button" className="bst-btn" disabled={busy} onClick={() => save(0)} title="Zum Beispiel Karte aus dem Display ohne eigenen Einkauf">
            0 € (kostenlos)
          </button>
          {manual && (
            <button type="button" className="bst-btn" disabled={busy} onClick={() => save(null)}>
              Zurücksetzen
            </button>
          )}
          <button type="button" className="bst-btn" onClick={() => setOpen(false)}>
            Abbrechen
          </button>
        </div>
      )}
    </div>
  );
}
