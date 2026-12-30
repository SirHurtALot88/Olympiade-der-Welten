"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DisplayErgebnis } from "@/lib/sets/displayErgebnis";
import "./einkauf.css";

const eur = (n: number | null, nk = 0) => (n === null ? "–" : `${n.toLocaleString("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk })} €`);
const datumIso = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("de-DE", { timeZone: "UTC" }) : "–");
const mal = (n: number | null) => (n === null ? "–" : `${n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×`);

async function senden(body: unknown): Promise<string | null> {
  const res = await fetch("/api/display-ergebnis", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return res.ok ? null : (((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Speichern fehlgeschlagen");
}

function KaufFormular({ fertig, gespeichert }: { fertig: () => void; gespeichert: (text: string) => void }) {
  const router = useRouter();
  const heute = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const [set, setSet] = useState("");
  const [datum, setDatum] = useState(heute);
  const [anzahl, setAnzahl] = useState("4");
  const [preis, setPreis] = useState("");
  const [ust, setUst] = useState(true);
  const [fehler, setFehler] = useState("");
  async function speichern() {
    const f = await senden({ aktion: "kauf", set, datum, anzahl: Number(anzahl), preisGesamt: Number(preis.replace(",", ".")), ustRechnung: ust });
    if (f) return setFehler(f);
    router.refresh();
    gespeichert(`Gespeichert: ${set.trim().toUpperCase()}, ${anzahl} ${Number(anzahl) === 1 ? "Display" : "Displays"} für ${preis} €. Gibt es zum Set noch keine passenden Karten, erscheint es hier erst, sobald welche verkauft sind.`);
    fertig();
  }
  return (
    <div className="eik-hint" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: 0 }}>
      <label>Set <input value={set} onChange={(e) => setSet(e.target.value)} size={5} placeholder="GLVI" /></label>
      <label>Gekauft am <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} /></label>
      <label>Displays <input value={anzahl} onChange={(e) => setAnzahl(e.target.value)} size={3} inputMode="numeric" /></label>
      <label>Gesamtpreis brutto (€) <input value={preis} onChange={(e) => setPreis(e.target.value)} size={7} inputMode="decimal" /></label>
      <label><input type="checkbox" checked={ust} onChange={(e) => setUst(e.target.checked)} /> mit USt-Rechnung (Vorsteuer abziehbar)</label>
      <button type="button" className="eik-btn" onClick={speichern}>Speichern</button>
      <button type="button" className="eik-btn" onClick={fertig}>Abbrechen</button>
      {fehler && <span style={{ color: "var(--crit)" }}>{fehler}</span>}
    </div>
  );
}

export function DisplayErgebnisPanel({ daten }: { daten: DisplayErgebnis }) {
  const router = useRouter();
  const [neu, setNeu] = useState(false);
  const [fehler, setFehler] = useState("");
  const [bestaetigung, setBestaetigung] = useState("");
  async function aktion(body: unknown) {
    const f = await senden(body);
    if (f) return setFehler(f);
    setFehler("");
    setBestaetigung("");
    router.refresh();
  }
  return (
    <section className="eik-card">
      <h2>Ergebnis je Display-Kauf</h2>
      <p className="eik-hint">
        Was die Karten aus einem gekauften Display netto eingebracht haben (nach USt, Gebühren, Anzeigen und Porto), und ab wann es bezahlt war. Es zählen nur Karten ohne EK, die erst am oder nach dem Kauftag in LEC
        angelegt wurden, und nur Verkäufe ab dem Kauftag. Alles andere, vor allem Karten aus der alten privaten Sammlung, bleibt draußen und lässt sich je Karte von Hand umstellen. Mehrere Käufe desselben Sets werden der Reihe nach
        gedeckt, der älteste zuerst. Nichts ist geschätzt: Ohne erfassten Kauf gibt es hier keine Zahl.
      </p>
      <p style={{ margin: "6px 0" }}>
        {neu ? <KaufFormular fertig={() => setNeu(false)} gespeichert={(t) => { setFehler(""); setBestaetigung(t); }} /> : <button type="button" className="eik-btn" onClick={() => setNeu(true)}>Display-Kauf erfassen</button>}
        {fehler && <span style={{ color: "var(--crit)", marginLeft: 8 }}>{fehler}</span>}
        {bestaetigung && !fehler && <span role="status" style={{ color: "var(--ok, #3fb950)", marginLeft: 8 }}>{bestaetigung}</span>}
      </p>
      {daten.sets.length === 0 ? (
        <p className="eik-hint">Noch kein Display-Kauf erfasst.</p>
      ) : (
        daten.sets.map((s) => (
          <div key={s.set} style={{ marginTop: 14 }}>
            <h3 style={{ margin: "0 0 4px" }}>
              {s.set} <small>({s.displays} {s.displays === 1 ? "Display" : "Displays"}, {s.zaehlendeArtikel} Karten zählen, {s.stueck} verkauft)</small>
            </h3>
            {s.zaehlendeArtikel === 0 && <p className="eik-hint" style={{ margin: "4px 0" }}>Noch keine passenden Karten dieses Sets in LEC (ohne EK, nach dem Kauftag angelegt). Sobald sie da sind, erscheint hier das Ergebnis.</p>}
            <div className="eik-tw">
              <table>
                <thead>
                  <tr><th>Gekauft</th><th className="n">Displays</th><th className="n">Einsatz</th><th className="n">Netto zurück</th><th className="n">Übrig</th><th className="n">Netto ÷ Einsatz</th><th>Bezahlt am</th><th className="n">Tage bis bezahlt</th><th /></tr>
                </thead>
                <tbody>
                  {s.kaeufe.map((k) => (
                    <tr key={k.kauf.id}>
                      <td>{datumIso(k.kauf.datum)}</td>
                      <td className="n">{k.kauf.anzahl}</td>
                      <td className="n" title={k.kauf.ustRechnung ? `${eur(k.kauf.preisGesamt, 2)} brutto, Vorsteuer abgezogen` : "ohne USt-Rechnung: voller Preis"}>{eur(k.einsatz, 2)}</td>
                      <td className="n">{eur(k.rueckfluss, 2)}</td>
                      <td className="n"><b style={{ color: k.uebrig >= 0 ? "var(--ok, inherit)" : "var(--crit)" }}>{eur(k.uebrig, 2)}</b></td>
                      <td className="n">{mal(k.quote)}</td>
                      <td>{k.bezahltAm ? datumIso(k.bezahltAm) : "noch nicht"}</td>
                      <td className="n">{k.tageBisBezahlt ?? "–"}</td>
                      <td><button type="button" className="eik-btn" onClick={() => aktion({ aktion: "storno", id: k.kauf.id, storniert: true })}>stornieren</button></td>
                    </tr>
                  ))}
                  <tr>
                    <td><b>Gesamt</b></td>
                    <td className="n"><b>{s.displays}</b></td>
                    <td className="n"><b>{eur(s.einsatz, 2)}</b></td>
                    <td className="n"><b>{eur(s.netto, 2)}</b></td>
                    <td className="n"><b>{eur(s.uebrig, 2)}</b></td>
                    <td colSpan={4} className="eik-hint">Umsatz brutto {eur(s.umsatzBrutto, 2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="eik-hint" style={{ margin: "4px 0" }}>
              Noch im Bestand: {s.bestandStueck} Stück, zum Angebotspreis {eur(s.bestandWertBrutto)} brutto
              {s.bestandOhnePreis > 0 ? ` (${s.bestandOhnePreis} Stück ohne Preis nicht eingerechnet)` : ""}.
            </p>
            {s.draussen.length > 0 && (
              <details>
                <summary>Nicht gezählt: {s.draussen.length} Karten mit Verkäufen, {eur(s.draussenUmsatz, 2)} brutto</summary>
                <div className="eik-tw">
                  <table>
                    <thead><tr><th>Karte</th><th>Grund</th><th className="n">Umsatz brutto</th><th /></tr></thead>
                    <tbody>
                      {s.draussen.slice(0, 40).map((d) => (
                        <tr key={d.id}>
                          <td>{d.name}</td>
                          <td>{d.grund}</td>
                          <td className="n">{eur(d.umsatz, 2)}</td>
                          <td>
                            {d.zuordnung === null
                              ? <button type="button" className="eik-btn" onClick={() => aktion({ aktion: "zuordnung", articleId: d.id, zuordnung: "display" })}>gehört zum Display</button>
                              : <button type="button" className="eik-btn" onClick={() => aktion({ aktion: "zuordnung", articleId: d.id, zuordnung: null })}>Handzuordnung zurücknehmen</button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </div>
        ))
      )}
      {daten.einkaufFehlt.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <h3 style={{ margin: "0 0 4px" }}>Einkauf fehlt</h3>
          <p className="eik-hint">Diese Sets haben seit Januar Verkäufe von Karten ohne EK, aber keinen erfassten Display-Kauf. Für sie gibt es kein Ergebnis, bis der Kauf eingetragen ist.</p>
          <ul className="eik-hint">
            {daten.einkaufFehlt.map((f) => <li key={f.set}><b>{f.set}</b>: {f.stueck} Stück, {eur(f.umsatz, 2)} brutto</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
