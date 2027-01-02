"use client";

/**
 * REITER DER TAKTIK (Chris, 02.01.): „Taktik“ und „Form-Bilanz“ stehen in der Kopfzeile der jeweiligen Ansicht, an derselben Stelle,
 * nicht mehr in einer eigenen Unterreiter-Zeile. Die Einsatzliste trägt sie in ihrem Kopf, die Form-Bilanz in ihrer Reiter-Zeile.
 */
import { createContext, type ReactNode } from "react";

import { BcIcon, BcReiter, type BcIconName } from "@/components/foundation/broadcast";
import { TAKTIK_REITER } from "@/lib/foundation/suche-ziele";

/** Der Weg zurück von der Form-Bilanz zur Einsatzliste; die Einsatzliste stellt ihn bereit. */
export const TaktikWechselKontext = createContext<(() => void) | null>(null);

const SYMBOL: Record<string, BcIconName> = { lineup: "team", formBilanz: "balken" };

export function TaktikReiter({ aktiv, onWahl, note }: { aktiv: "lineup" | "formBilanz"; onWahl: (id: "lineup" | "formBilanz") => void; /** Zweite Zeile am Reiter „Taktik“ (Spieltag, Gegner). */ note?: ReactNode }) {
  return (
    <>
      {TAKTIK_REITER.map((r) => (
        <BcReiter
          key={r.id}
          testId={`taktik-reiter-${r.id}`}
          aktiv={aktiv === r.id}
          onClick={() => onWahl(r.id === "formBilanz" ? "formBilanz" : "lineup")}
          titel={r.label}
          symbol={<BcIcon name={SYMBOL[r.id] ?? "liste"} />}
          wertNote={r.id === "lineup" ? note : undefined}
        />
      ))}
    </>
  );
}
