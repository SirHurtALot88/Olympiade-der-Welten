"use client";

/**
 * DIE KLUBWAPPEN AUF DER WELTKARTE (28.12.). Nur das Wappen steht am Heimatort, der Name erst beim Zeigen. Rand hell = Liga 1,
 * blau = Liga 2, Gold und größer = der eigene Klub (`activeManagerTeamId`, also je Mitspieler ein anderer).
 */
import { useMemo, useState, type KeyboardEvent } from "react";

import { heimatVon } from "@/lib/welt/klub-heimat";
import { legeWappen, type Kasten } from "@/lib/welt/wappen-lage";
import { GEBIETE, KARTE_BREITE, KARTE_HOEHE, ORTE } from "@/lib/welt/weltkarte";

import { zeichenRadius } from "./WeltkarteZeichen";

export type KartenKlub = {
  teamId: string;
  name: string;
  logo: string | null;
  initialen: string;
  liga: "liga1" | "liga2" | null;
  eigen: boolean;
};

/** Wappenradius in Karteneinheiten vor dem Maßstab `k` der Ortszeichen. */
const RADIUS = 20;
const EIGEN_GROESSER = 1.3;

/** Flächen, die ein Wappen möglichst frei lässt: Ortszeichen, sichtbare Ortsnamen, Gebietsnamen. */
function hindernisse(k: number, nah: boolean): Kasten[] {
  const kaesten: Kasten[] = [];
  for (const o of ORTE) {
    const r = zeichenRadius(o.typ) * k;
    kaesten.push({ x: o.x - r, y: o.y - r, b: 2 * r, h: 2 * r });
    if (o.rang > 1 && !nah) continue;
    const schrift = (o.typ === "hof" || o.rang === 1 ? 25 : 22) * k;
    const breite = o.name.length * schrift * 0.52;
    const x = o.x + (o.schildX ?? 18) * k - (o.anker === "end" ? breite : o.anker === "middle" ? breite / 2 : 0);
    // Ortsnamen sollen lesbar bleiben: viel schwerer gewichtet als Zeichen und Gebietsnamen.
    kaesten.push({ x, y: o.y + (o.schildY ?? 7) * k - schrift * 0.8, b: breite, h: schrift, gewicht: 30 });
  }
  for (const g of GEBIETE) {
    const schrift = g.schrift < 28 ? g.schrift * 0.85 : g.schrift;
    const breite = g.name.length * (schrift * 0.6 + 3);
    kaesten.push({ x: g.x - breite / 2, y: g.y - schrift * 0.8, b: breite, h: schrift });
  }
  return kaesten;
}

export function wappenPlaetze(klubs: readonly KartenKlub[], k: number, nah: boolean) {
  const mitHeimat = klubs
    .map((klub) => ({ klub, heimat: heimatVon(klub.teamId) }))
    .filter((z): z is { klub: KartenKlub; heimat: NonNullable<ReturnType<typeof heimatVon>> } => z.heimat != null)
    .sort((a, b) => Number(b.klub.eigen) - Number(a.klub.eigen) || a.klub.teamId.localeCompare(b.klub.teamId));
  const wuensche = mitHeimat.map(({ klub, heimat }) => {
    const r = RADIUS * k * (klub.eigen ? EIGEN_GROESSER : 1);
    // Über dem Ortszeichen, damit Zeichen und Name daneben lesbar bleiben.
    return { id: klub.teamId, x: heimat.x, y: heimat.y - 15 * k - r, r };
  });
  const lage = legeWappen(wuensche, hindernisse(k, nah), { breite: KARTE_BREITE, hoehe: KARTE_HOEHE });
  return mitHeimat.map(({ klub, heimat }, i) => ({ klub, heimat, r: wuensche[i].r, ...lage.get(klub.teamId)! }));
}

export function WeltkarteKlubs({
  klubs,
  k,
  nah,
  treffer,
  wahl,
  waehle,
}: {
  klubs: readonly KartenKlub[];
  k: number;
  nah: boolean;
  treffer: Set<string> | null;
  wahl: string | null;
  waehle: (ortId: string) => void;
}) {
  const [zeigt, setZeigt] = useState<string | null>(null);
  const plaetze = useMemo(() => wappenPlaetze(klubs, k, nah), [klubs, k, nah]);
  // Der eigene Klub zuletzt, damit er oben liegt.
  const inReihe = [...plaetze].reverse();
  const gezeigt = plaetze.find((p) => p.klub.teamId === zeigt) ?? null;
  const beiTaste = (ortId: string) => (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    waehle(ortId);
  };

  return (
    <g className="wkarte-klubs" data-testid="weltkarte-klubs">
      <defs>
        <clipPath id="wkarte-rund" clipPathUnits="objectBoundingBox">
          <circle cx="0.5" cy="0.5" r="0.5" />
        </clipPath>
      </defs>
      {inReihe.map(({ klub, heimat, x, y, r }) => {
        const weit = Math.hypot(x - heimat.x, y - heimat.y) > r + 18 * k;
        const blass = treffer != null && !treffer.has(heimat.id) && wahl !== heimat.id;
        const klassen = ["wkarte-klub", klub.liga ?? "ohne-liga", klub.eigen ? "eigen" : "", blass ? "blass" : "", wahl === heimat.id ? "sel" : ""];
        return (
          <g
            key={klub.teamId}
            className={klassen.filter(Boolean).join(" ")}
            data-id={heimat.id}
            data-team={klub.teamId}
            tabIndex={0}
            role="button"
            aria-label={`${klub.name}, ${heimat.name}`}
            onKeyDown={beiTaste(heimat.id)}
            onPointerEnter={() => setZeigt(klub.teamId)}
            onPointerLeave={() => setZeigt((alt) => (alt === klub.teamId ? null : alt))}
            onFocus={() => setZeigt(klub.teamId)}
            onBlur={() => setZeigt(null)}
          >
            {weit ? <line className="wkarte-faden" x1={x} y1={y} x2={heimat.x} y2={heimat.y} style={{ strokeWidth: 1.6 * k }} /> : null}
            <circle className="wkarte-grund" cx={x} cy={y} r={r} />
            {klub.logo ? (
              <image href={klub.logo} x={x - r} y={y - r} width={2 * r} height={2 * r} preserveAspectRatio="xMidYMid slice" clipPath="url(#wkarte-rund)" />
            ) : (
              <text className="wkarte-kuerzel" x={x} y={y} fontSize={r * 0.85} textAnchor="middle" dominantBaseline="central">
                {klub.initialen}
              </text>
            )}
            <circle className="wkarte-rand" cx={x} cy={y} r={r} style={{ strokeWidth: (klub.eigen ? 4.2 : 3) * k }} />
          </g>
        );
      })}
      {gezeigt ? (
        <g className="wkarte-nennung" transform={`translate(${gezeigt.x},${gezeigt.y + gezeigt.r + 24 * k}) scale(${k})`} data-testid="weltkarte-klubname">
          <text textAnchor="middle">{gezeigt.klub.name}</text>
          <text className="ort" textAnchor="middle" y="22">
            {[gezeigt.heimat.name, gezeigt.klub.liga === "liga1" ? "Liga 1" : gezeigt.klub.liga === "liga2" ? "Liga 2" : null].filter(Boolean).join(" · ")}
          </text>
        </g>
      ) : null}
    </g>
  );
}
