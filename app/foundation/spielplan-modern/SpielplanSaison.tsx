"use client";

/**
 * Ansicht SAISON (Mockup 17.12., `public/mockups/spielplan-neu-17-12.html`): jede Information genau einmal.
 *   links   DEIN WEG              alle Spieltage, ist zugleich die Navigation (SpielplanWeg)
 *   oben    DEIN SPIEL            die Paarung des Blick-Teams, gross, mit Rang und Schluesselspielern (SpielplanSpiel)
 *   unten   DIE ANDEREN SPIELE    die uebrigen Paarungen der Liga (SpielplanAndere)
 *   rechts  DIE LAGE              was auf dem Spiel steht bzw. Gruppen und Tabelle (SpielplanLage)
 * Alles liest das Spielplan-Modell (gezeigt = gebucht); die Prognose rechnet `lib/foundation/spielplan-prognose.ts`. Reine Anzeige, keine Wertung.
 */
import { useMemo } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { fensterUmTeam, prognoseEnde, stakeFuerTag, tabelleHeute, tabelleNach } from "@/lib/foundation/spielplan-prognose";

import SpielplanAndere from "./SpielplanAndere";
import SpielplanLage from "./SpielplanLage";
import SpielplanSpiel from "./SpielplanSpiel";
import SpielplanWeg from "./SpielplanWeg";
import type { SpKontext } from "./spielplan-teile";

export default function SpielplanSaison({ ctx, gameState }: { ctx: SpKontext; gameState: GameState }) {
  const { modell, liga, blickId } = ctx;
  const tag = modell.tage[ctx.st - 1] ?? modell.tage[0];
  const prognose = useMemo(() => prognoseEnde(modell, liga), [modell, liga]);
  const stake = useMemo(() => (tag && !tag.gewertet ? stakeFuerTag(modell, liga, blickId, tag.nr) : []), [modell, liga, blickId, tag]);
  const nach = useMemo(() => (tag?.gewertet ? tabelleNach(modell, liga, tag.nr) : null), [modell, liga, tag]);
  const fenster = useMemo(() => fensterUmTeam(nach ?? tabelleHeute(modell, liga), blickId), [nach, modell, liga, blickId]);
  const nahIds = useMemo(() => new Set(fenster.map((z) => z.team.teamId)), [fenster]);
  if (!tag) return null;
  return (
    <div className="spl-saison" data-testid="spielplan-saison">
      <SpielplanWeg ctx={ctx} prognose={prognose} />
      <SpielplanSpiel ctx={ctx} tag={tag} gameState={gameState} nach={nach} />
      <SpielplanAndere ctx={ctx} tag={tag} nahIds={nahIds} />
      <SpielplanLage ctx={ctx} tag={tag} stake={stake} fenster={fenster} ende={prognose.ende} />
    </div>
  );
}
