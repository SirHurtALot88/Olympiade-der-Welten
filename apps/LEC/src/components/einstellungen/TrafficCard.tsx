"use client";

import { useEffect, useState } from "react";

const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;

const dayFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" });

/** eBay-Kampagnenbericht (oder der ältere Traffic-Bericht) einlesen: Aufrufe, Verkäufe und Anzeigenkosten der letzten 90 Tage je Angebot, beendete Angebote und die Sterne im Sortiment. */
export function TrafficCard() {
  const [state, setState] = useState<{ at: string | null; articles: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    fetch("/api/traffic-import")
      .then((r) => r.json())
      .then(setState)
      .catch(() => {});
  useEffect(() => {
    load();
  }, []);

  async function upload(file: File) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/traffic-import", { method: "POST", headers: { "content-type": "text/plain" }, body: await file.text() });
      const d = (await r.json().catch(() => null)) as { error?: string; format?: string; matched?: number; unmatched?: number; total?: number; ended?: number; relisted?: number; activeRows?: number; endedSkipped?: string | null } | null;
      if (r.ok && d) {
        setMsg(`${d.format === "kampagne" ? `Kampagnenbericht: ${d.activeRows ?? 0} aktive Angebote (nur diese werden getrackt), ` : ""}${d.matched} von ${d.total} Angeboten zugeordnet${d.unmatched ? `, ${d.unmatched} ohne passende eBay-Artikelnummer in LEC (Packs und andere Spiele stehen nicht im Bericht)` : ""}.${d.ended ? ` ${d.ended} beendete Angebote erkannt und ausgeblendet.` : ""}${d.relisted ? ` ${d.relisted} wieder gelistet.` : ""}${d.endedSkipped ? ` ${d.endedSkipped}.` : ""}`);
        load();
      } else setMsg(d?.error ?? "Datei nicht gelesen.");
    } catch {
      setMsg("Datei nicht gelesen.");
    } finally {
      setBusy(false);
    }
  }

  const old = state?.at ? (Date.now() - new Date(state.at).getTime()) / 86_400_000 > 100 : false;
  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>eBay-Kampagnenbericht (90 Tage)</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.5 }}>
        Seller Hub → Marketing → Kampagnen → „Kampagne für Alle“ → Bericht auf Angebotsebene herunterladen (CSV). LEC zeigt danach im Sortiment Impressions, Aufrufe, Klickrate und Conversion mit Sternen, die Anzeigenkosten je Artikel im Artikel und blendet beendete Angebote aus (Status „Beendet/Entfernt“). Einmal im Monat neu hochladen; der ältere Traffic-Bericht wird weiter gelesen.
      </div>
      <div style={{ fontSize: 12, marginBottom: 10 }}>
        {state?.at ? (
          <>
            Stand: Bericht bis {dayFmt.format(new Date(state.at))}, {state.articles.toLocaleString("de-DE")} Artikel.
            {old && <b style={{ color: "var(--warn)" }}> Zu alt, wird nicht mehr verwendet.</b>}
          </>
        ) : (
          "Noch kein Bericht eingelesen."
        )}
      </div>
      <label style={{ ...btn, display: "inline-block", opacity: busy ? 0.6 : 1 }}>
        {busy ? "Liest …" : "CSV auswählen"}
        <input type="file" accept=".csv,text/csv" hidden disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {msg && <div style={{ fontSize: 12, marginTop: 10 }}>{msg}</div>}
    </div>
  );
}
