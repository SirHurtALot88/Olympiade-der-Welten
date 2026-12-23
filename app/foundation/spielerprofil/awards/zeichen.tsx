"use client";

import type { AwardArt } from "@/lib/foundation/spielerprofil-awards-modell";
import { MedailleZeichen } from "../start/Zeichen";

/** Zeichen der Tabelle (Mockup 22.12.): Medaille = Platz 1 bis 3, Stern = All-Star-Team, Krone und Pokal = Sieger. */
const FARBE = { 1: "#f2c94c", 2: "#c9d3df", 3: "#d08a4e" } as const;
const STUFE = { 1: "gold", 2: "silber", 3: "bronze" } as const;
const NAME = { 1: "Gold", 2: "Silber", 3: "Bronze" } as const;

export function SternZeichen({ stufe = 1 }: { stufe?: 1 | 2 | 3 }) {
  return (
    <svg className="sps-sym" viewBox="0 0 24 24" role="img" aria-label={`All-Star ${NAME[stufe]}`} fill={FARBE[stufe]}>
      <path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.4-6 3.4 1.3-6.7-5-4.6 6.8-.8z" />
    </svg>
  );
}

export function KroneZeichen() {
  return (
    <svg className="sps-sym" viewBox="0 0 24 24" role="img" aria-label="Krone" fill={FARBE[1]}>
      <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" />
    </svg>
  );
}

export function PokalZeichen() {
  return (
    <svg className="sps-sym" viewBox="0 0 24 24" role="img" aria-label="Pokal" fill={FARBE[1]}>
      <path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.4A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1A5 5 0 0 1 8.4 12H8a4 4 0 0 1-4-4V5h3zm0 4H6v1a2 2 0 0 0 1.2 1.8zm10 0v2.8A2 2 0 0 0 18 8V7z" />
    </svg>
  );
}

export function AwardSymbol({ art, stufe }: { art: AwardArt; stufe: 1 | 2 | 3 }) {
  if (art === "stern") return <SternZeichen stufe={stufe} />;
  if (art === "krone") return <KroneZeichen />;
  if (art === "pokal") return <PokalZeichen />;
  return <MedailleZeichen stufe={STUFE[stufe]} />;
}

/** Gold · Silber · Bronze als drei Punkte mit Zahl; ohne eine einzige Medaille nichts. */
export function MedaillenZahlen({ gold, silber, bronze }: { gold: number; silber: number; bronze: number }) {
  if (gold + silber + bronze === 0) return <span className="spa-nix">–</span>;
  return (
    <span className="spa-mz">
      {([["gold", gold], ["silber", silber], ["bronze", bronze]] as const).map(([art, n]) => (
        <span key={art} className={n ? undefined : "is-leer"}>
          <i className={`is-${art}`} />
          {n}
        </span>
      ))}
    </span>
  );
}
