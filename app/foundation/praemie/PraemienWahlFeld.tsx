"use client";

/**
 * EINSATZPRÄMIE FREI WÄHLEN (Chris, 02.01.): keine / je Einsatz / einmalige Summe ab X Einsätzen, mit Reglern. Ein Baustein für alle
 * Verhandlungstische; darunter steht, was sie höchstens kostet und wie viel Gehalt sie spart. Nur Spiele mit `angebotsRegel` (`praemie.neu`).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { EINSATZ_PRAEMIE, freierPraemienFaktor, praemieHoechstens, type PraemienWahl } from "@/lib/contracts/einsatz-praemie";
import type { VertragsPunkteAnsicht, VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";

import "./praemien-wahl.css";

type Praemie = NonNullable<VertragsPunkteAnsicht["praemie"]>;
type Teil = Pick<VertragsPunkteWahl, "einsatzPraemie" | "praemie">;

const c = (x: number) => `${x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C`;
const auf = (x: number, schritt: number) => Math.round(Math.max(schritt, Math.round(x / schritt) * schritt) * 100) / 100;

function Regler({ titel, wert, min, max, schritt, anzeige, gesperrt, onWert, testId }: { titel: string; wert: number; min: number; max: number; schritt: number; anzeige: (x: number) => string; gesperrt: boolean; onWert: (x: number) => void; testId: string }) {
  // Der Regler folgt sofort, gerechnet wird erst, wenn er ruht (jede Änderung fragt den Server).
  const [lokal, setLokal] = useState(wert);
  const uhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setLokal(wert), [wert]);
  useEffect(() => () => void (uhr.current && clearTimeout(uhr.current)), []);
  const setze = (x: number) => {
    const neu = Math.round(Math.min(max, Math.max(min, x)) * 100) / 100;
    setLokal(neu);
    if (uhr.current) clearTimeout(uhr.current);
    uhr.current = setTimeout(() => onWert(neu), 300);
  };
  return (
    <label className="pw-regler">
      <span>{titel}</span>
      <button type="button" aria-label={`${titel}: weniger`} disabled={gesperrt || lokal <= min} onClick={() => setze(lokal - schritt)}>−</button>
      <input type="range" min={min} max={max} step={schritt} value={lokal} disabled={gesperrt} aria-label={titel} data-testid={testId} onChange={(e) => setze(Number(e.target.value))} />
      <button type="button" aria-label={`${titel}: mehr`} disabled={gesperrt || lokal >= max} onClick={() => setze(lokal + schritt)}>+</button>
      <output>{anzeige(lokal)}</output>
    </label>
  );
}

export function PraemienWahlFeld({
  praemie,
  wahl,
  laufzeit,
  gehalt,
  gesperrt = false,
  wunsch = null,
  anUntergrenze = false,
  onAendern,
}: {
  praemie: Praemie;
  wahl: Teil;
  laufzeit: number;
  /** Das gerade gebotene Saisongehalt (für Standardbetrag und Ersparnis). */
  gehalt?: number | null;
  gesperrt?: boolean;
  /** Stern am Standard, wenn er die Prämie selbst verlangt. */
  wunsch?: ReactNode;
  /** Er ist schon an seiner Untergrenze: die Prämie senkt das Gehalt hier nicht weiter. */
  anUntergrenze?: boolean;
  onAendern: (teil: Teil) => void;
}) {
  const bezug = praemie.bezug ?? 0;
  const g = praemie.einsaetze;
  const jahre = Math.max(1, Math.min(5, laufzeit));
  const basis = gehalt ?? praemie.gehalt ?? bezug;
  const standardJe = Math.max(EINSATZ_PRAEMIE.minBetrag, Math.round(basis * EINSATZ_PRAEMIE.anteilJeEinsatz * 100) / 100);
  const gewaehlt: PraemienWahl | null = !wahl.einsatzPraemie ? null : (wahl.praemie ?? { art: "einsatz", betrag: standardJe });
  const maxSchwelle = Math.max(1, (praemie.spieltage ?? g) * jahre);

  const ohne = 1 + praemie.prozentOhne / 100;
  // Ohne eigene Wahl gilt der Standardnachlass, den der Server nennt; sonst dieselbe Rechnung wie dort.
  const mit = !gewaehlt
    ? ohne
    : !wahl.praemie
      ? 1 - (EINSATZ_PRAEMIE.nachlassAnteil * g * EINSATZ_PRAEMIE.anteilJeEinsatz)
      : freierPraemienFaktor(wahl.praemie, { einsaetze: g, laufzeit: jahre, bezug }, praemie.gefordert ? ohne : null);
  const spart = basis * (ohne / Math.max(0.7, mit) - 1);
  const prozent = Math.round((Math.max(0.7, mit) / ohne - 1) * 1000) / 10;

  const knopf = (key: string, an: boolean, text: ReactNode, klick: () => void) => (
    <button key={key} type="button" className={`pw-art${an ? " an" : ""}`} aria-pressed={an} disabled={gesperrt} onClick={klick} data-testid={`praemie-art-${key}`}>
      {text}
    </button>
  );

  return (
    <div className="pw" data-testid="praemien-wahl">
      <div className="pw-arten" role="group" aria-label="Art der Einsatzprämie">
        {knopf("keine", !gewaehlt, "keine", () => onAendern({ einsatzPraemie: false, praemie: undefined }))}
        {knopf("einsatz", gewaehlt?.art === "einsatz", <>je Einsatz{wunsch}</>, () => onAendern({ einsatzPraemie: true, praemie: undefined }))}
        {knopf("summe", gewaehlt?.art === "summe", "Summe ab X Einsätzen", () =>
          onAendern({ einsatzPraemie: true, praemie: { art: "summe", schwelle: g, betrag: auf(g * standardJe, 0.5) } }),
        )}
      </div>
      {gewaehlt?.art === "einsatz" ? (
        <Regler
          titel="je Einsatz"
          wert={gewaehlt.betrag}
          min={EINSATZ_PRAEMIE.minBetrag}
          max={Math.max(auf(bezug * 0.1, 0.05), gewaehlt.betrag, 1)}
          schritt={0.05}
          anzeige={c}
          gesperrt={gesperrt}
          testId="praemie-betrag"
          onWert={(betrag) => onAendern({ einsatzPraemie: true, praemie: { art: "einsatz", betrag } })}
        />
      ) : null}
      {gewaehlt?.art === "summe" ? (
        <>
          <Regler
            titel="ab Einsätzen"
            wert={Math.min(gewaehlt.schwelle, maxSchwelle)}
            min={1}
            max={maxSchwelle}
            schritt={1}
            anzeige={(x) => String(x)}
            gesperrt={gesperrt}
            testId="praemie-schwelle"
            onWert={(schwelle) => onAendern({ einsatzPraemie: true, praemie: { ...gewaehlt, schwelle } })}
          />
          <Regler
            titel="einmalig"
            wert={gewaehlt.betrag}
            min={0.5}
            max={Math.max(auf(bezug, 0.5), gewaehlt.betrag, 10)}
            schritt={0.5}
            anzeige={c}
            gesperrt={gesperrt}
            testId="praemie-summe"
            onWert={(betrag) => onAendern({ einsatzPraemie: true, praemie: { ...gewaehlt, betrag } })}
          />
        </>
      ) : null}
      {gewaehlt ? (
        <p className="pw-bilanz" data-testid="vertrags-praemie-bilanz">
          Kostet höchstens <b>{c(praemieHoechstens(gewaehlt, { einsaetze: g, laufzeit: jahre }))}</b>
          {gewaehlt.art === "einsatz" ? ` (${g * jahre} garantierte Einsätze)` : ""}
          {anUntergrenze ? (
            ". Er ist schon an seiner Untergrenze, tiefer geht sein Gehalt nicht."
          ) : (
            <>
              , spart etwa <b>{c(spart)}</b> Gehalt je Saison ({prozent <= 0 ? "−" : "+"}
              {Math.abs(prozent).toLocaleString("de-DE")} %).
            </>
          )}
        </p>
      ) : null}
    </div>
  );
}
