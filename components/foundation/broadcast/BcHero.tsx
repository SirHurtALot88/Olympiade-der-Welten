"use client";

import type { CSSProperties, ReactNode } from "react";

import { PassendText } from "@/components/foundation/PassendText";
import "./broadcast.css";
import { BcHeroKulisse } from "./BcHeroKulisse";
import { HoverKarte, type HoverKarteAusloeser } from "./HoverKarte";

/**
 * HERO-KOPF: Wappen, Dachzeile, Titel, Untertitel links; Reiter oder Kennzahl-Kacheln in der Mitte;
 * eine Hauptaktion rechts. Dahinter eine unscharfe Kulisse (Bild) oder, ohne Bild, ein Farbverlauf in
 * der Teamfarbe (`--nl-accent` der Shell, Rückfall Bernstein).
 */
export function BcHero({
  wappen,
  wappenAlt,
  dachzeile,
  titel,
  untertitel,
  kulisseUrl,
  mitte,
  rechts,
  className,
}: {
  wappen?: string | null;
  wappenAlt?: string;
  dachzeile?: ReactNode;
  titel?: ReactNode;
  untertitel?: ReactNode;
  kulisseUrl?: string | null;
  mitte?: ReactNode;
  rechts?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`bc-hero${className ? ` ${className}` : ""}`}>
      <BcHeroKulisse url={kulisseUrl} />
      <div className="bc-hero__kopf">
        <div className="bc-hero__crest">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {wappen ? <img src={wappen} alt={wappenAlt ?? ""} /> : null}
        </div>
        <div style={{ minWidth: 0 }}>
          {dachzeile ? <div className="bc-hero__dach">{dachzeile}</div> : null}
          {titel ? <h2 className="bc-hero__titel">{titel}</h2> : null}
          {untertitel ? <div className="bc-hero__sub">{untertitel}</div> : null}
        </div>
      </div>
      <div className="bc-hero__mitte" role={mitte ? "tablist" : undefined}>
        {mitte}
      </div>
      <div className="bc-hero__rechts">{rechts}</div>
    </header>
  );
}

/**
 * REITER-ZEILE (Chris, 02.01.: „dann sind KPI, logo, etc immer in den ersten beiden zeilen“): Wappen und Reiter in EINER Zeile
 * direkt unter der obersten Leiste. Die Reiter tragen die wichtigen Zahlen selbst (`wert`, `wertNote`), die Erklärung steht im
 * `hover` des Reiters. Eine Seite mit dieser Zeile braucht keine eigene Kennzahlen-Zeile und keinen Hero-Kopf.
 * Die Zeile ist so hoch wie die Kennzahlen der obersten Leiste (zwei Textzeilen: Name, Zahl). Zahlen ohne eigenen Reiter
 * stehen als `BcReiterKachel` (nicht anklickbar) in derselben Zeile:
 *
 *   <BcReiterZeile wappen={url}>
 *     <BcReiter aktiv={…} onClick={…} titel="Kasse" symbol={…} wert="2,9" wertNote="C heute" hover={…} />
 *     <BcReiterKachel titel="Fans" wert="12.025" />
 *   </BcReiterZeile>
 */
export function BcReiterZeile({ wappen, wappenAlt, children, className }: { wappen?: string | null; wappenAlt?: string; children: ReactNode; className?: string }) {
  return (
    <header className={`bc-reiterzeile${className ? ` ${className}` : ""}`} aria-label={wappenAlt}>
      {wappen ? (
        <div className="bc-reiterzeile__wappen">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={wappen} alt={wappenAlt ?? ""} />
        </div>
      ) : null}
      <div className="bc-reiterzeile__reiter" role="tablist">
        {children}
      </div>
    </header>
  );
}

/** Wichtige Zahl in der Reiter-Zeile, zu der es keinen Reiter gibt: gleiche Form, nicht anklickbar. */
export function BcReiterKachel({ titel, wert, wertNote, hover, testId }: { titel: ReactNode; wert: ReactNode; wertNote?: ReactNode; hover?: ReactNode; testId?: string }) {
  const kachel = (ausloeser?: HoverKarteAusloeser<HTMLDivElement>) => (
    <div {...ausloeser} className="bc-reiter is-kachel" data-testid={testId} tabIndex={hover ? 0 : undefined}>
      <span style={{ minWidth: 0 }}>
        <span className="bc-reiter__ti">{titel}</span>
      </span>
      <span className="bc-reiter__wert">
        <strong className="bc-t">{wert}</strong>
        {wertNote ? <span>{wertNote}</span> : null}
      </span>
    </div>
  );
  return hover ? (
    <HoverKarte<HTMLDivElement> inhalt={hover} ausrichtung="mitte">
      {(ausloeser) => kachel(ausloeser)}
    </HoverKarte>
  ) : (
    kachel()
  );
}

/** Ein schräger Reiter im Kopf (Disziplin, Bereich) mit Strichleiste und großer Zahl. */
export function BcReiter({
  aktiv,
  onClick,
  eyebrow,
  titel,
  symbol,
  strich,
  wert,
  wertNote,
  titelAttr,
  farbe,
  testId,
  hover,
}: {
  aktiv: boolean;
  onClick: () => void;
  /** Kleine Zeile über dem Namen; ohne sie zeigt der Reiter nur Symbol, Name und Zahl. */
  eyebrow?: ReactNode;
  titel: ReactNode;
  symbol?: ReactNode;
  /** Füllstand als Striche: "an" besetzt, "fe" Fehler, "leer" offen. */
  strich?: ReadonlyArray<"an" | "fe" | "leer">;
  wert?: ReactNode;
  wertNote?: ReactNode;
  titelAttr?: string;
  /** Kategorie-Farbe der Disziplin (Rand), z. B. Power rot, Speed grün, Mental blau, Social gelb. */
  farbe?: string;
  /** Stabiler Anker für Tutorial und Tests. */
  testId?: string;
  /** Hover-Karte mit Zahlen und Erklärung (`HoverKarte`-Muster); ersetzt dann den einfachen `titelAttr`-Text. */
  hover?: ReactNode;
}) {
  const knopf = (ausloeser?: HoverKarteAusloeser<HTMLButtonElement>) => (
    <button
      {...ausloeser}
      type="button"
      role="tab"
      data-testid={testId}
      aria-selected={aktiv}
      title={hover ? undefined : titelAttr}
      className={`bc-reiter${aktiv ? " is-an" : ""}${farbe ? " has-dk" : ""}`}
      style={farbe ? ({ "--dk": farbe } as CSSProperties) : undefined}
      onClick={onClick}
    >
      <span className="bc-reiter__ic">{symbol}</span>
      <span style={{ minWidth: 0 }}>
        {eyebrow ? <span className="bc-reiter__ey">{eyebrow}</span> : null}
        {typeof titel === "string" ? <PassendText className="bc-reiter__ti" mindest={0.6}>{titel}</PassendText> : <span className="bc-reiter__ti">{titel}</span>}
        {strich && strich.length > 0 ? (
          <span className="bc-reiter__strich" aria-hidden="true">
            {strich.map((art, index) => (
              <i key={index} className={art === "an" ? "is-an" : art === "fe" ? "is-fe" : undefined} />
            ))}
          </span>
        ) : null}
      </span>
      <span className="bc-reiter__wert">
        {wert != null ? <strong className="bc-t">{wert}</strong> : null}
        {wertNote ? <span>{wertNote}</span> : null}
      </span>
    </button>
  );
  return hover ? (
    <HoverKarte<HTMLButtonElement> inhalt={hover} ausrichtung="mitte">
      {(ausloeser) => knopf(ausloeser)}
    </HoverKarte>
  ) : (
    knopf()
  );
}
