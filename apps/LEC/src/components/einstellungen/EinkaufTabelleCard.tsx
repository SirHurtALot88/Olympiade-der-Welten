"use client";

import { useEffect, useState } from "react";

const inputStyle = { width: "100%", padding: "8px 10px", marginTop: 4, borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit" } as const;
const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;
const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

/** Dropbox-Link zur eigenen Verkaufs-Tabelle: Spalte „EK Cardmarket“ ist der echte Einkauf je Monat (Bestellungen, „Monat gegen Plan“). */
export function EinkaufTabelleCard() {
  const [url, setUrl] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/purchase-sheet")
      .then((r) => r.json())
      .then((d: { url: string | null; month: string; purchase: number | null }) => {
        setUrl(d.url ?? "");
        if (d.url) setInfo(d.purchase !== null ? `${d.month}: ${eur(d.purchase)} Einkauf laut Tabelle.` : `${d.month}: noch kein Wert in „EK Cardmarket“.`);
      })
      .catch(() => {});
  }, []);

  async function save() {
    setBusy(true);
    setInfo(null);
    try {
      const r = await fetch("/api/purchase-sheet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
      const d = (await r.json().catch(() => null)) as { error?: string; warning?: string; month?: string; purchase?: number; url?: string | null } | null;
      if (!r.ok) setInfo(d?.error ?? "Nicht gespeichert.");
      else if (d?.warning) setInfo(d.warning);
      else if (d?.purchase !== undefined) setInfo(`Gespeichert. ${d.month}: ${eur(d.purchase)} Einkauf laut Tabelle.`);
      else setInfo("Link entfernt.");
      if (d?.url !== undefined) setUrl(d.url ?? "");
    } catch {
      setInfo("Nicht gespeichert.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Einkauf aus der Verkaufs-Tabelle</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
        Dropbox-Link zu „Yu Gi Oh Verkäufe.xlsx“. LEC liest im Blatt „eBay Verkäufe“ die Zeile des laufenden Monats und daraus „EK Cardmarket“ (Spalte Q) als echten Einkauf. Daraus rechnen die Bestellungen das Einkaufsbudget und die Material-Quote gegen den Plan. Neu gelesen wird höchstens alle 30 Minuten.
      </div>
      <label style={{ fontSize: 12 }}>
        Dropbox-Link
        <input style={inputStyle} value={url} placeholder="https://www.dropbox.com/scl/fi/…" onChange={(e) => setUrl(e.target.value)} />
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, fontSize: 12 }}>
        <button type="button" style={btn} disabled={busy} onClick={() => void save()}>
          Speichern
        </button>
        {info && <span role="status" style={{ color: "var(--muted)" }}>{info}</span>}
      </div>
    </div>
  );
}
