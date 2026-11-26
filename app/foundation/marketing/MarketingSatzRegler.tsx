"use client";

/**
 * MARKETING-SATZ (Chris, 26.11.): Regler „wie viel vom Werbegeld geht an die Spieler“. 30 bis 90 Prozent in 5er-Schritten, Standard 60; das Team
 * nimmt hoechstens 70. Die Vorschau je Stufe (Team-Einnahme je Saison, Moral-Wirkung) kommt aus `satzVorschau`, also aus derselben Rechnung wie
 * die Buchung (gezeigt = gebucht). Geschrieben wird nur ueber `POST /api/marketing` (`onAktion`), je Manager das eigene Team.
 */
import { useMemo, useState } from "react";

import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { MarketingAktionFn } from "@/lib/marketing/marketing-aktion-typen";
import { MARKETING_SATZ } from "@/lib/marketing/marketing-modell";
import { satzVorschau, type MarketingSatzStufe } from "@/lib/marketing/marketing-satz";
import { marketingSatzFuer } from "@/lib/marketing/marketing-kontext";

const MINUS = "−";
function z1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r < 0 ? MINUS : ""}${Math.abs(r).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}
function delta(v: number, einheit: string): string {
  const r = Math.round(v * 10) / 10;
  if (r === 0) return `± 0 ${einheit}`;
  return `${r > 0 ? "+" : MINUS}${Math.abs(r).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${einheit}`;
}
function vz1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r > 0 ? "+" : r < 0 ? MINUS : "±"}${Math.abs(r).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}
const art = (v: number) => (v > 0.04 ? "bc-plus" : v < -0.04 ? "bc-minus" : "bc-null");

const QUELLE_TEXT = { standard: "Standard", mensch: "von dir eingestellt", ki: "Wahl der KI (delegiert)" } as const;

export type MarketingSatzReglerProps = {
  gameState: GameState;
  teamId: string;
  onAktion?: MarketingAktionFn;
  kannSchreiben?: boolean;
};

export default function MarketingSatzRegler({ gameState, teamId, onAktion, kannSchreiben = false }: MarketingSatzReglerProps) {
  const aktiv = marketingAktiv(gameState);
  const gilt = marketingSatzFuer(gameState, teamId);
  const vorschau = useMemo(() => (aktiv ? satzVorschau(gameState, teamId) : null), [aktiv, gameState, teamId]);
  const [wahl, setWahl] = useState<number | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const aktuell = vorschau?.gewaehlt ?? null;
  const stufe: MarketingSatzStufe | null = vorschau ? (vorschau.stufen.find((s) => s.spielerProzent === (wahl ?? gilt.spielerProzent)) ?? aktuell) : null;
  const offen = wahl != null && wahl !== gilt.spielerProzent;
  const darf = kannSchreiben && Boolean(onAktion) && aktiv;

  async function uebernehmen() {
    if (!onAktion || !offen || wahl == null || laeuft) return;
    setLaeuft(true);
    const r = await onAktion({ aktion: "satz", spielerProzent: wahl });
    setMeldung(r.meldung);
    if (r.ok) setWahl(null);
    setLaeuft(false);
  }

  if (!aktiv || !stufe || !aktuell) {
    return (
      <section className="mk-satz" aria-label="Marketing-Satz" data-testid="mk-satz">
        <div className="mk-satz-kopf">
          <h3>Marketing-Satz</h3>
          <span className="mk-klein">Gilt mit dem Marketing der Saison (ab dem nächsten Saisonwechsel).</span>
        </div>
      </section>
    );
  }
  const dKasse = stufe.ansKasse - aktuell.ansKasse;
  const dMoral = stufe.moralMittel - aktuell.moralMittel;
  const wirkt = !offen
    ? null
    : stufe.spielerProzent < gilt.spielerProzent
      ? "Das Team nimmt mehr: das bringt Geld, kostet aber Moral."
      : "Die Spieler bekommen mehr: das kostet Geld, hebt aber die Moral.";

  return (
    <section className="mk-satz" aria-label="Marketing-Satz" data-testid="mk-satz">
      <div className="mk-satz-kopf">
        <h3>Marketing-Satz</h3>
        <span className="mk-klein">
          Wie viel vom Werbegeld an die Spieler geht · gilt jetzt <b className="bc-t">{gilt.spielerProzent} %</b> ({QUELLE_TEXT[gilt.quelle]})
        </span>
        <span className="fin-sp" />
        <button type="button" className="mk-satz-std" disabled={!darf || laeuft || stufe.spielerProzent === MARKETING_SATZ.standardSpieler} onClick={() => setWahl(MARKETING_SATZ.standardSpieler)}>
          Standard {MARKETING_SATZ.standardSpieler} %
        </button>
      </div>
      <div className="mk-satz-reg">
        <span className="mk-satz-pol is-team">
          Team <b className="bc-t">{stufe.teamProzent} %</b>
        </span>
        <input
          type="range"
          min={MARKETING_SATZ.spielerMin}
          max={MARKETING_SATZ.spielerMax}
          step={MARKETING_SATZ.schritt}
          value={stufe.spielerProzent}
          disabled={!darf || laeuft}
          onChange={(e) => setWahl(Number(e.target.value))}
          aria-label="Spieler-Anteil am Werbegeld in Prozent"
          data-testid="mk-satz-regler"
        />
        <span className="mk-satz-pol is-spieler">
          Spieler <b className="bc-t">{stufe.spielerProzent} %</b>
        </span>
      </div>
      <div className="mk-satz-skala" aria-hidden="true">
        <span>Team höchstens {MARKETING_SATZ.teamMax} %</span>
        <span>Standard {MARKETING_SATZ.standardSpieler}</span>
        <span>Spieler höchstens {MARKETING_SATZ.spielerMax} %</span>
      </div>
      <dl className="mk-satz-wirkung">
        <div>
          <dt>Team-Einnahme je Saison</dt>
          <dd className="bc-t">
            {z1(stufe.ansKasse)} C {offen ? <small className={art(dKasse)}>{delta(dKasse, "C")}</small> : null}
          </dd>
        </div>
        <div>
          <dt>Moral im Kader (Mittel, Spanne)</dt>
          <dd className="bc-t">
            {vz1(stufe.moralMittel)} <small>({stufe.moralMin} bis {stufe.moralMax})</small>{" "}
            {offen ? <small className={art(dMoral)}>{delta(dMoral, "Moral")}</small> : null}
          </dd>
        </div>
        <div>
          <dt>davon allein aus dem Satz</dt>
          <dd className={`bc-t ${art(stufe.moralSatzMittel)}`}>{delta(stufe.moralSatzMittel, "Moral")}</dd>
        </div>
      </dl>
      <div className="mk-satz-fuss">
        <span className="mk-klein" data-testid="mk-satz-text">
          {meldung ??
            wirkt ??
            (darf
              ? "Je mehr die Spieler bekommen, desto besser ihre Motivation; wer mehr einsackt, zahlt mit Moral. Wirkt sofort auf Kasse und Moral."
              : "Nur lesen: den Satz stellt der Manager dieses Teams ein.")}
        </span>
        <span className="fin-sp" />
        {offen ? (
          <button type="button" className="mk-satz-ok" disabled={!darf || laeuft} onClick={uebernehmen} data-testid="mk-satz-ok">
            {laeuft ? "Speichert …" : `${stufe.spielerProzent} % übernehmen`}
          </button>
        ) : null}
        {offen ? (
          <button type="button" className="mk-satz-std" disabled={laeuft} onClick={() => setWahl(null)}>
            Zurück
          </button>
        ) : null}
      </div>
    </section>
  );
}
