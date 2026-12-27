import { useEffect, useRef } from "react";

type Lage = {
  arenaOffen: boolean;
  /** Spielstand und Team; `null`, solange nichts geladen ist oder das Team einem anderen gehört. */
  schluessel: string | null;
  offen: boolean;
};

/**
 * Ansage schließen: wer die Arena öffnet, sieht das Spiel, ab da ist die Wahl zu.
 *
 * Geschlossen wird nur beim BETRETEN der Arena. „Weiter: Spieltag N“ wechselt den Spieltag, während die Arena noch
 * offen ist; der neue Spieltag bleibt dann frei, sonst wäre seine Ansage zu, bevor man sie je gesehen hat.
 * Ein anderer Schlüssel (Laden, Teamwechsel, anderer Spielstand) zählt neu als Betreten.
 */
export function pruefeAnsageSchluss(betreten: string | null, { arenaOffen, schluessel, offen }: Lage): { betreten: string | null; schliessen: boolean } {
  if (!arenaOffen) return { betreten: null, schliessen: false };
  if (!schluessel || betreten === schluessel) return { betreten, schliessen: false };
  return { betreten: schluessel, schliessen: offen };
}

export function useAnsageSchluss({ arenaOffen, schluessel, offen, schliesse }: Lage & { schliesse: () => void }) {
  const betreten = useRef<string | null>(null);
  useEffect(() => {
    const ergebnis = pruefeAnsageSchluss(betreten.current, { arenaOffen, schluessel, offen });
    betreten.current = ergebnis.betreten;
    if (ergebnis.schliessen) schliesse();
  }, [arenaOffen, schluessel, offen, schliesse]);
}
