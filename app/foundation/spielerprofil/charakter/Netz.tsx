"use client";

import { PERSOENLICHKEITS_WERTE, PERSOENLICHKEITS_WERT_NAME, type PersoenlichkeitsWert } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { Hv, type HoverInhalt } from "./teile";

/** NETZ DER NEUN WERTE. Eigene: Zahlen, Kader gestrichelt. Fremde: nur die vom Begriff gesicherten Achsen als Wort, sonst „?“. */
const B = 320;
const H = 250;
const CX = 160;
const CY = 134;
const R = 88;

const punkt = (i: number, v: number): [number, number] => {
  const a = ((-90 + i * 40) * Math.PI) / 180;
  return [CX + (Math.cos(a) * R * v) / 100, CY + (Math.sin(a) * R * v) / 100];
};
const vieleck = (werte: number[]) => werte.map((v, i) => punkt(i, v).map((x) => x.toFixed(1)).join(",")).join(" ");

/** Wie weit die Flaeche beim fremden Spieler je Wort reicht. */
const BAND: Readonly<Record<string, number>> = { hoch: 82, "eher hoch": 66, niedrig: 18, "eher niedrig": 34 };

export type NetzAchse = {
  key: PersoenlichkeitsWert;
  /** Zahl (eigener Spieler) oder `null`. */
  zahl: number | null;
  /** Wort fuer gesicherte Achsen beim fremden Spieler. */
  wort: string | null;
  auffaellig: boolean;
  hover: HoverInhalt;
};

export function Netz({ achsen, kader, mitteText }: { achsen: NetzAchse[]; kader: number[] | null; mitteText: string | null }) {
  const eigen = achsen.every((a) => a.zahl != null);
  const werte = eigen ? achsen.map((a) => a.zahl as number) : null;
  const marken = PERSOENLICHKEITS_WERTE.map((key, i) => {
    const a = ((-90 + i * 40) * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const [x, y] = punkt(i, 100);
    const anker = c > 0.3 ? "start" : c < -0.3 ? "end" : "middle";
    const lx = x + c * 7;
    const ly = y + s * 9 + (s < -0.5 ? -13 : s > 0.5 ? 7 : -3);
    const bx = anker === "start" ? lx : anker === "end" ? lx - 24 : lx - 12;
    const by = ly + 3.5;
    return { key, lx, ly, anker, bx, by } as const;
  });
  return (
    <div className="chk-netz-raum">
    <div className="chk-netz">
      <svg viewBox={`0 8 ${B} ${H}`} role="img" aria-label="Netz der neun Charakterwerte">
        {[25, 50, 75, 100].map((r) => (
          <polygon key={r} className={`chk-ring${r === 50 ? " is-mitte" : ""}`} points={vieleck(PERSOENLICHKEITS_WERTE.map(() => r))} />
        ))}
        {PERSOENLICHKEITS_WERTE.map((_, i) => {
          const [x, y] = punkt(i, 100);
          return <line key={i} className="chk-achse" x1={CX} y1={CY} x2={x.toFixed(1)} y2={y.toFixed(1)} />;
        })}
        {werte ? (
          <>
            {kader ? <polygon className="chk-flaeche-kader" points={vieleck(kader)} /> : null}
            <polygon className="chk-flaeche-ich" points={vieleck(werte)} />
            {werte.map((v, i) => {
              const [x, y] = punkt(i, v);
              return <circle key={i} className="chk-punkt" cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.2" />;
            })}
          </>
        ) : mitteText ? (
          <>
            <polygon className="chk-flaeche-band" points={vieleck(achsen.map((a) => (a.wort ? BAND[a.wort] ?? 50 : 50)))} />
            <text className="chk-mitte" x={CX} y={CY + 2} textAnchor="middle">
              {mitteText}
            </text>
            <text className="chk-mitte-klein" x={CX} y={CY + 14} textAnchor="middle">
              NUR DER BEGRIFF
            </text>
          </>
        ) : null}
        {eigen
          ? [25, 50, 75].map((r) => (
              <text key={r} className="chk-skala" x={CX + 2.5} y={CY - (R * r) / 100 + 7}>
                {r}
              </text>
            ))
          : null}
        {marken.map((m, i) => {
          const a = achsen[i]!;
          return (
            <g key={m.key} className={a.auffaellig ? "is-auf" : undefined}>
              <text className="chk-nm" x={m.lx.toFixed(1)} y={m.ly.toFixed(1)} textAnchor={m.anker}>
                {PERSOENLICHKEITS_WERT_NAME[m.key]}
              </text>
              {a.zahl != null ? (
                <>
                  <rect className="chk-kasten" x={m.bx.toFixed(1)} y={m.by.toFixed(1)} width="24" height="15" rx="2.5" />
                  <text className="chk-zahl" x={(m.bx + 12).toFixed(1)} y={(m.by + 12).toFixed(1)} textAnchor="middle">
                    {a.zahl}
                  </text>
                </>
              ) : a.wort ? (
                <text className={`chk-wort${a.wort.startsWith("eher") ? " is-eher" : a.wort === "niedrig" ? " is-niedrig" : ""}`} x={(m.bx + 12).toFixed(1)} y={(m.by + 11).toFixed(1)} textAnchor="middle">
                  {a.wort}
                </text>
              ) : (
                <>
                  <rect className="chk-zurect" x={m.bx.toFixed(1)} y={m.by.toFixed(1)} width="24" height="15" rx="2.5" />
                  <text className="chk-frage" x={(m.bx + 12).toFixed(1)} y={(m.by + 11.3).toFixed(1)} textAnchor="middle">
                    ?
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
      {marken.map((m, i) => {
        const links = m.anker === "start" ? m.lx : m.anker === "end" ? m.lx - 70 : m.lx - 35;
        return (
          <Hv
            key={m.key}
            h={achsen[i]!.hover}
            className="chk-netz__feld"
            testId={`charakter-netz-${m.key}`}
            style={{ left: `${(links / B) * 100}%`, top: `${((m.ly - 8 - 10) / H) * 100}%`, width: `${(70 / B) * 100}%`, height: `${(32 / H) * 100}%` }}
          />
        );
      })}
    </div>
    </div>
  );
}
