"use client";

import { useCallback, useEffect, useState } from "react";
import type { GuthabenStand } from "@/lib/ebay/finances";

const eur = (v: number | null | undefined) => (v == null ? "—" : `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
const wann = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso)) : "noch nie";
const tag = (iso: string | null | undefined) => (iso ? new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(iso)) : "—");

/**
 * eBay-Guthaben (Chris 09.12.2026: „was man sich theoretisch auszahlen könnte“). Lädt nach dem Seitenaufbau, damit die Seite nie auf eBay wartet.
 */
export function GuthabenCard() {
  const [s, setS] = useState<(GuthabenStand & { laedt?: boolean }) | null>(null);
  const [busy, setBusy] = useState(false);
  const lade = useCallback(async (post = false) => {
    try {
      const r = await fetch("/api/ebay/guthaben", { method: post ? "POST" : "GET" });
      if (r.ok) setS((await r.json()) as GuthabenStand & { laedt?: boolean });
    } catch {
      /* naechster Versuch beim naechsten Aufruf */
    }
  }, []);
  useEffect(() => {
    void lade();
  }, [lade]);
  // Ist der Stand veraltet, holt der Server im Hintergrund neu: danach noch bis zu 4-mal nachfragen, sonst bliebe „wird aktualisiert“ ewig stehen.
  const laedt = s?.laedt === true;
  useEffect(() => {
    if (!laedt) return;
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      void lade();
      if (n >= 4) clearInterval(t);
    }, 4000);
    return () => clearInterval(t);
  }, [laedt, lade]);
  const g = s?.guthaben ?? null;
  const naechste = g?.auszahlungen[0] ?? null;
  return (
    <section className="ck-card" style={{ padding: "12px 16px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <b style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: ".05em", color: "var(--muted)" }}>eBay-Guthaben</b>
        <span style={{ fontSize: 12, color: "var(--faint)" }}>Stand {wann(s?.stand)}{s?.laedt ? " · wird aktualisiert" : ""}</span>
        <button
          type="button"
          className="chip"
          style={{ marginLeft: "auto" }}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await lade(true);
            setBusy(false);
          }}
        >
          {busy ? "Holt …" : "Jetzt aktualisieren"}
        </button>
      </div>
      {g ? (
        <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "baseline", marginTop: 8 }}>
          <div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>auszahlbar jetzt</div>
            <div style={{ fontSize: 26, fontWeight: 700, color: "var(--good)" }}>{eur(g.verfuegbar)}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>in Bearbeitung</div>
            <div style={{ fontSize: 17, fontWeight: 600 }}>{eur(g.inBearbeitung)}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>zurückgehalten</div>
            <div style={{ fontSize: 17, fontWeight: 600 }}>{eur(g.zurueckgehalten)}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>gesamt</div>
            <div style={{ fontSize: 17, fontWeight: 600 }}>{eur(g.gesamt)}</div>
          </div>
          {naechste && (
            <div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>letzte Auszahlung</div>
              <div style={{ fontSize: 14 }}>
                {tag(naechste.datum)} · {eur(naechste.betrag)}
                {naechste.status ? ` · ${naechste.status}` : ""}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "8px 0 0" }}>{s ? "Noch kein Stand von eBay." : "Lädt …"}</p>
      )}
      {s?.fehler && <p style={{ fontSize: 12, color: "var(--crit)", margin: "6px 0 0" }}>Letzter Abruf: {s.fehler.slice(0, 200)}</p>}
    </section>
  );
}
