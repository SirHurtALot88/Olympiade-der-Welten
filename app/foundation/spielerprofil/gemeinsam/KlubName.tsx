"use client";

import { createContext, useContext } from "react";

import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";

/** Sprung zum Klub: die Profilseite stellt ihn bereit, jede Namenszeile nutzt ihn. */
export const KlubSprung = createContext<((teamId: string) => void) | null>(null);

/** Klubname als Link; ohne Sprungziel (vertragslos, Ausland, außerhalb der Seite) nur Text. */
export function KlubName({ teamId, name }: { teamId: string | null | undefined; name: string }) {
  const oeffne = useContext(KlubSprung);
  if (!oeffne || !teamId || istAuslandKlubId(teamId)) return <>{name}</>;
  return (
    <button type="button" className="spr-klub" title="Zum Klub" data-testid="spielerprofil-klub" onClick={() => oeffne(teamId)}>
      {name}
    </button>
  );
}
