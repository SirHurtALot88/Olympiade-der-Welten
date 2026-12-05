"use client";

import { useEffect, useState } from "react";

const inputStyle = { width: "100%", padding: "8px 10px", marginTop: 4, borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit" } as const;
const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;

/** eBay-Gebuehrenaktion (4,9 % + 0,10 € je Bestellung): ein-/ausschalten, Satz, Fixbetrag und Enddatum. Wirkt auf die Gewinn-Rechnung der Bestellungen. */
export function EbayAktionCard() {
  const [loaded, setLoaded] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [ratePercent, setRatePercent] = useState("4,9");
  const [fixed, setFixed] = useState("0,10");
  const [until, setUntil] = useState("");
  const [adPercent, setAdPercent] = useState("9,2");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/ebay-promo")
      .then((r) => r.json())
      .then((d: { promo: { rate: number; fixedPerOrder: number; until: string | null } | null; adPercent?: number }) => {
        if (typeof d.adPercent === "number") setAdPercent(String(d.adPercent).replace(".", ","));
        if (d.promo === null) setEnabled(false);
        else {
          setEnabled(true);
          setRatePercent(String(Math.round(d.promo.rate * 1000) / 10).replace(".", ","));
          setFixed(d.promo.fixedPerOrder.toFixed(2).replace(".", ","));
          setUntil(d.promo.until ?? "");
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/ebay-promo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled, ratePercent: Number(ratePercent.replace(",", ".")), fixedPerOrder: Number(fixed.replace(",", ".")), until: until || null, adPercent: Number(adPercent.replace(",", ".")) }),
      });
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
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>eBay-Gebühren: Aktion und Anzeigen</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
        Die ermäßigte Verkaufsprovision (zuletzt 4,9 % und 0,10 € je Bestellung, netto). Sie gilt in der Gewinn-Rechnung der Bestellungen bis zum Enddatum, danach rechnet LEC mit den normalen Gebühren.
        Das Enddatum steht in der Mail von eBay.
      </div>
      <div style={{ display: "grid", gap: 10, fontSize: 12 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input type="checkbox" checked={enabled} disabled={!loaded} onChange={(e) => setEnabled(e.target.checked)} />
          Aktion ist aktiv
        </label>
        {enabled && (
          <>
            <label>
              Satz auf den Verkaufspreis (%)
              <input style={inputStyle} inputMode="decimal" value={ratePercent} onChange={(e) => setRatePercent(e.target.value)} />
            </label>
            <label>
              Fixbetrag je Bestellung (€, netto)
              <input style={inputStyle} inputMode="decimal" value={fixed} onChange={(e) => setFixed(e.target.value)} />
            </label>
            <label>
              Letzter Tag der Aktion (leer = Ende noch unbekannt)
              <input style={inputStyle} type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
            </label>
          </>
        )}
        <label>
          Anzeigen (Basis-Anzeigen), globaler Satz: % vom Verkaufspreis, netto, im Schnitt aller Bestellungen
          <input style={inputStyle} inputMode="decimal" value={adPercent} onChange={(e) => setAdPercent(e.target.value)} />
          <span style={{ color: "var(--muted)" }}>Anzeigen sind auf 10 % netto gedeckelt (mit Umsatzsteuer 11,9 %, Beleg vom 27.11.). Das ist der EINE Satz für alle Rechnungen (Sortiment, Bestellungen, Verkaufsfenster). Hat ein Angebot einen eigenen Anzeigen-Satz, gilt dessen Satz. Nicht jede Bestellung läuft über Anzeigen (rund 92 %), darum gilt der Durchschnitt: gemessen 9,96 % × 92 % = rund 9,2 % (Standard).</span>
        </label>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button type="button" style={btn} disabled={busy || !loaded} onClick={() => void save()}>
            Speichern
          </button>
          {msg && <span role="status" style={{ color: "var(--muted)" }}>{msg}</span>}
        </div>
      </div>
    </div>
  );
}
