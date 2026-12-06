"use client";

import { useEffect, useState } from "react";

const inputStyle = { width: "100%", padding: "8px 10px", marginTop: 4, borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit" } as const;
const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;

type Vals = Record<"domesticLetter" | "domesticLetterHigh" | "domesticHighShare" | "domesticRegisteredFrom" | "domesticStamp" | "domesticRegistered" | "domesticRegisteredShare" | "foreignLetter" | "foreignTracking" | "foreignBuyerPays" | "foreignUntrackedBelow", string>;
const LABELS: { key: keyof Vals; label: string; hint?: string }[] = [
  { key: "domesticLetter", label: "Inland, kleine Bestellung: Standardbrief (€)" },
  { key: "domesticLetterHigh", label: "Inland, kleine Bestellung: der teurere Brief, wenn die Karten dicker sind (€)", hint: "Das Porto je kleine Bestellung ist der Erwartungswert aus beiden Briefen" },
  { key: "domesticHighShare", label: "Anteil der kleinen Bestellungen mit dem teureren Brief (0 bis 1)", hint: "0,15 = 15 %" },
  { key: "domesticRegisteredFrom", label: "Inland: Einschreiben ab einem Warenkorb von (€)" },
  { key: "domesticStamp", label: "Inland, Einschreiben: Briefmarke (€)" },
  { key: "domesticRegistered", label: "Inland, Einschreiben: Einschreiben Einwurf (€)" },
  { key: "domesticRegisteredShare", label: "Einschreiben-Sendungen mit Einwurf und 110er Marke (0 bis 1)", hint: "0,99 = 99 %" },
  { key: "foreignLetter", label: "Ausland: Brief kompakt international (€)" },
  { key: "foreignTracking", label: "Ausland: Tracking (€)" },
  { key: "foreignUntrackedBelow", label: "Ausland: ohne Tracking (nur 180er Marke) unter einem Artikelwert von (€)", hint: "gilt für EU und Schweiz, nicht für Malta (dorthin immer mit Tracking)" },
  { key: "foreignBuyerPays", label: "Ausland: Versand, den der Käufer zahlt (€)", hint: "nur, wenn Billbee keinen Wert liefert (sonst gilt der echte Betrag)" },
];

const fmt = (n: number) => String(n).replace(".", ",");

/** Porto je Bestellung: die EINE Quelle fuer die Gewinn-Rechnung der Bestellungen UND die Kostensaetze im Sortiment (Einschreiben-Anteil). */
export function PortoCard() {
  const [vals, setVals] = useState<Vals | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/order-shipping")
      .then((r) => r.json())
      .then((d: { shipping: Record<keyof Vals, number> }) => {
        const v = {} as Vals;
        for (const l of LABELS) v[l.key] = fmt(d.shipping[l.key]);
        setVals(v);
      })
      .catch(() => {});
  }, []);

  async function save() {
    if (!vals) return;
    setBusy(true);
    setMsg(null);
    try {
      const body: Record<string, number> = {};
      for (const l of LABELS) body[l.key] = Number(vals[l.key].replace(",", "."));
      const r = await fetch("/api/order-shipping", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      setMsg(r.ok ? "Gespeichert." : (d?.error ?? "Nicht gespeichert."));
    } catch {
      setMsg("Nicht gespeichert.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Porto je Bestellung</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
        Wird in der Gewinn-Rechnung der Bestellungen abgezogen. Inland: kleine Bestellungen als Standardbrief, ab dem Warenkorb-Wert Einschreiben Einwurf plus Briefmarke. Ausland: Brief kompakt international plus Tracking, in EU und Schweiz unter dem eingestellten Artikelwert nur die 180er Marke ohne Tracking (Malta immer mit Tracking); den Versand, den der Käufer zahlt, liest LEC aus Billbee und rechnet ihn als Einnahme dazu.
      </div>
      {vals && (
        <div style={{ display: "grid", gap: 10, fontSize: 12 }}>
          {LABELS.map((l) => (
            <label key={l.key}>
              {l.label}
              <input style={inputStyle} inputMode="decimal" value={vals[l.key]} onChange={(e) => setVals({ ...vals, [l.key]: e.target.value })} />
              {l.hint && <span style={{ color: "var(--muted)" }}>{l.hint}</span>}
            </label>
          ))}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button type="button" style={btn} disabled={busy} onClick={() => void save()}>
              Speichern
            </button>
            {msg && <span role="status" style={{ color: "var(--muted)" }}>{msg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
