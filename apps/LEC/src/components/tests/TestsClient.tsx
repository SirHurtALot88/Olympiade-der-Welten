"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Pruefpunkt } from "@/lib/experiments/tests";

const heute = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

function useAufruf() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function call(body: Record<string, unknown>) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/tests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Fehlgeschlagen.");
      else router.refresh();
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, msg, call };
}

/** Knöpfe „Test anlegen“ je Typ; der Auslandsporto-Test braucht den Stichtag. */
export function TestAnlegen({ vorhanden }: { vorhanden: string[] }) {
  const { busy, msg, call } = useAufruf();
  const [stichtag, setStichtag] = useState(heute());
  const hat = (k: string) => vorhanden.includes(k);
  return (
    <div className="ads-actions" style={{ flexWrap: "wrap", gap: 10, display: "flex", alignItems: "center" }}>
      <button className="bst-btn pri" disabled={busy || hat("kleinpreis")} onClick={() => call({ action: "anlegen", typ: "kleinpreis" })}>Kleinpreis-Test anlegen</button>
      <button className="bst-btn pri" disabled={busy || hat("deutsch")} onClick={() => call({ action: "anlegen", typ: "deutsch" })}>„Deutsch“-Test anlegen</button>
      <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
        <input type="date" value={stichtag} onChange={(e) => setStichtag(e.target.value)} aria-label="Stichtag Auslandsporto" />
        <button className="bst-btn pri" disabled={busy || hat("auslandsporto")} onClick={() => call({ action: "anlegen", typ: "auslandsporto", stichtag })}>Auslandsporto ab Stichtag</button>
      </span>
      <button className="bst-btn pri" disabled={busy || hat("pruefpunkte")} onClick={() => call({ action: "anlegen", typ: "pruefpunkte" })}>Prüfpunkte anlegen</button>
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}

/** Knöpfe eines Tests: umgestellt am …, beenden, verwerfen. */
export function TestKnoepfe({ id, status, kind }: { id: string; status: string; kind: string }) {
  const { busy, msg, call } = useAufruf();
  const [day, setDay] = useState(heute());
  const offen = status === "angelegt" || status === "laufend";
  if (!offen) return null;
  return (
    <div className="ads-actions" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
      {status === "angelegt" && (
        <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Umgestellt am" />
          <button className="bst-btn pri" disabled={busy} onClick={() => call({ action: "umgestellt", id, day })}>Umgestellt am …</button>
        </span>
      )}
      {status === "laufend" && kind !== "pruefpunkte" && (
        <button className="bst-btn" disabled={busy} onClick={() => confirm("Test jetzt beenden und die Auswertung festhalten?") && call({ action: "beenden", id })}>Test beenden</button>
      )}
      {kind !== "ehrlichkeit" && kind !== "spartest" && (
        <button className="bst-btn" disabled={busy} onClick={() => confirm("Test verwerfen? Die Preise und Titel in Billbee stellst du selbst zurück (Liste steht beim Test).") && call({ action: "verwerfen", id })}>Verwerfen</button>
      )}
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}

/** Checkliste der einmaligen Prüfpunkte: abhaken, Notiz speichern. */
export function Pruefliste({ id, punkte, zu }: { id: string; punkte: Pruefpunkt[]; zu: boolean }) {
  const { busy, msg, call } = useAufruf();
  const [notes, setNotes] = useState<Record<string, string>>(() => Object.fromEntries(punkte.map((p) => [p.key, p.note])));
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: "8px 0", display: "grid", gap: 10 }}>
      {punkte.map((p) => (
        <li key={p.key} style={{ display: "grid", gap: 4 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={p.done} disabled={busy || zu} onChange={(e) => call({ action: "punkt", id, key: p.key, done: e.target.checked, note: notes[p.key] ?? "" })} />
            <span>{p.text}</span>
            {p.doneAt && <small className="bst-sub">erledigt am {new Date(p.doneAt).toLocaleDateString("de-DE")}</small>}
          </label>
          <span style={{ display: "flex", gap: 6 }}>
            <input
              type="text"
              value={notes[p.key] ?? ""}
              placeholder="Notiz"
              disabled={zu}
              onChange={(e) => setNotes({ ...notes, [p.key]: e.target.value })}
              style={{ flex: 1 }}
              aria-label={`Notiz zu: ${p.text}`}
            />
            <button className="bst-btn" disabled={busy || zu || (notes[p.key] ?? "") === p.note} onClick={() => call({ action: "punkt", id, key: p.key, done: p.done, note: notes[p.key] ?? "" })}>Notiz speichern</button>
          </span>
        </li>
      ))}
      {msg && <small className="tax-msg">{msg}</small>}
    </ul>
  );
}

/** Sichtbarkeitstest Anzeigensatz: starten bzw. beenden (zurück auf die alten Sätze oder Sätze behalten). */
export function SichtKnoepfe({ id, laufend }: { id: string | null; laufend: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function call(body: Record<string, unknown>) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/ads/sichtbarkeit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) setMsg(d?.error ?? "Fehlgeschlagen.");
      else router.refresh();
    } catch {
      setMsg("Keine Verbindung.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ads-actions" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
      {!laufend && (
        <button className="bst-btn pri" disabled={busy} onClick={() => confirm("Sichtbarkeitstest starten? Die Testgruppen gehen sofort bei eBay auf 17,5 bzw. 20 %.") && call({ action: "start" })}>Sichtbarkeitstest starten</button>
      )}
      {laufend && id && (
        <>
          <button className="bst-btn" disabled={busy} onClick={() => confirm("Test beenden und die Testgruppen auf den Satz vor dem Test zurückstellen?") && call({ action: "ende", id, zurueck: true })}>Beenden: zurück auf die alten Sätze</button>
          <button className="bst-btn" disabled={busy} onClick={() => confirm("Test beenden und die Testsätze behalten? Danach greifen die Montags-Regeln wieder.") && call({ action: "ende", id, zurueck: false })}>Beenden: Sätze behalten</button>
        </>
      )}
      {msg && <small className="tax-msg">{msg}</small>}
    </div>
  );
}
