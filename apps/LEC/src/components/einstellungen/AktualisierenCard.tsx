"use client";

import { useCallback, useEffect, useState } from "react";

interface Tracked {
  running: boolean;
  lastFinishedAt: string | null;
  lastError: string | null;
  lastDetail?: string | null;
  latestOrderAt?: string | null;
}
interface Overview {
  configured: boolean;
  orders: Tracked & { ebayOrders?: Tracked };
  products: Tracked;
  full: Tracked & { progress: { percent: number; label: string } | null };
  ebay: Tracked;
  market: Tracked;
}

const fmt = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso)) : "noch nie seit dem Serverstart";

const btn = { padding: "6px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;

type Key = "orders" | "products" | "full" | "ebay" | "market";

const ROWS: { key: Key; title: string; plan: string; text: string; url: string; needsBillbee: boolean }[] = [
  { key: "orders", title: "Bestellungen", plan: "sofort per Webhook, dazu alle 10 Min", text: "Zuerst direkt aus eBay (sofort sichtbar), dann von Billbee (Steuer, Versand, Bestand); Billbee ersetzt die eBay-Fassung derselben Bestellung.", url: "/api/orders-sync", needsBillbee: true },
  { key: "products", title: "Artikelstamm", plan: "auf Knopfdruck", text: "Artikel, Bestand, VK, EK und Mindestbestand neu aus Billbee. Keine Bestellungen.", url: "/api/products-sync", needsBillbee: true },
  { key: "ebay", title: "eBay-Shop", plan: "alle 6 Stunden", text: "Kartenbilder und aktuelle Angebotspreise von deiner Shopseite.", url: "/api/images/sync", needsBillbee: false },
  { key: "market", title: "Cardmarket", plan: "täglich um 0 Uhr", text: "Marktwerte aus der Preisliste von Cardmarket.", url: "/api/market-sync", needsBillbee: false },
  { key: "full", title: "Alles aus Billbee", plan: "täglich 4 Uhr", text: "Stamm, gesamte Historie und die Fenster 30, 90, 365 Tage neu rechnen. Dauert am längsten.", url: "/api/billbee/sync", needsBillbee: true },
];

/**
 * Die Aktualisierungen einzeln: jede Quelle hat ihren Zeitplan, ihren Stand und einen eigenen Knopf (Chris, 28.11.).
 * Die Seite fragt den Stand ab, solange etwas laeuft, sonst selten.
 */
export function AktualisierenCard() {
  const [ov, setOv] = useState<Overview | null>(null);
  const [busy, setBusy] = useState<Key | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/sync-overview");
      if (r.ok) setOv((await r.json()) as Overview);
    } catch {
      /* naechster Versuch */
    }
  }, []);

  const anyRunning = !!ov && (ov.orders.running || ov.products.running || ov.full.running || ov.ebay.running || ov.market.running);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const t = setInterval(() => void load(), anyRunning ? 3000 : 30000);
    return () => clearInterval(t);
  }, [load, anyRunning]);

  async function start(row: (typeof ROWS)[number]) {
    setBusy(row.key);
    setMsg(null);
    try {
      const r = await fetch(row.url, { method: "POST" });
      const d = (await r.json().catch(() => null)) as { error?: string; message?: string } | null;
      if (!r.ok) setMsg(`${row.title}: ${d?.message ?? d?.error ?? "nicht gestartet"}`);
      else setMsg(`${row.title}: gestartet.`);
    } catch {
      setMsg(`${row.title}: keine Verbindung zum Server.`);
    } finally {
      setBusy(null);
      await load();
    }
  }

  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Aktualisieren: jede Quelle einzeln</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6, lineHeight: 1.5 }}>
        Jede Quelle läuft nach ihrem eigenen Zeitplan und lässt sich einzeln anstoßen. eBay-Shop und Cardmarket merken sich den letzten Lauf auch über einen Neustart, bei den anderen gilt der Stand seit dem letzten Start des Servers.
      </div>
      {ROWS.map((row) => {
        const s = ov?.[row.key];
        const running = !!s?.running;
        const disabled = busy !== null || running || (row.needsBillbee && ov !== null && !ov.configured);
        return (
          <div key={row.key} style={{ padding: "10px 0", borderTop: "1px solid var(--line)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
              <b style={{ fontSize: 13 }}>{row.title}</b>
              <span style={{ fontSize: 11.5, color: "var(--muted)" }}>{row.plan}</span>
            </div>
            <div style={{ fontSize: 12, color: "var(--muted)", margin: "2px 0 8px", lineHeight: 1.45 }}>{row.text}</div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              <button type="button" style={btn} disabled={disabled} onClick={() => void start(row)}>
                {running ? "Läuft …" : "Jetzt"}
              </button>
              <span style={{ fontSize: 12, color: s?.lastError && !running ? "var(--crit)" : "var(--muted)" }}>
                {running
                  ? row.key === "full" && ov?.full.progress
                    ? `${ov.full.progress.percent} % · ${ov.full.progress.label}`
                    : "läuft"
                  : s?.lastError
                    ? `Fehler: ${s.lastError.slice(0, 120)}`
                    : `Stand ${fmt(s?.lastFinishedAt)}${s?.lastDetail ? ` · ${s.lastDetail}` : ""}`}
              </span>
            </div>
            {row.key === "orders" && ov?.orders.ebayOrders && (ov.orders.ebayOrders.lastFinishedAt || ov.orders.ebayOrders.lastError) && (
              <div style={{ fontSize: 11.5, color: ov.orders.ebayOrders.lastError ? "var(--crit)" : "var(--muted)", marginTop: 4 }}>
                Direkt aus eBay: {ov.orders.ebayOrders.lastError ? `Fehler: ${ov.orders.ebayOrders.lastError.slice(0, 160)}` : `Stand ${fmt(ov.orders.ebayOrders.lastFinishedAt)}${ov.orders.ebayOrders.lastDetail ? ` · ${ov.orders.ebayOrders.lastDetail}` : ""}`}
              </div>
            )}
            {row.key === "orders" && ov?.orders.latestOrderAt && <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 4 }}>Jüngste Bestellung: {fmt(ov.orders.latestOrderAt)}</div>}
          </div>
        );
      })}
      {msg && <div role="status" style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>{msg}</div>}
    </div>
  );
}
