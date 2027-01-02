"use client";

/** Die Zellen der Scout-Mappe: Stärke-Balken, Bereichswert in Wertefarbe, Geld. Alle zeigen nur die Spanne, die der Scout kennt. */
import { fertigesKaestchen } from "@/lib/foundation/stufen-farbe";
import type { ScoutPlanWert } from "@/lib/scouting/scout-plan-ansicht";

import { spanneText } from "./Werte";

/** Große Beträge ohne Nachkommastelle, kleine mit einer (sonst fiele eine Spanne auf „1–1“ zusammen). */
export const geldText = (w: { von: number; bis: number; exakt: boolean }): string => spanneText(w, w.von >= 10 ? 0 : 1);

export function AchsenWert({ wert }: { wert: ScoutPlanWert }) {
  if (!wert) return <span className="sp-frage">?</span>;
  return (
    <span className="sp-ax">
      <span className={fertigesKaestchen(wert.klasse, !wert.exakt)}>{spanneText(wert)}</span>
    </span>
  );
}

/** Grün, was er heute kann (Spanne der Stärke), gestreift bis zum oberen Ende seines Potenzials. Skala 0 bis 100. */
export function StaerkeBalken({ staerke, potenzial }: { staerke: ScoutPlanWert; potenzial: ScoutPlanWert }) {
  const p = (x: number) => Math.max(0, Math.min(100, x));
  const von = staerke ? p(staerke.von) : 0;
  const bis = staerke ? Math.max(p(staerke.bis), von + 2) : 0;
  const decke = staerke && potenzial ? Math.max(p(potenzial.bis), bis) : bis;
  return (
    <span className="sp-sta">
      <i aria-hidden="true">
        {staerke ? <u className="heute" style={{ left: `${von}%`, width: `${bis - von}%` }} /> : null}
        {decke > bis ? <u className="noch" style={{ left: `${bis}%`, width: `${decke - bis}%` }} /> : null}
      </i>
      <small>
        <b>{staerke ? spanneText(staerke) : "?"}</b> bis {potenzial ? spanneText(potenzial) : "?"}
      </small>
    </span>
  );
}
