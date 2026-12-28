"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SetZeile } from "@/lib/sets/setAuswertung";
import { PREISKLASSEN_SET, WOCHEN_FENSTER } from "@/lib/sets/setAuswertung";
import { useSortierung, type Col } from "./sortierung";
import type { DisplayErgebnis } from "@/lib/sets/displayErgebnis";
import { DisplayErgebnisPanel } from "./DisplayErgebnisPanel";
import "./einkauf.css";

const eur = (n: number | null, nk = 0) => (n === null ? "–" : `${n.toLocaleString("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk })} €`);
const datum = (ms: number | null) => (ms === null ? "–" : new Date(ms).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }));
const datumIso = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("de-DE", { timeZone: "UTC" }) : "–");
const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)} %`);
const mal = (n: number | null) => (n === null ? "–" : `${n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×`);

function Bearbeiten({ z, fertig }: { z: SetZeile; fertig: () => void }) {
  const router = useRouter();
  const [d, setD] = useState(String(z.displays ?? ""));
  const [p, setP] = useState(String(z.preis ?? ""));
  const [r, setR] = useState(z.release ?? "");
  const [fehler, setFehler] = useState("");
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  async function speichern() {
    const res = await fetch("/api/set-auswertung", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ set: z.set, displays: num(d), preis: num(p), release: r || null }) });
    if (!res.ok) return setFehler(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Speichern fehlgeschlagen");
    router.refresh();
    fertig();
  }
  return (
    <div className="eik-hint" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: 0 }}>
      <b>{z.set}</b>
      <label>Displays <input value={d} onChange={(e) => setD(e.target.value)} size={3} inputMode="decimal" /></label>
      <label>Preis je Display (€) <input value={p} onChange={(e) => setP(e.target.value)} size={5} inputMode="decimal" /></label>
      <label>Erschienen <input type="date" value={r} onChange={(e) => setR(e.target.value)} /></label>
      <button type="button" className="eik-btn" onClick={speichern}>Speichern</button>
      <button type="button" className="eik-btn" onClick={fertig}>Abbrechen</button>
      {fehler && <span style={{ color: "var(--crit)" }}>{fehler}</span>}
    </div>
  );
}

const fensterZelle = (z: SetZeile, w: number) => {
  const f = z.fenster[w];
  return (
    <span title={f.voll ? `${f.stueck} Stück in den ersten ${w} Wochen nach Einstellen` : `Die ${w} Wochen sind noch nicht vorbei: Zwischenstand, nicht mit älteren Sets vergleichbar`} style={f.voll ? undefined : { color: "var(--muted)", fontStyle: "italic" }}>
      {eur(f.umsatz)}
      {f.voll ? "" : " (läuft)"}
    </span>
  );
};

export function SetAuswertungPage({ zeilen, annahmen, display }: { zeilen: SetZeile[]; annahmen: string[]; display: DisplayErgebnis }) {
  const [edit, setEdit] = useState<string | null>(null);
  const ueber: Col<SetZeile>[] = [
    { key: "set", label: "Set", value: (z) => z.set },
    { key: "rel", label: "Erschienen", value: (z) => z.release ?? "" },
    { key: "ein", label: "Eingestellt (Median)", value: (z) => z.einstellMs ?? 0, num: true },
    { key: "tb", label: "Tage bis Einstellen", value: (z) => z.tageReleaseBisEinstellen ?? -1, num: true },
    { key: "on", label: "Tage online", value: (z) => z.tageOnline ?? 0, num: true },
    { key: "art", label: "Artikel (verkauft)", value: (z) => z.artikel, num: true },
    { key: "um", label: "Umsatz brutto", value: (z) => z.umsatz, num: true },
    { key: "pt", label: "Umsatz pro Tag", value: (z) => z.umsatzProTag ?? 0, num: true },
    { key: "l60", label: "Letzte 60 Tage", value: (z) => z.letzte60, num: true },
    { key: "top", label: "Anteil Top-3-Karten", value: (z) => z.anteilTop3 ?? 0, num: true },
    { key: "bst", label: "Restbestand", value: (z) => z.restbestand, num: true },
  ];
  const A = useSortierung(zeilen, ueber, "rel", "desc");
  const wochen: Col<SetZeile>[] = [
    { key: "set", label: "Set", value: (z) => z.set },
    ...WOCHEN_FENSTER.map((w) => ({ key: `w${w}`, label: `Erste ${w} Wochen`, value: (z: SetZeile) => z.fenster[w].umsatz, num: true })),
    { key: "ein", label: "Einsatz (Displays)", value: (z) => z.einsatz ?? 0, num: true },
    { key: "qb", label: "Umsatz ÷ Einsatz", value: (z) => z.quoteBrutto ?? 0, num: true },
    { key: "net", label: "Netto (Schätzung)", value: (z) => z.netto, num: true },
    { key: "qn", label: "Netto ÷ Einsatz", value: (z) => z.nettoQuote ?? 0, num: true },
    { key: "ue", label: "Übrig nach Displaykosten", value: (z) => z.uebrigOben ?? -99999, num: true },
    { key: "bez", label: "Tage bis bezahlt", value: (z) => z.tageBisBezahlt ?? z.tageBisBezahltPrognose ?? 99999, num: true, first: "asc" },
  ];
  const B = useSortierung(zeilen, wochen, "set", "asc");
  const klassen: Col<SetZeile>[] = [
    { key: "set", label: "Set", value: (z) => z.set },
    ...PREISKLASSEN_SET.map((k) => ({ key: k.key, label: k.label, value: (z: SetZeile) => z.klassen[k.key].umsatz, num: true })),
  ];
  const C = useSortierung(zeilen, klassen, "set", "asc");
  const z0 = zeilen.find((z) => z.set === edit);

  return (
    <div className="eik">
      <DisplayErgebnisPanel daten={display} />
      <section className="eik-card">
        <h2>Überblick je Set</h2>
        <p className="eik-hint">
          Umsatz pro Tag = Umsatz brutto geteilt durch die Tage seit dem mittleren Einstelldatum. Junge Sets sehen dadurch zu gut aus, weil die Karten am Anfang am besten laufen. Zum fairen Vergleich dienen die
          ersten 4, 8 und 12 Wochen unten.
        </p>
        <div className="eik-tw">
          <table>
            <thead><tr>{ueber.map((c) => A.kopf(c))}</tr></thead>
            <tbody>
              {A.sorted.map((z) => (
                <tr key={z.set}>
                  <td><b>{z.set}</b></td>
                  <td title={z.releaseQuelle === "eingetragen" ? "von Hand eingetragen" : z.releaseQuelle === "bekannt" ? "bekanntes Erscheinungsdatum" : ""}>{datumIso(z.release)}</td>
                  <td className="n">{datum(z.einstellMs)}</td>
                  <td className="n">{z.tageReleaseBisEinstellen ?? "–"}</td>
                  <td className="n">{z.tageOnline ?? "–"}</td>
                  <td className="n">{z.artikel} ({z.verkaufteArtikel})</td>
                  <td className="n">{eur(z.umsatz)}</td>
                  <td className="n">{eur(z.umsatzProTag, 2)}</td>
                  <td className="n">{eur(z.letzte60)}</td>
                  <td className="n">{pct(z.anteilTop3)}</td>
                  <td className="n">{z.restbestand} ({z.artikelMitBestand} Art.)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="eik-card">
        <h2>Erste Wochen und Rückfluss der Displays</h2>
        <p className="eik-hint">
          Umsatz brutto in den ersten 4, 8 und 12 Wochen nach dem Einstellen der jeweiligen Karte. Grau und „läuft“ heißt: Die Zeit ist noch nicht um. Der Einsatz ist Displaymenge mal Preis; Zahlen mit * sind
          Annahmen und lassen sich mit „ändern“ überschreiben. Bei alten Sets kann der heutige Displaypreis weit vom damaligen Kaufpreis abweichen.
        </p>
        {z0 && <Bearbeiten key={z0.set} z={z0} fertig={() => setEdit(null)} />}
        <div className="eik-tw">
          <table>
            <thead><tr>{wochen.map((c) => B.kopf(c))}<th /></tr></thead>
            <tbody>
              {B.sorted.map((z) => (
                <tr key={z.set}>
                  <td><b>{z.set}</b></td>
                  {WOCHEN_FENSTER.map((w) => <td key={w} className="n">{fensterZelle(z, w)}</td>)}
                  <td className="n" title={z.einsatz === null ? "" : `${z.displays} Displays zu ${z.preis} € (${z.preisQuelle}${z.preisQuelle === "Cardmarket heute" ? "; damals kann es anders gewesen sein" : ""})`}>
                    {eur(z.einsatz)}{z.einsatz !== null && z.preisQuelle !== "eingetragen" ? " *" : ""}
                  </td>
                  <td className="n">{mal(z.quoteBrutto)}</td>
                  <td className="n">{eur(z.netto)}</td>
                  <td className="n">{mal(z.nettoQuote)}</td>
                  <td className="n" title="Netto minus Displayeinsatz. Die untere Zahl zieht zusätzlich den EK aller verkauften Stücke von Artikeln mit EK ab (nachgekaufte Karten, nicht aus dem Display).">
                    {z.uebrigOben === null ? "–" : <><b>{eur(z.uebrigOben)}</b>{z.ekKostenVerkauft > 0 && <small> bis {eur(z.uebrigUnten)}</small>}</>}
                  </td>
                  <td className="n" title={z.tageBisBezahlt === null && z.tageBisBezahltPrognose !== null ? "Hochrechnung nach bisherigem Tempo" : ""}>
                    {z.tageBisBezahlt !== null ? z.tageBisBezahlt : z.tageBisBezahltPrognose !== null ? `~${z.tageBisBezahltPrognose}` : "–"}
                  </td>
                  <td><button type="button" className="eik-btn" onClick={() => setEdit(z.set)}>ändern</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="eik-card">
        <h2>Herkunft und zurückgehaltene Ware</h2>
        <p className="eik-hint">
          Display oder Nachkauf lässt sich vor Januar nur grob trennen: Artikel ohne EK stammen vermutlich aus dem Display, Artikel mit EK wurden (auch) einzeln nachgekauft. Das gilt je Artikel, nicht je Stück.
          Ab Januar zeigt der Steuertopf mehr: 19 % ist überwiegend Display, § 25a überwiegend einzeln gekauft (Einzelkarten von Händlern mit USt-Rechnung wären ebenfalls 19 %). „Noch nicht eingestellt“ sind Karten
          mit Lagerbestand ohne eBay-Angebot, zum Preis des Artikels (Billbee), also zurückgehaltene Funde.
        </p>
        <div className="eik-tw">
          <table>
            <thead><tr><th>Set</th><th className="n">Umsatz ohne EK (Display?)</th><th className="n">Umsatz mit EK (Nachkauf?)</th><th className="n">EK der verkauften Stücke mit EK</th><th className="n">Noch nicht eingestellt</th></tr></thead>
            <tbody>
              {zeilen.map((z) => (
                <tr key={z.set}>
                  <td><b>{z.set}</b></td>
                  <td className="n">{eur(z.umsatzOhneEk)}</td>
                  <td className="n">{eur(z.umsatzMitEk)}</td>
                  <td className="n">{eur(z.ekKostenVerkauft)}</td>
                  <td className="n">{z.zurueckStueck > 0 ? `${z.zurueckStueck} Stück, ${eur(z.zurueckWert)}` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="eik-card">
        <h2>Umsatz nach Verkaufspreis der Karte</h2>
        <p className="eik-hint">Welche Karten tragen das Set: die günstigen (viele Stück) oder die teuren (viel Umsatz)? Stückzahl in Klammern.</p>
        <div className="eik-tw">
          <table>
            <thead><tr>{klassen.map((c) => C.kopf(c))}</tr></thead>
            <tbody>
              {C.sorted.map((z) => (
                <tr key={z.set}>
                  <td><b>{z.set}</b></td>
                  {PREISKLASSEN_SET.map((k) => (
                    <td key={k.key} className="n">{eur(z.klassen[k.key].umsatz)} <small>({z.klassen[k.key].stueck})</small></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="eik-card">
        <h2>Grundlagen und Grenzen</h2>
        <ul className="eik-hint">
          {annahmen.map((a) => <li key={a}>{a}</li>)}
        </ul>
      </section>
    </div>
  );
}
