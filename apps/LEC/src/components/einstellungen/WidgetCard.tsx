"use client";

import { useEffect, useState } from "react";

const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" } as const;

const datum = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Handy-Widget: eine nur lesende Adresse mit eigenem Schlüssel (nicht das Login), die ein Widget-Programm auf dem Handy
 * (z. B. KWGT oder HTTP Shortcuts) abruft. Der Schlüssel wird nur als Hash gespeichert und genau einmal angezeigt.
 */
export function WidgetCard() {
  const [status, setStatus] = useState<{ vorhanden: boolean; seit: string | null } | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/widget-schluessel")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setStatus({ vorhanden: !!d.vorhanden, seit: d.seit ?? null }))
      .catch(() => {});
  }, []);

  async function erzeugen() {
    if (status?.vorhanden && !window.confirm("Der bisherige Schlüssel hört sofort auf zu funktionieren. Neuen Schlüssel erzeugen?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/widget-schluessel", { method: "POST" });
      const d = (await r.json().catch(() => null)) as { schluessel?: string; seit?: string } | null;
      if (!r.ok || !d?.schluessel) throw new Error("erzeugen");
      setUrl(`${window.location.origin}/api/widget?k=${d.schluessel}`);
      setStatus({ vorhanden: true, seit: d.seit ?? null });
    } catch {
      setMsg("Der Schlüssel konnte nicht erzeugt werden.");
    } finally {
      setBusy(false);
    }
  }

  async function widerrufen() {
    if (!window.confirm("Widget-Schlüssel widerrufen? Das Widget zeigt dann nichts mehr an.")) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/widget-schluessel", { method: "DELETE" });
      if (!r.ok) throw new Error("widerrufen");
      setUrl(null);
      setStatus({ vorhanden: false, seit: null });
      setMsg("Schlüssel widerrufen.");
    } catch {
      setMsg("Der Schlüssel konnte nicht widerrufen werden.");
    } finally {
      setBusy(false);
    }
  }

  /** Schlüssel aus der gerade erzeugten Adresse, für die Übergabe an die LEC-Widget-App. */
  const schluessel = url ? new URL(url).searchParams.get("k") : null;
  const appLink = schluessel ? `lecwidget://einrichten?u=${encodeURIComponent(window.location.origin)}&k=${encodeURIComponent(schluessel)}` : null;

  async function kopieren() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setMsg("Adresse kopiert.");
    } catch {
      setMsg("Kopieren nicht möglich: Adresse von Hand markieren und kopieren.");
    }
  }

  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Handy-Widget</div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 12, lineHeight: 1.5 }}>
        Am besten mit der eigenen App „LEC Widget“ (Android, kostenlos, ohne Play Store): echtes Widget in frei ziehbarer Größe, jeder Kasten öffnet LEC an der passenden Stelle.
        Andere Widget-Programme (z. B. KWGT) rufen eine eigene Adresse ab und zeigt Umsatz, Deckungsbeitrag, Monat gegen Plan und leere Renner.
        Es gehen nur Summen raus, keine Käufer, Bestellnummern, Adressen und keine Steuerzahlen. Die Adresse ersetzt das Login nicht; wer sie kennt, kann nur diese Zahlen lesen.
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ fontSize: 12, lineHeight: 1.55 }}>
          <b>So geht es mit der App:</b> 1. <a href="/lec-widget.apk" download style={{ color: "var(--accent, inherit)", fontWeight: 600 }}>LEC Widget herunterladen</a> und installieren
          (Android fragt einmal, ob der Browser Apps installieren darf). 2. Hier auf dem Handy „Neuen Schlüssel erzeugen“ und dann „An die App übergeben“ tippen.
          3. In der App „Widget auf den Startbildschirm legen“ und an den Ecken groß ziehen.
        </div>
        <div style={{ fontSize: 12, color: status?.vorhanden ? "var(--good)" : "var(--muted)" }}>
          {status === null ? "" : status.vorhanden ? `Eingerichtet${status.seit ? ` seit ${datum.format(new Date(status.seit))}` : ""}` : "Kein Schlüssel eingerichtet"}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <button type="button" style={btn} disabled={busy} onClick={() => void erzeugen()}>Neuen Schlüssel erzeugen</button>
          {status?.vorhanden && (
            <button type="button" style={btn} disabled={busy} onClick={() => void widerrufen()}>Widget-Schlüssel widerrufen</button>
          )}
        </div>
        {status?.vorhanden && <div style={{ fontSize: 12, color: "var(--warn)" }}>Achtung: Ein neuer Schlüssel ersetzt den alten, das bisherige Widget hört dann auf zu funktionieren.</div>}
        {url && (
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Diese Adresse wird nur jetzt angezeigt. Jetzt kopieren und im Widget eintragen:</div>
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--panel2)", color: "inherit", font: "inherit", fontSize: 12 }} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {appLink && <a href={appLink} style={{ ...btn, textDecoration: "none", display: "inline-block" }}>An die App übergeben</a>}
              <button type="button" style={btn} onClick={() => void kopieren()}>Adresse kopieren</button>
            </div>
          </div>
        )}
        {msg && <div style={{ fontSize: 12, color: "var(--muted)" }}>{msg}</div>}
      </div>
    </div>
  );
}
