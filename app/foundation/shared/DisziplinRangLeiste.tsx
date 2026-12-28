"use client";

/**
 * LEISTE MIT ALLEN 20 DISZIPLINEN (27.12.): Rang des Kaders je Disziplin, gruppiert nach den vier Bereichen. Auf der eigenen Kaderseite
 * ein Rang je Disziplin; auf der Seite eines fremden Teams unser Rang neben dem des Gegners („wir ▶ sie“, Pfeil zeigt zum Besseren).
 * Nur Anzeige: die Ränge kommen fertig aus der Rangmaschine (`buildTeamDisciplineRankRowsFromGameState`). Heutige Disziplinen sind gerahmt.
 */
import type { CSSProperties, ReactNode } from "react";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import type { TeamAchse } from "@/lib/foundation/team-seite-modell";

import "./disziplin-rang-leiste.css";

const BEREICHE: ReadonlyArray<{ id: TeamAchse; name: string }> = [
  { id: "pow", name: "POW · Power" },
  { id: "spe", name: "SPE · Speed" },
  { id: "men", name: "MEN · Mental" },
  { id: "soc", name: "SOC · Social" },
];

export type LeistenZeile = {
  id: string;
  name: string;
  achse: TeamAchse;
  /** Rang des gezeigten Teams. */
  rang: number | null;
  /** Unser Rang im selben Feld; nur auf fremden Teams. */
  wir?: number | null;
  /** Zeile unter dem Rang, z. B. der beste Spieler. */
  unter?: ReactNode;
  /** Zusatz im Hover der Zelle. */
  hinweis?: string | null;
};

export default function DisziplinRangLeiste({
  titel,
  untertitel,
  untertitelHover,
  zeilen,
  heute,
  feldGroesse,
  feldName,
  duell = false,
  testId,
}: {
  titel: string;
  untertitel: string;
  untertitelHover: string;
  zeilen: readonly LeistenZeile[];
  /** Disziplinen des aktuellen Spieltags. */
  heute: ReadonlySet<string>;
  /** Wie viele Teams im Vergleichsfeld stehen. */
  feldGroesse: number;
  feldName: string;
  duell?: boolean;
  testId: string;
}) {
  // Rang 1 ist der beste: Vergleichsfeld sind die Plätze 1 bis Feldgröße, kleiner ist besser.
  const feld = Array.from({ length: feldGroesse }, (_, i) => i + 1);
  const kaestchen = (rang: number | null, wer: string) => (
    <WertKaestchen wert={rang} skala="liga" feld={feld} wenigerIstBesser feldName={feldName} text={`${rang ?? "—"}.`} tip={`${wer}: Rang ${rang ?? "—"} von ${feldGroesse} Teams`} />
  );
  return (
    <section className={`drl${duell ? " drl--duell" : ""}`} aria-label={titel} data-testid={testId}>
      <div className="drl-tt">
        <h2>{titel}</h2>
        <SkalaSchild skala="liga" name={feldName} />
        <small title={untertitelHover}>{untertitel}</small>
      </div>
      {BEREICHE.map((b) => {
        const gruppe = zeilen.filter((z) => z.achse === b.id);
        if (gruppe.length === 0) return null;
        return (
          <div key={b.id} className="drl-g" style={{ "--c": `var(--bereich-${b.id})`, gridTemplateColumns: `repeat(${gruppe.length}, minmax(0, 1fr))` } as CSSProperties} title={b.name}>
            {gruppe.map((z) => {
              const icon = getDisciplineIconSrc(z.id, z.name);
              const vorn = duell && z.wir != null && z.rang != null && z.wir < z.rang;
              const ist = heute.has(z.id);
              return (
                <div key={z.id} className={`drl-c${ist ? " is-heute" : ""}`} title={[z.name, ist ? "heute am Spieltag" : null, z.hinweis].filter(Boolean).join(" · ")} data-testid="ue-disziplin">
                  {icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={icon} alt="" width={22} height={22} loading="lazy" />
                  ) : null}
                  <small className="drl-n">{z.name}</small>
                  <span className="drl-r">
                    {duell ? (
                      <>
                        {kaestchen(z.wir ?? null, "Wir")}
                        <i className={vorn ? "wir" : undefined} aria-hidden="true">{z.wir == null || z.rang == null || z.wir === z.rang ? "=" : vorn ? "◀" : "▶"}</i>
                        {kaestchen(z.rang, "Sie")}
                      </>
                    ) : (
                      kaestchen(z.rang, "Rang")
                    )}
                  </span>
                  {z.unter ? <small className="drl-u">{z.unter}</small> : null}
                </div>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
