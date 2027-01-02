"use client";

import type { ReactNode } from "react";

import { FoundationBandSlot } from "@/app/foundation/shell/foundation-band-slot";
import { KennzahlHover, KennzahlKachel, ListenKarte, type KennzahlKachelProps } from "@/components/foundation/broadcast/Kennzahl";
import { BcReiter, BcReiterKachel } from "@/components/foundation/broadcast";

/**
 * KENNZAHLEN DER SEITE in der zweiten Kopfzeile (Chris 21.12. abends): auf allen Teamseiten dieselbe Form, höchstens 5 Kacheln,
 * nur Zahlen, die es im Spiel schon gibt. Die Kacheln stehen genau unter denen der ersten Zeile (gleiche linke Kante, Breite und
 * Abstand, `components/foundation/broadcast/kennzahl.css`). Zeile 1 wird hier nicht wiederholt. Kachel und Hover sind die
 * offizielle `KennzahlKachel`; eigene Kacheln daneben sind nicht erlaubt.
 */
export type SeitenKachel = Omit<KennzahlKachelProps, "testId"> & { id: string; testId: string };

/** Eine Seite, die ihre Kacheln selbst rechnet (Depth Chart, Transfers …), bekommt von der Team-Seite diese Funktion. */
export type SeitenKopfZeile = (kacheln: ReadonlyArray<SeitenKachel>) => ReactNode;

export default function FoundationSeitenKennzahlen({
  kacheln,
  vorne,
  hinten,
  testId,
}: {
  kacheln: ReadonlyArray<SeitenKachel>;
  /** Linke Spalte unter dem Seitennamen (Team, Merken). */
  vorne?: ReactNode;
  /** Rechts neben den Kacheln (Reiter der Seite). */
  hinten?: ReactNode;
  testId: string;
}) {
  return (
    <FoundationBandSlot>
      <div className="bc fb-kz fb-kz--seite" data-testid={testId}>
        <div className="fb-sk-vorne">{vorne}</div>
        <div className="fb-sk-kacheln">
          {kacheln.slice(0, 5).map(({ id, ...rest }) => (
            <KennzahlKachel key={id} {...rest} />
          ))}
        </div>
        {hinten ? <div className="fb-sk-hinten">{hinten}</div> : null}
      </div>
    </FoundationBandSlot>
  );
}

/** Die Zahlen, die schon ein Reiter oder die erste Kopfzeile trägt und deshalb nicht noch einmal als Kästchen erscheinen. */
const SCHON_IM_KOPF = new Set(["spieler", "verletzt", "auslauf", "kapitaen", "platz"]);

/**
 * Kennzahlen einer Seite als Kästchen IN der Reiter-Zeile (Chris 02.01.: eine Zeile, Reiter mit Zahl). Führt eine Zahl irgendwohin
 * (`onKlick`), ist sie anklickbar, sonst ein reines Kästchen. Erklärung und Liste stehen im Hover.
 */
export function ReiterZahlen({ kacheln }: { kacheln: ReadonlyArray<SeitenKachel> }) {
  return (
    <>
      {kacheln
        .filter((k) => !SCHON_IM_KOPF.has(k.id))
        .slice(0, 3)
        .map((k) => {
          const hover = k.hover ?? (k.karte ? <ListenKarte karte={k.karte} /> : <KennzahlHover titel={k.label}><div className="bc-hk__text">{k.tipp ?? k.titel}</div></KennzahlHover>);
          return k.onKlick ? (
            <BcReiter key={k.id} testId={k.testId} aktiv={false} onClick={k.onKlick} titel={k.label} wert={k.gross} wertNote={k.klein} hover={hover} />
          ) : (
            <BcReiterKachel key={k.id} testId={k.testId} titel={k.label} wert={k.gross} wertNote={k.klein} hover={hover} />
          );
        })}
    </>
  );
}
