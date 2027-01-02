"use client";

import { createContext, useContext } from "react";

import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { TeamLink } from "@/components/foundation/broadcast";

/** Sprung zum Klub: die Profilseite stellt ihn bereit, jede Namenszeile nutzt ihn. */
export const KlubSprung = createContext<((teamId: string) => void) | null>(null);

/** Klubname als Link; außerhalb der Seite und bei Auslandsklubs über die Shell (`TeamLink`), ohne Klub nur Text. */
export function KlubName({ teamId, name }: { teamId: string | null | undefined; name: string }) {
  const oeffne = useContext(KlubSprung);
  if (!teamId) return <>{name}</>;
  if (!oeffne || istAuslandKlubId(teamId)) return <TeamLink id={teamId} als="span">{name}</TeamLink>;
  return (
    <button type="button" className="spr-klub" title="Zum Klub" data-testid="spielerprofil-klub" onClick={() => oeffne(teamId)}>
      {name}
    </button>
  );
}
