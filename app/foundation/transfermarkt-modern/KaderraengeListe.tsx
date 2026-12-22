"use client";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stufeAusAnteil, stufenKlasse } from "@/lib/foundation/stufen-farbe";

import { rangText } from "./tm-format";

/** Farbe je Disziplingruppe (POW, SPE, MEN, SOC). */
const GRUPPEN_FARBE: Record<string, string> = {
  power: "var(--bereich-pow)",
  speed: "var(--bereich-spe)",
  mental: "var(--bereich-men)",
  social: "var(--bereich-soc)",
};

type Wirkung = { disziplinId: string; vorher: number; nachherBest: number; nachherSchlecht: number };

/** „Kaderränge, wenn er geht“: größte Verluste zuerst, Plätze in der Stufenfarbe (1 = bester), Disziplin in der Farbe ihrer Gruppe. */
export default function KaderraengeListe(props: {
  gameState: Pick<GameState, "disciplines"> | null | undefined;
  wirkungen: readonly Wirkung[];
  namen?: Record<string, string>;
  /** Teams im Vergleich (für die Farbe eines Platzes). */
  teams: number;
  testId?: string;
}) {
  const disziplinen = new Map((props.gameState?.disciplines ?? []).map((d) => [d.id, d] as const));
  const farbe = (rang: number) => stufenKlasse(stufeAusAnteil(props.teams > 0 ? Math.max(0, rang - 1) / props.teams : 0));
  const zeilen = props.wirkungen
    .filter((w) => w.nachherBest !== w.vorher)
    .sort((a, b) => b.nachherBest - b.vorher - (a.nachherBest - a.vorher) || a.vorher - b.vorher)
    .slice(0, 8);
  return (
    <div className="rw" data-testid={props.testId}>
      {zeilen.map((w) => (
        <div key={w.disziplinId} title={`Platz deines Kaders unter ${props.teams} Teams (1 = bester), mit und ohne diesen Spieler.`}>
          <span style={{ color: GRUPPEN_FARBE[disziplinen.get(w.disziplinId)?.category ?? ""] }}>{props.namen?.[w.disziplinId] ?? disziplinen.get(w.disziplinId)?.name ?? w.disziplinId}</span>
          <b className="t"><i className={farbe(w.vorher)}>{w.vorher}.</i> → <i className={farbe(w.nachherBest)}>{rangText(w.nachherBest, w.nachherSchlecht)}</i></b>
        </div>
      ))}
      {zeilen.length === 0 ? <div style={{ gridColumn: "1 / -1" }}><span>Kein Rang ändert sich.</span></div> : null}
    </div>
  );
}
