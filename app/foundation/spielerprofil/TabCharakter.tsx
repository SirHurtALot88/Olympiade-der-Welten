"use client";

import { useState, type ReactNode } from "react";

import type { BeziehungenAnzeige } from "@/lib/beziehungen/beziehungen-anzeige";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { CharakterAnzeige } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import {
  PERSOENLICHKEITS_WERTE,
  PERSOENLICHKEITS_WERT_NAME,
  PERSOENLICHKEIT_AUFFAELLIG,
  type PersoenlichkeitsWert,
  type WertHerleitung,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { Tafel } from "./bausteine";
import { BeziehungenTafeln } from "./TabBeziehungen";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

/**
 * REITER „CHARAKTER“ der Spielerakte (Scheibe A, 16.12.; Konzept docs/design/persoenlichkeit-profil-16-12.md, Abschnitte 1, 2 und 5; Mockup
 * `public/mockups/persoenlichkeit-profil-16-12.html`). Er nimmt den Reiter „Beziehungen“ auf und zeigt alles, was das Verhalten des Spielers prägt:
 * links die neun Werte wie die Attribute (Skala 1 bis 100 mit Mitte 50, Zahl, Veränderung als +1/+2/−5), in der Mitte die Traits und darunter Freunde
 * und Rivalen, rechts die Sicht der anderen. KEINE Wirkungssätze (Chris 16.12.: „das erklärt sich ja dann eigentlich von selbst“).
 *
 * Zahlen nur bei Spielern des eigenen Teams. Der Hover (Maus über einer Zeile) zeigt, woher der Wert kommt (Traits, Klasse, Unterklassen,
 * Attribute, Gesinnung) und was sich verändert hat. Fremde Spieler zeigen verdeckte Zeilen, nie eine Zahl, nie eine Schätzzahl.
 * Die Veränderung (Prägung) gibt es im Spielstand noch nicht: die Spalte steht, bleibt aber leer („–“), nichts wird erfunden.
 */

const VORZEICHEN = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "±0");

const STUFEN_HINWEIS: Record<number, string> = {
  0: "Noch nicht gesichtet. Ein Scout findet zuerst den Begriff heraus.",
  1: "Beobachtet: der Begriff ist bekannt. Das Beiwort zeigt erst ein voll gescouteter Spieler.",
  2: "Voll gescoutet: Begriff und Beiwort sind bekannt.",
};

/** Schild mit Begriff und Beiwort im Kopf der Akte, auf jedem Reiter („Hitzkopf, laut“). */
export function CharakterSchild({ anzeige, kompakt = false }: { anzeige: CharakterAnzeige; kompakt?: boolean }) {
  const text = anzeige.begriff ? (anzeige.beiwort ? `${anzeige.begriff}, ${anzeige.beiwort}` : anzeige.begriff) : "Charakter unbekannt";
  const hinweis = STUFEN_HINWEIS[anzeige.stufe] ?? "Charakter";
  // Kompakt (Kopfband, wenig Platz): nur der Begriff steht im Schild, das Beiwort kommt im Hover, nichts wird mehr abgeschnitten.
  const titel = kompakt && anzeige.begriff && anzeige.beiwort ? `${text}. ${hinweis}` : hinweis;
  return (
    <span className={`spr-schild${anzeige.begriff ? "" : " is-unbekannt"}`} data-testid="spielerprofil-charakter-schild" title={titel}>
      {anzeige.begriff ? (
        <>
          <b>{anzeige.begriff}</b>
          {anzeige.beiwort && !kompakt ? <i>{anzeige.beiwort}</i> : null}
        </>
      ) : (
        text
      )}
    </span>
  );
}

type Tip = { x: number; y?: number; bottom?: number } | null;

/** Platz für den Hover: rechts neben der Zeile; in der unteren Schirmhälfte wächst er nach oben, damit er nie abgeschnitten wird. */
function tipPlatz(el: HTMLElement): NonNullable<Tip> {
  const r = el.getBoundingClientRect();
  const breite = 22 * parseFloat(getComputedStyle(el).fontSize || "16");
  const x = Math.max(8, Math.min(r.left + r.width * 0.42, window.innerWidth - breite - 12));
  return r.top > window.innerHeight / 2 ? { x, bottom: window.innerHeight - r.top + 6 } : { x, y: r.bottom - 6 };
}

function HerleitungsKarte({ k, wert, tip }: { k: PersoenlichkeitsWert; wert: WertHerleitung; tip: NonNullable<Tip> }) {
  const zeilen: Array<{ name: string; wert: number; extra?: ReactNode }> = [
    {
      name: "Wesenszüge",
      wert: wert.traits,
      extra: wert.traitBeitraege.length > 0 ? <small>{wert.traitBeitraege.slice(0, 4).map((b) => `${traitAnzeige(b.name)} ${VORZEICHEN(b.delta)}`).join(" · ")}</small> : null,
    },
    { name: "Klasse", wert: wert.klasse },
    { name: "Unterklassen", wert: wert.unterklassen },
    { name: "Attribute", wert: wert.attribute },
    { name: "Gesinnung", wert: wert.gesinnung },
  ].filter((z) => z.wert !== 0);
  return (
    <div className="spr-cha-tip" style={{ left: tip.x, top: tip.y, bottom: tip.bottom }} role="tooltip" data-testid={`charakter-tip-${k}`}>
      <h4>
        {PERSOENLICHKEITS_WERT_NAME[k]} <b className="spr-t">{wert.wert}</b>
      </h4>
      <div className="spr-gk">Woher der Wert kommt</div>
      <ul>
        <li>
          <span>Mitte</span>
          <b className="spr-t">{wert.basis}</b>
        </li>
        {zeilen.map((z) => (
          <li key={z.name}>
            <span>
              {z.name}
              {z.extra}
            </span>
            <b className={`spr-t ${z.wert > 0 ? "is-plus" : "is-minus"}`}>{VORZEICHEN(Math.round(z.wert * 10) / 10)}</b>
          </li>
        ))}
        {wert.basis + wert.traits + wert.klasse + wert.unterklassen + wert.attribute + wert.gesinnung !== wert.wert ? (
          <li>
            <span>Auf 1 bis 100 begrenzt</span>
            <b className="spr-t">{wert.wert}</b>
          </li>
        ) : null}
      </ul>
      <div className="spr-gk">Veränderung</div>
      <p>Bisher unverändert. Ein Wert bewegt sich höchstens 10 je Saison und 30 insgesamt.</p>
    </div>
  );
}

function WertZeile({ k, anzeige }: { k: PersoenlichkeitsWert; anzeige: CharakterAnzeige }) {
  const [tip, setTip] = useState<Tip>(null);
  const wert = anzeige.werte?.[k] ?? null;
  const herleitung = anzeige.herleitung?.[k] ?? null;
  const aenderungen = anzeige.veraenderung[k] ?? [];
  const summe = aenderungen.reduce((s, a) => s + a.delta, 0);
  const ton = wert == null ? "" : wert >= 50 + PERSOENLICHKEIT_AUFFAELLIG ? " is-hoch" : wert <= 50 - PERSOENLICHKEIT_AUFFAELLIG ? " is-niedrig" : "";
  return (
    <div
      className={`spr-cha-zeile${wert == null ? " is-verdeckt" : ""}`}
      data-testid={`charakter-wert-${k}`}
      tabIndex={wert == null ? undefined : 0}
      onMouseEnter={(e) => setTip(tipPlatz(e.currentTarget))}
      onMouseLeave={() => setTip(null)}
      onFocus={(e) => setTip(tipPlatz(e.currentTarget))}
      onBlur={() => setTip(null)}
    >
      <span className="spr-cha-name">{PERSOENLICHKEITS_WERT_NAME[k]}</span>
      <span className={`spr-cha-skala${ton}`} aria-hidden="true">
        {wert != null ? <i style={{ width: `${wert}%` }} /> : null}
        <u />
      </span>
      {wert != null ? (
        <>
          <b className="spr-cha-zahl spr-t">{wert}</b>
          <span className={`spr-cha-delta spr-t ${summe > 0 ? "is-plus" : summe < 0 ? "is-minus" : "is-stumm"}`} data-testid={`charakter-delta-${k}`}>
            {aenderungen.length > 0 ? VORZEICHEN(summe) : "–"}
          </span>
        </>
      ) : (
        <span className="spr-cha-nur">nur eigenes Team</span>
      )}
      {tip && herleitung ? <HerleitungsKarte k={k} wert={herleitung} tip={tip} /> : null}
    </div>
  );
}

export function TabCharakter({
  data,
  charakter,
  beziehungen,
  onOpenPlayer,
  geschichte = null,
}: {
  data: PlayerDetailDrawerData;
  charakter: CharakterAnzeige;
  beziehungen: BeziehungenAnzeige | null;
  onOpenPlayer?: (id: string) => void;
  /** Ab der zweiten Saison steht die Geschichte hier statt auf der Karriereseite. */
  geschichte?: string | null;
}) {
  const eigen = charakter.stufe === 3;
  const versteckt = data.hiddenPositiveTraitCount + data.hiddenNegativeTraitCount;
  return (
    <div className={`spr-tab spr-t-cha${geschichte ? " hat-geschichte" : ""}`} data-testid="spielerprofil-tab-charakter" data-stufe={charakter.stufe}>
      <Tafel
        titel="Charakter"
        klein={
          <span title={eigen ? `Mitte ist 50. Auffällig hoch ab ${50 + PERSOENLICHKEIT_AUFFAELLIG} (gelb), auffällig niedrig bis ${50 - PERSOENLICHKEIT_AUFFAELLIG} (blau). Maus über einen Wert zeigt, woher er kommt.` : `Die neun Zahlen sieht nur das Team, bei dem ${data.name} spielt. Scouting deckt höchstens Begriff und Beiwort auf.`}>
            {eigen ? "neun Werte von 1 bis 100" : "fremder Spieler"}
          </span>
        }
        testId="spielerprofil-charakter"
        koerperClass="spr-cha-koerper"
      >
        <div className="spr-cha-werte">
          {PERSOENLICHKEITS_WERTE.map((k) => (
            <WertZeile key={k} k={k} anzeige={charakter} />
          ))}
        </div>
      </Tafel>
      <Tafel titel="Wesenszüge" klein="prägen das Verhalten" testId="spielerprofil-charakter-traits" className="spr-cha-traits">
        <div className="spr-cha-chips">
          {data.traitsPositive.map((t) => (
            <span key={`p-${t}`} className="is-gut">
              {traitAnzeige(t)}
            </span>
          ))}
          {data.traitsNegative.map((t) => (
            <span key={`n-${t}`} className="is-neg">
              {traitAnzeige(t)}
            </span>
          ))}
          {versteckt > 0 ? (
            <span className="is-nebel" title="Nicht gescoutet">
              {versteckt} verdeckt
            </span>
          ) : null}
          {data.traitsPositive.length + data.traitsNegative.length + versteckt === 0 ? <span className="is-nebel">keine Wesenszüge</span> : null}
        </div>
        {data.subclasses.length > 0 ? (
          <>
            <div className="spr-gk">Unterklassen</div>
            <div className="spr-cha-chips">
              {data.subclasses.map((u) => (
                <span key={u} className="is-neutral">
                  {u}
                </span>
              ))}
            </div>
          </>
        ) : null}
      </Tafel>
      {geschichte ? (
        <Tafel titel="Geschichte" testId="spielerprofil-geschichte" className="spr-cha-story">
          <div className="spr-story">{geschichte}</div>
        </Tafel>
      ) : null}
      <BeziehungenTafeln name={data.name} anzeige={beziehungen} onOpenPlayer={onOpenPlayer} eingebettet />
    </div>
  );
}
