"use client";

import { Fragment } from "react";

import { NamenLink } from "@/components/foundation/broadcast";
import type { Player } from "@/lib/data/olyDataTypes";
import { teileNachSpielerNamen } from "@/lib/foundation/spieler-namen-im-text";

/** Meldungstext, in dem jeder Spielername zum Profil führt (Kopf und Text jeder Meldung, eine Stelle für alle). */
export default function SpielerNamenText({
  text,
  spieler,
  alle,
  onOpenPlayer,
}: {
  text: string;
  /** Der Spieler der Meldung; geht bei gleichem Namen vor. */
  spieler: Player | null;
  alle: readonly Player[];
  onOpenPlayer?: (playerId: string) => void;
}) {
  if (!onOpenPlayer) return <>{text}</>;
  return (
    <>
      {teileNachSpielerNamen(text, spieler ? [spieler, ...alle] : alle).map((teil, index) =>
        teil.spielerId ? (
          <NamenLink key={index} onOpen={() => onOpenPlayer(teil.spielerId!)} titel={`${teil.text} · Spielerprofil öffnen`} testId="postfach-text-spieler-name">
            {teil.text}
          </NamenLink>
        ) : (
          <Fragment key={index}>{teil.text}</Fragment>
        ),
      )}
    </>
  );
}
