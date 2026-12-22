"use client";

/** Das kleine Disziplin-Netz aus dem Spielerprofil (acht Ecken, farbiger Rand je Bereich), ohne Klick und Hover. Verdeckt: Band statt Linie. */
import { eckenPunkt, netzPunkte, randStuecke, type Punkt } from "@/lib/foundation/disziplin-netz-modell";
import type { AbschlussEcke } from "@/lib/market/abschluss-profil";

const BREITE = 250;
const HOEHE = 176;
const MITTE: Punkt = [BREITE / 2, HOEHE / 2];
const RADIUS = 60;

export default function AbschlussNetz({ ecken, name }: { ecken: AbschlussEcke[]; name: string }) {
  const verdeckt = ecken.some((e) => e.wert != null && e.wert.bis > e.wert.von);
  const pfad = (werte: number[]) => `M${netzPunkte(werte, RADIUS, MITTE).split(" ").join("L")}Z`;
  return (
    <svg className="abk-netz" viewBox={`0 0 ${BREITE} ${HOEHE}`} role="img" aria-label={`Disziplin-Netz mit acht Ecken für ${name}`} data-testid="abschluss-netz">
      {[25, 50, 75, 100].map((r) => (
        <polygon key={r} points={netzPunkte(Array(8).fill(r), RADIUS, MITTE)} className="abk-netz__ring" strokeOpacity={r === 100 ? 0.75 : 0.25} />
      ))}
      {ecken.map((e, i) => {
        const p = eckenPunkt(i, RADIUS, MITTE);
        return <line key={e.id} x1={MITTE[0]} y1={MITTE[1]} x2={p[0]} y2={p[1]} className="abk-netz__achse" />;
      })}
      {ecken.map((e, i) =>
        randStuecke(i, e.achsen.length, RADIUS + 5, MITTE).map((s, j) => (
          <polyline key={`${e.id}-${j}`} points={s.punkte} className="abk-netz__rand" style={{ stroke: `var(--bereich-${e.achsen[j]})` }} />
        )),
      )}
      {verdeckt ? (
        // Unbekannte Ecke: das Band reicht über die ganze Länge, nie auf null gezogen.
        <path d={`${pfad(ecken.map((e) => e.wert?.bis ?? 100))} ${pfad(ecken.map((e) => e.wert?.von ?? 0))}`} className="abk-netz__band" fillRule="evenodd" />
      ) : (
        <polygon points={netzPunkte(ecken.map((e) => e.wert?.von), RADIUS, MITTE)} className="abk-netz__linie" />
      )}
      {ecken.map((e, i) => {
        const p = eckenPunkt(i, RADIUS + 14, MITTE);
        const anker = i === 0 || i === 4 ? "middle" : i < 4 ? "start" : "end";
        return (
          <text key={e.id} x={p[0]} y={p[1] + (i === 0 ? 0 : i === 4 ? 9 : 5)} textAnchor={anker} className="abk-netz__name">
            {e.name}
          </text>
        );
      })}
    </svg>
  );
}
