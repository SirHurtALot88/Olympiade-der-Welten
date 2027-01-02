"use client";

/**
 * KADERRÄNGE IM VERHANDLUNGSTISCH (Chris, 24.12.: „rechts wo kaderränge sind, könntest du gut alle 20 doch einfach sauber hin machen“):
 * alle Disziplinen in vier Spalten (Kraft, Tempo, Kopf, Auftritt), Rang vorher → nachher. Spaltenkopf in Kennfarbe, beide Ränge in den
 * Stufenfarben nach Platz in der Liga (Chris, 02.01.: „ranks auch in unseren farben“), dazu ein kleiner Pfeil für besser/schlechter.
 */
import { rangStufe } from "@/app/foundation/draft-modern/draft-liga";
import { stufenKlasse } from "@/lib/foundation/stufen-farbe";
import { ACHSEN_REIHENFOLGE, achseDerDisziplin, DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import type { RangWirkung } from "@/lib/market/transfermarkt-kaderstaerke";
import type { MarktAchse } from "@/lib/market/transfermarkt-sicht";

import { rangText } from "./tm-format";

const SPALTE: Record<MarktAchse, string> = { pow: "Kraft", spe: "Tempo", men: "Kopf", soc: "Auftritt" };

/** Besser, schlechter oder gleich; bei einer Spanne (Nebel) zählt, was sicher nicht schlechter wird. */
export function rangRichtung(w: Pick<RangWirkung, "vorher" | "nachherBest" | "nachherSchlecht">): "plus" | "minus" | "null" {
  if (w.nachherBest < w.vorher && w.nachherSchlecht <= w.vorher) return "plus";
  if (w.nachherSchlecht > w.vorher && w.nachherBest >= w.vorher) return "minus";
  return "null";
}

export default function KaderraengeAlle({ wirkungen, namen, testId }: { wirkungen: readonly RangWirkung[]; namen: Record<string, string>; testId?: string }) {
  const reihe = new Map(DISZIPLINEN_GEORDNET.map((d, i) => [d as string, i] as const));
  return (
    <div className="kr4" data-testid={testId}>
      {ACHSEN_REIHENFOLGE.map((achse) => (
        <div key={achse} className={`kr4-sp ${achse}`}>
          <em>{SPALTE[achse]}</em>
          {wirkungen
            .filter((w) => achseDerDisziplin(w.disziplinId) === achse)
            .sort((a, b) => (reihe.get(a.disziplinId) ?? 0) - (reihe.get(b.disziplinId) ?? 0))
            .map((w) => {
              const name = namen[w.disziplinId] ?? w.disziplinId;
              const richtung = rangRichtung(w);
              const nachher = rangText(w.nachherBest, w.nachherSchlecht);
              const farbe = (rang: number) => (w.ligaGroesse ? stufenKlasse(rangStufe(rang, w.ligaGroesse)) : "");
              const nachherFarbe = farbe(w.nachherSchlecht);
              return (
                <div key={w.disziplinId} title={`${name}: Platz deines Kaders in der Liga (1 = bester), vorher ${w.vorher}., nachher ${nachher}`}>
                  <span>{name}</span>
                  <b className="t">
                    <s className={farbe(w.vorher)}>{w.vorher}.</s> → <i className={nachherFarbe || richtung}>{nachher}</i>
                    {richtung === "null" ? null : <i className={`kr4-pfeil ${richtung}`} aria-label={richtung === "plus" ? "besser" : "schlechter"}>{richtung === "plus" ? "▲" : "▼"}</i>}
                  </b>
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}
