import type { ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import "./broadcast.css";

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
          <OptimizedMediaImage src={wappen} alt={wappenAlt ?? ""} className="bc-reiterzeile__bild" loading="eager" />
        </div>
      ) : null}
      <div className="bc-reiterzeile__reiter" role="tablist">
        {children}
      </div>
    </header>
  );
}
