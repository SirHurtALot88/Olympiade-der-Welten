"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AnzeigenSetzenStand } from "@/lib/ads/anzeigenAutomatik";
import type { SetzErgebnis } from "@/lib/ebay/anzeigenSetzen";
import { zusammenfassung } from "@/lib/ebay/anzeigenSetzenText";

const dmyhm = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
};
const pct = (n: number | null) => (n == null ? "–" : `${n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`);

type Anzeige = SetzErgebnis & { abgeschnitten?: number };

/** Sätze bei eBay: Schalter „Automatik bei eBay“, Vorschau, „Jetzt bei eBay setzen“, letztes Ergebnis und Protokoll. */
export function EbaySetzenKarte({ stand, verbunden }: { stand: AnzeigenSetzenStand; verbunden: boolean }) {
  const router = useRouter();
  const [automatik, setAutomatik] = useState(stand.state.automatik);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [vorschau, setVorschau] = useState<Anzeige | null>(null);
  const [ergebnis, setErgebnis] = useState<Anzeige | null>(stand.letzter);

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setFehler(null);
    try {
      const res = await fetch("/api/ebay/anzeigen-setzen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const b = (await res.json().catch(() => ({}))) as Record<string, unknown> & { message?: string; error?: string };
      if (!res.ok) {
        setFehler(b.message ?? b.error ?? `Fehler ${res.status}`);
        return null;
      }
      return b;
    } catch {
      setFehler("Keine Verbindung zum Server.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function schalte() {
    const an = !automatik;
    if (an && !window.confirm("Automatik bei eBay einschalten?\n\nLEC setzt dann jeden Montag nach der Runde die Sätze bei eBay (Kampagne „LEC Satz je Angebot“) und nimmt nachts neue Angebote auf. Beim ersten Lauf werden alle aktiven Angebote gesetzt. Vorher bitte die Vorschau ansehen.")) return;
    const b = await post({ action: "automatik", an });
    if (b) {
      setAutomatik(an);
      router.refresh();
    }
  }
  async function zeigeVorschau() {
    const b = await post({ action: "vorschau" });
    if (b?.ergebnis) setVorschau(b.ergebnis as Anzeige);
  }
  async function setzen() {
    const z = vorschau?.zaehler;
    const text = z ? `${z.gesetzt} neu, ${z.aktualisiert} ändern, ${z.verschoben} verschieben, ${z.blockiert} blockiert${z.beendet ? `, ${z.beendet} beendet (übersprungen)` : ""}` : "alle aktiven Angebote";
    if (!window.confirm(`Jetzt bei eBay setzen (${text})?\n\nPreise und Bestand bleiben unberührt; jedes Angebot steckt danach nur in einer Kampagne.`)) return;
    const b = await post({ action: "setzen" });
    if (b?.ergebnis) {
      setErgebnis(b.ergebnis as Anzeige);
      setVorschau(null);
      router.refresh();
    }
  }
  const zeige = vorschau ?? ergebnis;
  const probleme = (zeige?.eintraege ?? []).filter((e) => e.status === "blockiert" || e.status === "fehler" || e.abweichung);
  return (
    <section className="bst-card">
      <h3>Sätze bei eBay setzen</h3>
      <p className="bst-sub">
        LEC setzt den Satz je Angebot in der eigenen Kampagne „LEC Satz je Angebot“ (nur Satz, nie Preis oder Bestand). Ein Angebot steckt dabei immer in genau einer Kampagne: Du zahlst den LEC-Satz, nicht zusätzlich den einer anderen Kampagne.
        Regelbasierte Fremdkampagnen werden nie angefasst (blockiert), siehe Einstellungen, „eBay-Kampagnen prüfen“.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="chip" disabled={busy || !verbunden} onClick={() => void schalte()} aria-pressed={automatik}>
          Automatik bei eBay: {automatik ? "AN" : "AUS"}
        </button>
        <button type="button" className="chip" disabled={busy || !verbunden} onClick={() => void zeigeVorschau()}>
          {busy ? "Arbeitet …" : "Vorschau"}
        </button>
        <button type="button" className="chip" disabled={busy || !verbunden} onClick={() => void setzen()}>
          Jetzt bei eBay setzen
        </button>
      </div>
      {!verbunden && <p className="bst-sub">Noch nicht mit eBay verbunden (Einstellungen, eBay-Schnittstelle).</p>}
      {fehler && <p style={{ color: "var(--crit)", fontSize: 12.5 }}>{fehler}</p>}
      {stand.state.letzterFehler && <div className="bst-note">Letzter Automatik-Lauf fehlgeschlagen: {stand.state.letzterFehler}</div>}
      {zeige && (
        <div style={{ marginTop: 10, fontSize: 13 }}>
          <p style={{ fontWeight: 600 }}>
            {vorschau ? "Vorschau (bei eBay wurde nichts geändert)" : `Letzter Lauf ${dmyhm(zeige.at)} (${zeige.wer})`}: {zusammenfassung(zeige)}.
          </p>
          {probleme.length > 0 && (
            <table className="bst-table" style={{ width: "100%", fontSize: 12.5 }}>
              <thead>
                <tr><th>Angebot</th><th>Soll</th><th>bei eBay</th><th>Hinweis</th></tr>
              </thead>
              <tbody>
                {probleme.slice(0, 100).map((e) => (
                  <tr key={e.listingId}>
                    <td>{e.name ?? e.listingId}</td>
                    <td>{pct(e.satz)}</td>
                    <td>{e.altKampagne ? `${pct(e.alt)} in „${e.altKampagne}“` : "–"}</td>
                    <td>{[e.hinweis, e.abweichung].filter(Boolean).join("; ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {vorschau && vorschau.eintraege.filter((e) => e.status !== "blockiert" && e.status !== "fehler").length > 0 && (
            <table className="bst-table" style={{ width: "100%", fontSize: 12.5, marginTop: 8 }}>
              <thead>
                <tr><th>Angebot</th><th>alt</th><th>neu</th><th>Aktion</th></tr>
              </thead>
              <tbody>
                {vorschau.eintraege
                  .filter((e) => e.status !== "blockiert" && e.status !== "fehler")
                  .slice(0, 100)
                  .map((e) => (
                    <tr key={e.listingId}>
                      <td>{e.name ?? e.listingId}</td>
                      <td>{e.altKampagne ? `${pct(e.alt)} (${e.altKampagne})` : "keine Anzeige"}</td>
                      <td>{pct(e.satz)}</td>
                      <td>{e.status === "gesetzt" ? "neu anlegen" : e.status === "verschoben" ? "verschieben" : "Satz ändern"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {stand.protokoll.length > 0 && (
        <details style={{ marginTop: 10 }}>
          <summary>Protokoll (wer, wann, was)</summary>
          <ul className="wo-list">
            {stand.protokoll.slice(0, 15).map((p, i) => (
              <li key={i}>
                {dmyhm(p.at)} · {p.wer}: {p.text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
