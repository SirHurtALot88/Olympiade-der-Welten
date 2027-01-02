"use client";

/**
 * KLUB-STECKBRIEF bei „Neues Spiel“ (23.12., Chris: „Wenn ich eins davon picke, weiß ich gar nicht, was der Vorstand von mir erwartet.“).
 * Nur Anzeige: alle Angaben kommen aus der Vorschau des Anlegens (`teamWahlAnzeige`, `teamWahlKern`, `teamWahlVorstand`).
 */
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import type { NewGameTeamPreview } from "@/lib/game/new-game-setup-service";
import type { LeagueTier } from "@/lib/season/league-split";

import { ACHSEN } from "./KlubRaster";
import { WER_INFO, type KlubBesitz, type Wer } from "./start-modern-model";

const PORTRAET = { antreiber: "antreiber-orc", kaufmann: "kaufmann-dwarf", kassenwart: "kassenwart-construct" } as const;
const zahl = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function KlubSteckbrief({
  team,
  alle,
  liga,
  wer,
  eigene,
  besitz,
  wirdGerechnet,
  ligaUngleich,
  onWahl,
}: {
  team: NewGameTeamPreview | null;
  /** Vergleichsfeld der Ausrichtung: alle Klubs der Teamwahl. */
  alle: NewGameTeamPreview[];
  liga: LeagueTier | null;
  wer: Wer;
  /** Klubs bei Menschen: zum Umschalten, ohne die Zuordnung zu ändern. */
  eigene: string[];
  besitz: KlubBesitz;
  /** Die Vorschau gehoert noch zu einem anderen Modus oder einer anderen Liga-Verteilung. */
  wirdGerechnet: boolean;
  /** Die Ligen sind nicht gleich gross: angelegt (und gerechnet) wird mit der Zuteilung nach Startbudget. */
  ligaUngleich: boolean;
  onWahl: (teamId: string) => void;
}) {
  const v = team?.vorstand;
  const aufschlag = team ? (team.startkasse ?? team.budget) - team.budget : 0;
  return (
    <section className="sm-pan sm-steck" data-testid="neues-spiel-steckbrief" data-team-id={team?.teamId ?? ""}>
      <header>
        <h2>Klub-Steckbrief</h2>
        {eigene.length > 1 ? null : <small>Maus über einen Klub oder antippen</small>}
        {eigene.length > 1 ? (
          <div className="sm-re">
            {eigene.map((id) => (
              <button
                key={id}
                type="button"
                className={`sm-steck-wahl${team?.teamId === id ? " sm-an" : ""}`}
                style={{ ["--fb" as string]: `var(${WER_INFO[besitz[id] ?? "ki"].farbe})` }}
                onClick={() => onWahl(id)}
              >
                {id}
              </button>
            ))}
          </div>
        ) : null}
      </header>
      {team ? (
        <div className="sm-in">
          <div className="sm-steck-kopf">
            <OptimizedMediaImage key={team.teamId} className="sm-steck-logo" src={getTeamLogoBrowserUrl(team.teamId, null)} alt="" fallbackLabel={team.teamId} loading="eager" />
            <div>
              <strong>{team.name}</strong>
              <small>
                {team.teamId}
                {liga ? ` · Liga ${liga === "liga2" ? 2 : 1}` : ""} · Start <b className="sm-t">{team.startkasse ?? team.budget} C</b>
                <span className="sm-t">
                  {" "}
                  ({team.budget} + {aufschlag})
                </span>
              </small>
            </div>
            <span className="sm-wem" style={{ ["--fb" as string]: `var(${WER_INFO[wer].farbe})` }} data-ki={wer === "ki" || undefined}>
              {WER_INFO[wer].name}
            </span>
          </div>

          {team.beschreibung ? <p className="sm-steck-text">{team.beschreibung}</p> : null}

          {team.gm ? (
            <div className="sm-steck-kern" data-testid="neues-spiel-steckbrief-gm" title="Der General Manager färbt Ausrichtung und Vorstand. Alle Werte hier sind schon mit GM.">
              <span className="sm-steck-titel">General Manager</span>
              <b>{team.gm}</b>
            </div>
          ) : null}

          {team.ausrichtung ? (
            <div className="sm-steck-achsen" aria-label="Ausrichtung">
              {ACHSEN.map((a) => (
                <span key={a.key}>
                  <i>{a.name}</i>
                  <WertKaestchen
                    wert={team.ausrichtung![a.key]}
                    skala="liga"
                    feld={alle.flatMap((t) => (t.ausrichtung ? [t.ausrichtung[a.key]] : []))}
                    feldName="allen Klubs"
                    tip={<>{a.name}-Anteil der Ausrichtung ({team.ausrichtung![a.key]} von 20)</>}
                  />
                </span>
              ))}
            </div>
          ) : null}

          {team.kern && team.kern.haupt.length > 0 ? (
            <div className="sm-steck-kern" data-testid="neues-spiel-steckbrief-kern">
              <span className="sm-steck-titel">Passende Spielertypen</span>
              {team.kern.haupt.map((k) => (
                <b key={k}>{k}</b>
              ))}
              {team.kern.zweit.map((k) => (
                <b key={k} className="sm-zweit">
                  auch {k}
                </b>
              ))}
            </div>
          ) : null}

          {v ? (
            <div className="sm-steck-vorstand" data-testid="neues-spiel-steckbrief-vorstand">
              <div className="sm-steck-titel">
                Das erwartet der Vorstand
                {wirdGerechnet ? <span className="sm-tag sm-a">wird neu gerechnet …</span> : null}
              </div>
              {v.ziel ? (
                <dl data-veraltet={wirdGerechnet || undefined}>
                  <dt>Rangziel</dt>
                  <dd data-testid="neues-spiel-steckbrief-rang">{v.ziel.rang}</dd>
                  <dt>Bereichsziel</dt>
                  <dd className={`sm-bereich-${v.ziel.bereichKey}`} data-testid="neues-spiel-steckbrief-bereich">
                    {v.ziel.bereich}
                  </dd>
                </dl>
              ) : (
                <p className="sm-leise">Die Saisonziele stehen nach dem Anlegen im Schritt „Vorstand“.</p>
              )}
              {ligaUngleich && v.ziel ? <p className="sm-meld sm-a">Ligen ungleich groß: die Ziele gelten für die Zuteilung nach Startbudget.</p> : null}
              <div className="sm-steck-typ">
                <OptimizedMediaImage key={v.charakter} className="sm-steck-portraet" src={`/portraits/vorstand/${PORTRAET[v.charakter]}.png`} alt="" fallbackLabel="V" loading="eager" />
                <div>
                  <strong>{v.charakterName}</strong>
                  <small>{v.charakterSatz}</small>
                  <small className="sm-t">
                    Ambition <b>{zahl(v.ambition)}</b> · Finanzwert <b>{zahl(v.finanzwert)}</b> <span className="sm-leise">(von 10)</span>
                  </small>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="sm-leise sm-pad">{alle.length === 0 ? "Die Klubs werden geladen …" : "Noch kein Klub gewählt. Maus über einen Klub halten oder antippen."}</p>
      )}
    </section>
  );
}
