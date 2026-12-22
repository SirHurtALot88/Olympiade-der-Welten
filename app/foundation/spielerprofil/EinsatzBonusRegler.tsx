"use client";

/**
 * BONUS NACH EINSAETZEN (22.12., Doku `docs/regeln/einsatz-boni.md`): der Baustein fuer beide Bonusarten im Klub-Angebot, wie im Football Manager.
 *  - Einmalbonus ab 5, 10, 15, 20, 25 oder 30 Einsaetzen.
 *  - Bonus je Spieltag mit Einsatz, hoechstens 5 bis 30 Spieltage (nur mit Stempel `einsatzBoni`, `spieltagAktiv`).
 * Reine Eingabe: Werte und Aenderungen gehoeren dem Aufrufer, die Grenzen kommen aus `lib/market/klauseln.ts` (der Server klemmt ohnehin).
 */
import "./einsatz-bonus.css";

import { KLAUSELN, KLAUSEL_WORT_TEXT, bonusMaxFuer, jeSpieltagMaxFuer, type KlauselWertWort } from "@/lib/market/klauseln";
import { geld } from "./bausteine";
import { ReglerZeile } from "./VerhandlungRegler";

export type EinsatzBonusWerte = { einsaetze: number; betrag: number };
export type SpieltagBonusWerte = { spieltage: number; betrag: number };

const ohneC = (wert: number) => geld(wert, 1).replace(/\s*C$/, "");
const STUFEN = Array.from({ length: KLAUSELN.einsaetzeMax / KLAUSELN.einsaetzeSchritt }, (_, i) => (i + 1) * KLAUSELN.einsaetzeSchritt);

function StufenWahl({ label, einheit, wert, onWahl, disabled, testId, hinweis }: { label: string; einheit: string; wert: number; onWahl: (stufe: number) => void; disabled?: boolean; testId: string; hinweis: string }) {
  return (
    <div className={`spr-bonus-wahl${disabled ? " is-zu" : ""}`} data-testid={testId} title={hinweis}>
      <span className="spr-regler-name">{label}</span>
      <span className="spr-bonus-stufen" role="group" aria-label={label}>
        {[0, ...STUFEN].map((stufe) => (
          <button key={stufe} type="button" className={stufe === wert ? "is-an" : ""} aria-pressed={stufe === wert} disabled={disabled} onClick={() => onWahl(stufe)} data-testid={`${testId}-${stufe}`}>
            {stufe === 0 ? "keiner" : stufe}
          </button>
        ))}
      </span>
      <span className="spr-bonus-einheit">{einheit}</span>
    </div>
  );
}

export function EinsatzBonusRegler({
  einmal,
  onEinmal,
  jeSpieltag,
  onJeSpieltag,
  spieltagAktiv,
  marktwert,
  disabled,
  urteilEinmal,
  urteilSpieltag,
}: {
  einmal: EinsatzBonusWerte;
  onEinmal: (neu: EinsatzBonusWerte) => void;
  jeSpieltag: SpieltagBonusWerte;
  onJeSpieltag: (neu: SpieltagBonusWerte) => void;
  spieltagAktiv: boolean;
  marktwert: number;
  disabled?: boolean;
  /** Was das Team davon haelt, als WORT vom Server (nie als Zahl). */
  urteilEinmal?: KlauselWertWort | null;
  urteilSpieltag?: KlauselWertWort | null;
}) {
  const einmalAn = einmal.einsaetze > 0 && einmal.betrag > 0;
  const spieltagAn = spieltagAktiv && jeSpieltag.spieltage > 0 && jeSpieltag.betrag > 0;
  const hoechstens = (einmalAn ? einmal.betrag : 0) + (spieltagAn ? jeSpieltag.spieltage * jeSpieltag.betrag : 0);
  return (
    <div className="spr-bonus" data-testid="spielerprofil-angebot-boni">
      <StufenWahl
        label="Einmalbonus ab"
        einheit="Einsätzen"
        wert={einmal.einsaetze}
        disabled={disabled}
        testId="spielerprofil-angebot-bonus-ab"
        hinweis="Hat der Spieler bei dir so viele Einsätze (jede Disziplin zählt), zahlst du dem Team einmal den Bonus. Spielt er nicht, kostet es nichts. Je höher die Schwelle, desto weniger ist sie dem Team wert."
        onWahl={(einsaetze) => onEinmal({ einsaetze, betrag: einsaetze === 0 ? 0 : einmal.betrag || KLAUSELN.bonusSchritt * 2 })}
      />
      {einmal.einsaetze > 0 ? (
        <ReglerZeile
          label="Einmalbonus"
          wert={einmal.betrag}
          min={KLAUSELN.bonusSchritt}
          max={Math.max(KLAUSELN.bonusSchritt, bonusMaxFuer(marktwert))}
          schritt={KLAUSELN.bonusSchritt}
          anzeige={`${ohneC(einmal.betrag)} C`}
          onChange={(betrag) => onEinmal({ ...einmal, betrag })}
          disabled={disabled}
          testId="spielerprofil-angebot-regler-bonus-betrag"
        />
      ) : null}
      {spieltagAktiv ? (
        <>
          <StufenWahl
            label="Je Spieltag, höchstens"
            einheit="Spieltage"
            wert={jeSpieltag.spieltage}
            disabled={disabled}
            testId="spielerprofil-angebot-spieltagbonus"
            hinweis="Nach jedem Spieltag, an dem der Spieler eingesetzt wurde, zahlst du dem Team den Betrag (zwei Disziplinen am selben Spieltag zählen einmal), bis die Zahl der Spieltage erreicht ist."
            onWahl={(spieltage) => onJeSpieltag({ spieltage, betrag: spieltage === 0 ? 0 : jeSpieltag.betrag || KLAUSELN.jeSpieltagSchritt * 2 })}
          />
          {jeSpieltag.spieltage > 0 ? (
            <ReglerZeile
              label="Je Spieltag"
              wert={jeSpieltag.betrag}
              min={KLAUSELN.jeSpieltagSchritt}
              max={jeSpieltagMaxFuer(marktwert)}
              schritt={KLAUSELN.jeSpieltagSchritt}
              anzeige={`${ohneC(jeSpieltag.betrag)} C`}
              onChange={(betrag) => onJeSpieltag({ ...jeSpieltag, betrag: Math.round(betrag * 10) / 10 })}
              disabled={disabled}
              testId="spielerprofil-angebot-regler-spieltag-betrag"
            />
          ) : null}
        </>
      ) : null}
      {einmalAn || spieltagAn ? (
        <div className="spr-bonus-summe" data-testid="spielerprofil-angebot-boni-summe">
          <span>
            Zusammen höchstens <b>{geld(hoechstens, 1)}</b> zusätzlich, nur wenn er spielt.
          </span>
          {einmalAn && urteilEinmal ? <span>Den Einmalbonus hält das Team für <b>{KLAUSEL_WORT_TEXT[urteilEinmal]}</b>.</span> : null}
          {spieltagAn && urteilSpieltag ? <span>Den Spieltagsbonus hält es für <b>{KLAUSEL_WORT_TEXT[urteilSpieltag]}</b>.</span> : null}
        </div>
      ) : null}
    </div>
  );
}
