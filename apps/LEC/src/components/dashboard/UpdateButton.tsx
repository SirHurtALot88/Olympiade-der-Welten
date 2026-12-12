"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Stand des vollen Abrufs (Artikelstamm und ganze Historie), läuft einmal am Tag nachts. */
interface FullState {
  configured: boolean;
  running: boolean;
  lastError: string | null;
  progress?: { percent: number; label: string } | null;
  lastReport: { finishedAt: string } | null;
}

/** Stand des kompakten Abrufs (neueste Bestellungen und Bestand der bestellten Artikel). */
interface OrdersState {
  running: boolean;
  lastFinishedAt: string | null;
  lastError: string | null;
  lastDetail: string | null;
}

interface CompactReport {
  newRefs: string[];
  fetched: number;
  stockChecked: number;
  stockChanged: number;
}

interface Toast {
  kind: "ok" | "fehler";
  title: string;
  text: string;
}

function ago(iso: string | null | undefined, now: number): string {
  if (!iso) return "noch nie";
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min`;
  const h = Math.floor(min / 60);
  return h < 48 ? `vor ${h} Std` : `vor ${Math.floor(h / 24)} Tagen`;
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("de-DE")} ${n === 1 ? one : many}`;

/**
 * „Jetzt aktualisieren“ (Seitenleiste): holt gezielt die neuesten Bestellungen und danach den Bestand genau der bestellten Artikel
 * (Chris 08.12.2026: erst Bestellungen, dann gezielt Artikel; die ganze Artikelliste nur einmal am Tag). Der volle Abruf läuft nachts
 * um 4 Uhr und bleibt in den Einstellungen von Hand startbar.
 */
export function UpdateButton() {
  const router = useRouter();
  const [full, setFull] = useState<FullState | null>(null);
  const [orders, setOrders] = useState<OrdersState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const load = useCallback(async () => {
    try {
      const [f, o] = await Promise.all([fetch("/api/billbee/sync", { cache: "no-store" }), fetch("/api/orders-sync", { cache: "no-store" })]);
      if (f.ok) setFull((await f.json()) as FullState);
      if (o.ok) setOrders((await o.json()) as OrdersState);
      setNow(Date.now());
    } catch {
      /* Netz kurz weg: nächster Versuch */
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), full?.running ? 5000 : 60_000);
    return () => clearInterval(t);
  }, [load, full?.running]);

  // Erfolgsmeldung verschwindet von selbst, Fehler bleibt bis zum Schließen
  useEffect(() => {
    if (toast?.kind !== "ok") return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  async function start() {
    setToast(null);
    setBusy(true);
    try {
      const res = await fetch("/api/orders-sync", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { report?: CompactReport; message?: string };
      if (res.status === 409) {
        setToast({ kind: "ok", title: "Läuft bereits", text: "Ein Abruf der Bestellungen läuft gerade; das Ergebnis erscheint gleich." });
      } else if (!res.ok || !body.report) {
        setToast({ kind: "fehler", title: "Aktualisierung fehlgeschlagen", text: body.message ?? `Der Server antwortet mit HTTP ${res.status}.` });
      } else {
        const r = body.report;
        setToast({
          kind: "ok",
          title: "Aktualisiert",
          text: `${r.newRefs.length > 0 ? plural(r.newRefs.length, "neue Bestellung", "neue Bestellungen") : "keine neue Bestellung"}, Bestand von ${plural(r.stockChecked, "Artikel", "Artikeln")} geprüft${r.stockChanged > 0 ? `, ${r.stockChanged} geändert` : ""}.`,
        });
        router.refresh();
      }
    } catch (e) {
      setToast({ kind: "fehler", title: "Aktualisierung fehlgeschlagen", text: e instanceof Error ? e.message : "Keine Verbindung zum Server." });
    } finally {
      setBusy(false);
      await load();
    }
  }

  if (full && !full.configured) return null;
  const running = busy || !!orders?.running;
  const fullPct = full?.progress?.percent ?? 0;
  const error = orders?.lastError ?? full?.lastError ?? null;
  return (
    <div className="upd">
      <button type="button" className="chip" onClick={() => void start()} disabled={running} title="Holt die neuesten Bestellungen und den Bestand der bestellten Artikel aus Billbee (automatisch alle 10 Minuten; die ganze Artikelliste nachts um 4 Uhr)">
        {running ? "Aktualisiert …" : "↻ Jetzt aktualisieren"}
      </button>
      {full?.running && (
        <div className="upd-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={fullPct} aria-label="Fortschritt des Artikelstamm-Abrufs">
          <div className="upd-bar-fill" style={{ width: `${Math.max(3, fullPct)}%` }} />
        </div>
      )}
      <span className="upd-stand">
        {full?.running
          ? `Artikelliste: ${full.progress?.label ?? "läuft …"}`
          : `Bestellungen ${ago(orders?.lastFinishedAt, now)} · Artikelliste ${ago(full?.lastReport?.finishedAt, now)}`}
      </span>
      {error && !running && (
        <span className="upd-stand" role="alert" title={error} style={{ display: "block", color: "var(--crit)", marginTop: 4, whiteSpace: "normal", wordBreak: "break-word" }}>
          Grund: {error.length > 160 ? `${error.slice(0, 160)} …` : error}
        </span>
      )}
      {toast && (
        <div className={`upd-toast upd-toast-${toast.kind}`} role={toast.kind === "fehler" ? "alert" : "status"}>
          <button type="button" className="upd-toast-x" onClick={() => setToast(null)} aria-label="Meldung schließen">
            ×
          </button>
          <b>{toast.kind === "ok" ? "✓ " : "⚠ "}{toast.title}</b>
          <span>{toast.kind === "fehler" ? `Grund: ${toast.text}` : toast.text}</span>
        </div>
      )}
    </div>
  );
}
