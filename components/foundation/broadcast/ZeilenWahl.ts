"use client";

import { useCallback, useState } from "react";

/**
 * ZEILEN-WAHL (Chris, 21.12.): Klick in eine Listenzeile wählt nur die Zeile (kein Profil), das Profil öffnet der Klick auf den Namen
 * (`NamenLink`). Ein Baustein für alle Listen:
 *
 *   const wahl = useZeilenWahl();
 *   <tr {...wahl.zeile(id)}> … <NamenLink onOpen={…}>{name}</NamenLink> … </tr>
 *
 * `zeile(id, extraKlasse?)` liefert className (samt Zusatz), onClick und aria-selected; Klick auf die gewählte Zeile hebt die Wahl nicht auf. Reine Anzeige.
 */
export function useZeilenWahl(startWahl: string | null = null) {
  const [gewaehlt, setGewaehlt] = useState<string | null>(startWahl);
  const zeile = useCallback(
    (id: string, extra?: string) => ({
      className: `${extra ? `${extra} ` : ""}bc-zeile-wahl${gewaehlt === id ? " is-gewaehlt" : ""}`,
      onClick: () => setGewaehlt(id),
      "aria-selected": gewaehlt === id,
    }),
    [gewaehlt],
  );
  return { gewaehlt, setGewaehlt, zeile };
}
