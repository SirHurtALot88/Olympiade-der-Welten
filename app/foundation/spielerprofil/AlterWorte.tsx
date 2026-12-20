import "./alter-worte.css";
import type { AlterWort, AlterWorte } from "@/lib/alter/alter-anzeige";

/**
 * ALTER-WOERTER (19.12., Scheibe A1; Konzept /mnt/project-files/alter/konzept.md Abschnitt 9): Verlaufs- und Risiko-Wort zum Alter mit Hover in
 * einfachen Worten. Gezeigt wird nur, was `alterWorteFuer` freigibt (eigener Spieler oder voll gescoutet); sonst rendert die Komponente nichts.
 * Farbregel (docs/regeln/farbkonzept.md Abschnitt 1): die Richtung steht im Pfeil (▲ gut, ▼ schlecht, • neutral), nie als Kaestchen-Fuellung.
 */
const PFEIL: Record<AlterWort["ton"], string> = { gut: "▲", warn: "▼", neutral: "•" };

export function AlterWortChip({ wort, testId }: { wort: AlterWort; testId?: string }) {
  return (
    <span className={`spr-alterwort is-${wort.ton}`} title={wort.hover} data-testid={testId}>
      <i aria-hidden="true">{PFEIL[wort.ton]}</i>
      {wort.wort}
    </span>
  );
}

export function AlterWorteChips({ worte, praefix = "spielerprofil" }: { worte: AlterWorte; praefix?: string }) {
  if (!worte.verlauf && !worte.risiko) return null;
  return (
    <span className="spr-alterworte" data-testid={`${praefix}-alterworte`} data-stufe={worte.stufe}>
      {worte.verlauf ? <AlterWortChip wort={worte.verlauf} testId={`${praefix}-alter-verlauf`} /> : null}
      {worte.risiko ? <AlterWortChip wort={worte.risiko} testId={`${praefix}-alter-risiko`} /> : null}
    </span>
  );
}
