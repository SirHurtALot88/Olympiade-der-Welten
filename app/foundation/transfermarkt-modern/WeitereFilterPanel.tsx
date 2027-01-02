"use client";

import { useEffect, useState } from "react";

import {
  GESCHLECHTER,
  MINDEST_NOTEN,
  mindestAchsenZahlLabel,
  setzeAttributFilterZurueck,
  type GeschlechtKey,
  type WeitereFilter,
} from "@/lib/market/transfermarkt-weitere-filter";
import { ALTER_STUFEN } from "@/lib/market/spieler-filter";
import { KuerzelHover, kuerzelTitel } from "@/components/ui/GameTerm";
import { TRANSFERMARKT_ATTRIBUTE_KEYS, TRANSFERMARKT_ATTRIBUTE_META } from "@/lib/market/transfermarkt-attribute-filter";
import type { MarktAchse } from "@/lib/market/transfermarkt-sicht";

const FARBEN: { achse: MarktAchse; label: string; farbe: string }[] = [
  { achse: "pow", label: "POW rot", farbe: "var(--bereich-pow)" },
  { achse: "spe", label: "SPE grün", farbe: "var(--bereich-spe)" },
  { achse: "men", label: "MEN blau", farbe: "var(--bereich-men)" },
  { achse: "soc", label: "SOC gelb", farbe: "var(--bereich-soc)" },
];

/** Zahl aus Eingabetext: Komma oder Punkt, auch halb getippt („1,“ → 1); leer oder ungültig → `null`. */
export function parseZahlEingabe(wert: string): number | null {
  const t = wert.trim().replace(",", ".");
  if (t === "" || t === ".") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function zahlText(wert: number | null): string {
  return wert == null ? "" : String(Math.round(wert * 100) / 100).replace(".", ",");
}

const SCHRITT = 0.5;

const feld = { width: "calc(5 * var(--u))", height: "calc(1.8 * var(--u))", padding: "0 calc(.4 * var(--u))", borderRadius: "calc(.3 * var(--u))", border: "1px solid var(--linie-2)", background: "var(--flaeche-2)", color: "var(--tinte)" } as const;

/**
 * Zahlenfeld mit Nachkommastelle (Chris 28.11.: „value muss man mit nachkommastelle eintragen können bzw nen slider mit 0,5er schritten“).
 * Der Rohtext bleibt im Feld stehen („2,“ wird nicht zu „2“ verschluckt); Pfeil hoch/runter und die Knöpfe ± gehen in 0,5er-Schritten.
 */
export function ZahlFeld({ wert, onChange, label, platz, titel }: { wert: number | null; onChange: (w: number | null) => void; label: string; platz: string; titel?: string }) {
  const [text, setText] = useState(zahlText(wert));
  // Von außen geänderter Wert (Zurücksetzen, Schritt-Knopf) überschreibt den Text; was der Nutzer gerade tippt, nicht.
  useEffect(() => {
    if (parseZahlEingabe(text) !== wert) setText(zahlText(wert));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wert]);
  const schritt = (richtung: 1 | -1) => {
    const aktuell = parseZahlEingabe(text) ?? 0;
    const neu = Math.max(0, Math.round((aktuell + richtung * SCHRITT) * 2) / 2);
    setText(zahlText(neu));
    onChange(neu);
  };
  return (
    <span className="zf" style={{ display: "inline-flex", alignItems: "center", gap: "calc(.15 * var(--u))" }} title={titel ?? `${label}: Komma erlaubt, Pfeil hoch/runter in 0,5er-Schritten`}>
      <button type="button" className="fc" style={{ padding: "0 calc(.4 * var(--u))" }} aria-label={`${label} um 0,5 senken`} onClick={() => schritt(-1)}>−</button>
      <input
        style={feld}
        type="text"
        inputMode="decimal"
        placeholder={platz}
        aria-label={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parseZahlEingabe(e.target.value));
        }}
        onBlur={() => setText(zahlText(parseZahlEingabe(text)))}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") { e.preventDefault(); schritt(1); }
          if (e.key === "ArrowDown") { e.preventDefault(); schritt(-1); }
        }}
      />
      <button type="button" className="fc" style={{ padding: "0 calc(.4 * var(--u))" }} aria-label={`${label} um 0,5 erhöhen`} onClick={() => schritt(1)}>+</button>
    </span>
  );
}

/** Geschlechter-Chips (Mehrfachauswahl, leer = alle). */
export function GeschlechtChips({ filter, onChange }: { filter: WeitereFilter; onChange: (f: WeitereFilter) => void }) {
  const aktiv = filter.geschlecht ?? [];
  return (
    <>
      <span className="gk">Geschlecht</span>
      {GESCHLECHTER.map((g) => {
        const an = aktiv.includes(g.key);
        return (
          <button
            type="button"
            key={g.key}
            className={`fc${an ? " an" : ""}`}
            aria-pressed={an}
            title={`Nur ${g.label}e Spieler zeigen (mehrere wählbar, keine Auswahl = alle)`}
            onClick={() => onChange({ ...filter, geschlecht: an ? aktiv.filter((x): x is GeschlechtKey => x !== g.key) : [...aktiv, g.key] })}
            data-testid={`tm-geschlecht-${g.key}`}
          >
            {g.label}
          </button>
        );
      })}
    </>
  );
}

/** Die aufklappbaren Standardfilter des Transfermarkts: Marktwert, Gehalt, Value, Kartenfarbe, Mindestnote je Attribut. */
export default function WeitereFilterPanel({ filter, onChange, ohneGeschlecht = false, alsZahl = false, rassen = [] }: { filter: WeitereFilter; onChange: (f: WeitereFilter) => void; ohneGeschlecht?: boolean; /** Scouting-Spannen: Mindestwert als Zahl statt Note F bis S+. */ alsZahl?: boolean; /** Die Rassen der Liste (Chips „Rasse“). */ rassen?: string[] }) {
  const alterAktiv = filter.alter ?? [];
  const rassenAktiv = filter.rassen ?? [];
  return (
    <div className="fl" style={{ flexWrap: "wrap", whiteSpace: "normal", overflow: "visible", rowGap: "calc(.4 * var(--u))" }} data-testid="tm-weitere-panel">
      <span className="gk">Kartenfarbe</span>
      {FARBEN.map((f) => {
        const an = filter.farben.includes(f.achse);
        return (
          <button
            type="button"
            key={f.achse}
            className={`fc${an ? " an" : ""}`}
            style={an ? undefined : { color: f.farbe, borderColor: f.farbe }}
            title="Klassen dieser Formkarten-Farbe"
            onClick={() => onChange({ ...filter, farben: an ? filter.farben.filter((x) => x !== f.achse) : [...filter.farben, f.achse] })}
          >
            {f.label}
          </button>
        );
      })}
      {ohneGeschlecht ? null : <GeschlechtChips filter={filter} onChange={onChange} />}
      <span className="gk">Alter</span>
      {ALTER_STUFEN.map((a) => {
        const an = alterAktiv.includes(a.id);
        return (
          <button type="button" key={a.id} className={`fc${an ? " an" : ""}`} aria-pressed={an} data-testid={`tm-alter-${a.id}`} onClick={() => onChange({ ...filter, alter: an ? alterAktiv.filter((x) => x !== a.id) : [...alterAktiv, a.id] })}>
            {a.label}
          </button>
        );
      })}
      {rassen.length > 0 ? <span className="gk">Rasse</span> : null}
      {rassen.map((r) => {
        const an = rassenAktiv.includes(r);
        return (
          <button type="button" key={r} className={`fc${an ? " an" : ""}`} aria-pressed={an} onClick={() => onChange({ ...filter, rassen: an ? rassenAktiv.filter((x) => x !== r) : [...rassenAktiv, r] })}>
            {r}
          </button>
        );
      })}
      <span className="gk">Marktwert</span>
      <ZahlFeld wert={filter.mwMin} onChange={(w) => onChange({ ...filter, mwMin: w })} label="Marktwert mindestens" platz="von" />
      <ZahlFeld wert={filter.mwMax} onChange={(w) => onChange({ ...filter, mwMax: w })} label="Marktwert höchstens" platz="bis" />
      <span className="gk">Gehalt/Saison bis</span>
      <ZahlFeld wert={filter.gehaltMax} onChange={(w) => onChange({ ...filter, gehaltMax: w })} label="Gehalt höchstens" platz="max" />
      <span className="gk" title="Wert/Gehalt = Marktwert ÷ Gehalt">Wert/Gehalt ab</span>
      <ZahlFeld wert={filter.valueMin} onChange={(w) => onChange({ ...filter, valueMin: w })} label="Wert/Gehalt mindestens" platz="min" titel="Wert/Gehalt = Marktwert ÷ Gehalt. Komma erlaubt (z. B. 1,5), Pfeil hoch/runter oder ± in 0,5er-Schritten." />
      <span className="sp" />
      <span className="gk" style={{ flexBasis: "100%", display: "flex", alignItems: "center", gap: "calc(.6 * var(--u))" }}>
        {alsZahl ? "Mindestwert" : "Mindestnote"} je Attribut (nur sichtbare Werte)
        {Object.keys(filter.attributMin).length > 0 ? (
          <button
            type="button"
            className="fc"
            onClick={() => onChange(setzeAttributFilterZurueck(filter))}
            title="Setzt nur die zwölf Mindestnoten auf „–“, alle anderen Filter bleiben"
            data-testid="tm-attribute-zuruecksetzen"
          >
            ↺ Attribute zurücksetzen
          </button>
        ) : null}
      </span>
      {TRANSFERMARKT_ATTRIBUTE_KEYS.map((key) => {
        const meta = TRANSFERMARKT_ATTRIBUTE_META[key];
        const wert = filter.attributMin[key];
        return (
          <label key={key} style={{ display: "inline-flex", alignItems: "center", gap: "calc(.25 * var(--u))" }} title={`${alsZahl ? "Mindestwert" : "Mindestnote"}. ${kuerzelTitel(meta.abbr, meta.label) ?? ""}`.trim()}>
            <small><KuerzelHover kuerzel={meta.abbr} /></small>
            <select
              aria-label={`${meta.label} ${alsZahl ? "Mindestwert" : "Mindestnote"}`}
              value={wert ?? ""}
              style={{ ...feld, width: "calc(4 * var(--u))", padding: 0 }}
              onChange={(e) => {
                const attributMin = { ...filter.attributMin };
                if (e.target.value === "") delete attributMin[key];
                else attributMin[key] = Number(e.target.value);
                onChange({ ...filter, attributMin });
              }}
            >
              <option value="">–</option>
              {MINDEST_NOTEN.map((n) => (
                <option key={n.index} value={n.index}>≥ {alsZahl ? mindestAchsenZahlLabel(n.index) : n.label}</option>
              ))}
            </select>
          </label>
        );
      })}
    </div>
  );
}
