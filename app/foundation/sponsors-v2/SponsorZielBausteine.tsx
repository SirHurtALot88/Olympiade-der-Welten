"use client";

/**
 * SPONSORZIEL AUF EINEN BLICK (24.12.): Zielsatz mit Zahl, die Stufen mit echten Betraegen und das „i“ mit den Erklaerungen (Erklaertexte nur im Hover).
 * Alle Zahlen kommen aus `SterneZielStand` (dieselbe Rechnung wie die Buchung).
 */
import type { ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast";
import { zahlDe } from "@/lib/sponsors/sponsor-seite-modell";
import { STAFFEL_HINWEIS, type SterneZielStand } from "@/lib/sponsors/sponsor-sterne-ziele";

/** POW / SPE / MEN / SOC immer in der Klassenfarbe. */
export function mitFarbwort(text: string): ReactNode {
  return text.split(/\b(POW|SPE|MEN|SOC)\b/).map((teil, i) =>
    i % 2 === 1 ? (
      <b key={i} className={`st-farbwort ${teil.toLowerCase()}`}>
        {teil}
      </b>
    ) : (
      teil
    ),
  );
}

export function ZielInfo({ titel, absaetze }: { titel: string; absaetze: Array<string | null | undefined> }) {
  return (
    <HoverKarte<HTMLButtonElement>
      ausrichtung="mitte"
      klasse="st-info-karte"
      inhalt={
        <>
          <div className="bc-hk__kopf">{titel}</div>
          {absaetze.filter((a): a is string => Boolean(a)).map((a) => (
            <p key={a}>{a}</p>
          ))}
        </>
      }
    >
      {(p) => (
        <button type="button" {...p} className="st-info" aria-label={`Erklärung: ${titel}`} data-testid="st-info">
          i
        </button>
      )}
    </HoverKarte>
  );
}

export function zielInfoAbsaetze(z: SterneZielStand, warum?: string | null): Array<string | null> {
  return [z.hinweis, STAFFEL_HINWEIS, warum ?? null];
}

/** Die Stufen: beste oben; die Stufe, auf der man heute steht, ist markiert. */
export function ZielLeiterListe({ z, quer }: { z: SterneZielStand; quer?: boolean }) {
  const l = z.leiter;
  if (!l) return null;
  const erreicht = (wert: number) => (z.kleinerBesser ? z.stand <= wert : z.stand >= wert);
  const hier = z.kaderOffen ? -1 : l.stufen.findIndex((s) => erreicht(s.wert));
  return (
    <ol className={`st-leiter${quer ? " quer" : ""}`} data-testid="st-leiter">
      {l.stufen.map((s, i) => (
        <li key={s.wert} className={`${i === 0 ? "voll" : ""}${i === hier ? " du" : ""}`.trim() || undefined}>
          <span>
            {s.text}
            {i === hier ? <em>du</em> : null}
          </span>
          <i aria-hidden="true">
            <u style={{ width: `${Math.round((s.betrag / Math.max(0.1, z.zielMax)) * 100)}%` }} />
          </i>
          <b className="bc-t">+{zahlDe(s.betrag, 1)} C</b>
        </li>
      ))}
      <li className={`nichts${!z.kaderOffen && hier < 0 && z.erfuellung <= 0 ? " du" : ""}`}>
        <span>
          nichts {l.nichts.text}
          {!z.kaderOffen && hier < 0 && z.erfuellung <= 0 ? <em>du</em> : null}
        </span>
        <i aria-hidden="true" />
        <b className="bc-t">0 C</b>
      </li>
    </ol>
  );
}
