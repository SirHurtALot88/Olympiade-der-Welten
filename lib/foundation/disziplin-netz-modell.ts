/**
 * DISZIPLIN-NETZ im Spielerprofil (Chris, 20.12.: „bau das so“, Mockup `public/mockups/disziplin-netz-20-12.html`, Ansicht „Im Profil“).
 * Die 20 Disziplinen als acht Gruppen im Uhrzeigersinn, jede Ecke ist der Schnitt der Disziplinwerte ihrer Gruppe.
 *
 * REINE ANZEIGE: nichts hier schreibt in den Spielstand oder verändert eine Wertung. React-frei, damit die Rechnung ohne Rendern
 * prüfbar ist (`tests/disziplin-netz-modell.test.ts`). Die Gruppen sind an 2.984 Spielern auf Zusammenhang geprüft (Mockup, Ansicht
 * „Die 8 Gruppen“): in einer Ecke stehen nur Disziplinen, in denen dieselben Spieler gut sind.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";
import { nebelKorb } from "@/lib/foundation/nebel-korb";

/* ------------------------------------------------------------------ Gruppen */

export type NetzGruppeId = "kampf" | "haerte" | "kopf" | "ball" | "buehne" | "fuehrung" | "rennen" | "antritt";

export type NetzGruppe = {
  id: NetzGruppeId;
  name: string;
  /** Disziplin-IDs der Gruppe. */
  disziplinen: readonly string[];
};

/** Im Uhrzeigersinn, Ecke 0 oben. Breaking ist Folter und steht bei „Härte“, nie bei der Show (Spiel-Bibel). */
export const NETZ_GRUPPEN: readonly NetzGruppe[] = [
  { id: "kampf", name: "Kampf", disziplinen: ["tdm", "mini-dm", "hockey"] },
  { id: "haerte", name: "Härte", disziplinen: ["gewichtheben", "breaking", "wettessen"] },
  { id: "kopf", name: "Kopf", disziplinen: ["speed-schach", "i-spy", "takeshis-castle"] },
  { id: "ball", name: "Ballgefühl", disziplinen: ["tennis", "basketball"] },
  { id: "buehne", name: "Bühne", disziplinen: ["eiskunstlauf", "showcase"] },
  { id: "fuehrung", name: "Führung", disziplinen: ["football", "battlefield"] },
  { id: "rennen", name: "Rennen", disziplinen: ["staffel", "time-trial"] },
  { id: "antritt", name: "Antritt", disziplinen: ["spurt", "fechten", "climbing"] },
];

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/** Eignungswert eines Spielers in einer Disziplin (dieselbe Quelle wie die Säulen und das Feld „Absolut“). */
export function eignungVon(player: Pick<Player, "currentDisciplineValues" | "disciplineRatings">, disziplinId: string): number | null {
  const wert = player.currentDisciplineValues?.[disziplinId] ?? player.disciplineRatings?.[disziplinId];
  return endlich(wert) ? wert : null;
}

/** Alle Disziplin-IDs der acht Gruppen (die 20 Disziplinen des Spiels). */
export const NETZ_DISZIPLIN_IDS: readonly string[] = NETZ_GRUPPEN.flatMap((g) => g.disziplinen);

/**
 * Eckwert = Schnitt der Disziplinwerte der Gruppe. Fehlt auch nur eine Disziplin (zum Beispiel im Scouting-Nebel, wo nur die
 * stärksten bekannt sind), bleibt die Ecke leer (`null`): ein Schnitt aus einem Teil der Gruppe wäre erfunden und verfälscht die Form.
 */
export function gruppenWert(gruppe: NetzGruppe, wertVon: (disziplinId: string) => number | null | undefined): number | null {
  const werte = gruppe.disziplinen.map(wertVon).filter(endlich);
  if (werte.length === 0 || werte.length < gruppe.disziplinen.length) return null;
  return werte.reduce((summe, w) => summe + w, 0) / werte.length;
}

/* ------------------------------------------------------------------ Nebel */

/**
 * Untergrenze eines Eckwerts im Nebel. Der Eckwert wird NIE aus den wahren Werten gemittelt, sondern aus den schon verdeckten
 * Untergrenzen der Disziplinen (Stufen von `nebelBreite`): so verrät die Ecke nicht mehr als die einzelnen Bereiche.
 * Der wahre Schnitt liegt dann in [untergrenze, untergrenze + breite).
 */
export function gruppenUntergrenzeNebel(
  gruppe: NetzGruppe,
  wertVon: (disziplinId: string) => number | null | undefined,
  breite: number,
): number | null {
  return gruppenWert(gruppe, (id) => {
    const w = wertVon(id);
    return endlich(w) ? nebelKorb(w, breite).von : null;
  });
}

/** Eckwert einer Seite: exakt (`breite` 0) oder im Nebel aus den Untergrenzen der Disziplinen. */
export function eckWert(
  gruppe: NetzGruppe,
  wertVon: (disziplinId: string) => number | null | undefined,
  breite: 0 | 5 | 10,
): number | null {
  return breite > 0 ? gruppenUntergrenzeNebel(gruppe, wertVon, breite) : gruppenWert(gruppe, wertVon);
}

/** Text des Bereichs im Nebel, zum Beispiel „50–59“ bzw. bei verschobener Untergrenze „53–63“; bei 100 gedeckelt. */
export function nebelBereichText(untergrenze: number, breite: number): string {
  const unten = Math.max(0, Math.floor(untergrenze));
  const oben = untergrenze >= 100 - breite ? 100 : Math.min(100, Math.ceil(untergrenze + breite) - 1);
  return `${unten}–${oben}`;
}

/* ------------------------------------------------------------------ Vergleichsfelder der Ecken */

export type NetzFelder = {
  /** Eckwerte aller Spieler im Spiel, je Gruppe (Skala „Absolut“). */
  absolut: Map<NetzGruppeId, number[]>;
  /** Eckwerte der besten sechs je Kader der Liga, je Gruppe (Skala „Liga“, daraus auch die Mitte). */
  liga: Map<NetzGruppeId, number[]>;
};

/**
 * Felder für die Stufenfarben der Ecken. Wird nur gerechnet, wenn das Netz wirklich angesehen wird (Aufrufer hält es in `useMemo`).
 * Mehrspieler: die Liga hängt nur am übergebenen Bezugsteam, nie an einem festen.
 */
export function baueNetzFelder(gameState: GameState, bezugTeamId: string | null): NetzFelder {
  const absolut = new Map<NetzGruppeId, number[]>(NETZ_GRUPPEN.map((g) => [g.id, [] as number[]] as const));
  for (const player of gameState.players) {
    for (const gruppe of NETZ_GRUPPEN) {
      const w = gruppenWert(gruppe, (id) => eignungVon(player, id));
      if (w != null) absolut.get(gruppe.id)!.push(w);
    }
  }
  const spielerVon = new Map(gameState.players.map((player) => [player.id, player] as const));
  const liga = new Map<NetzGruppeId, number[]>();
  for (const gruppe of NETZ_GRUPPEN) {
    liga.set(
      gruppe.id,
      ligaFeldJeKader(gameState, bezugTeamId ?? "", (id) => {
        const player = spielerVon.get(id);
        return player ? gruppenWert(gruppe, (d) => eignungVon(player, d)) : null;
      }),
    );
  }
  return { absolut, liga };
}

/* ------------------------------------------------------------------ Geometrie */

export type Punkt = readonly [number, number];

/** Winkel der Ecke `i` (acht Ecken, Ecke 0 oben, im Uhrzeigersinn). */
export function eckenWinkel(i: number): number {
  return ((-90 + i * 45) * Math.PI) / 180;
}

export function eckenPunkt(i: number, radius: number, mitte: Punkt): Punkt {
  return [mitte[0] + Math.cos(eckenWinkel(i)) * radius, mitte[1] + Math.sin(eckenWinkel(i)) * radius];
}

/** Punkte einer Netzlinie als SVG-Zeichenfolge. Werte 0 bis 100 werden auf den Radius abgebildet; fehlende Werte zählen als 0. */
export function netzPunkte(werte: ReadonlyArray<number | null | undefined>, radius: number, mitte: Punkt): string {
  return werte
    .map((v, i) => {
      const p = eckenPunkt(i, (radius * Math.max(0, Math.min(100, endlich(v) ? v : 0))) / 100, mitte);
      return `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    })
    .join(" ");
}

/**
 * Randstücke außen am Netz: je Disziplin der Gruppe ein Stück in der Farbe ihres Bereichs (gemischte Gruppen sind mehrfarbig).
 * Das Stück läuft von der Mitte zur vorigen Ecke bis zur Mitte zur nächsten Ecke, mit kleiner Lücke zwischen den Stücken.
 */
export function randStuecke(
  eckeIndex: number,
  anzahl: number,
  radius: number,
  mitte: Punkt,
): Array<{ punkte: string }> {
  const lerp = (a: Punkt, b: Punkt, t: number): Punkt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const V = eckenPunkt(eckeIndex, radius, mitte);
  const Mp = lerp(eckenPunkt((eckeIndex + 7) % 8, radius, mitte), V, 0.5);
  const Mn = lerp(V, eckenPunkt((eckeIndex + 1) % 8, radius, mitte), 0.5);
  const entlang = (t: number): Punkt => (t <= 0.5 ? lerp(Mp, V, t * 2) : lerp(V, Mn, (t - 0.5) * 2));
  const stuecke: Array<{ punkte: string }> = [];
  for (let j = 0; j < anzahl; j++) {
    const t0 = 0.05 + (j / anzahl) * 0.9 + 0.012;
    const t1 = 0.05 + ((j + 1) / anzahl) * 0.9 - 0.012;
    const ps: Punkt[] = [entlang(t0)];
    if (t0 < 0.5 && t1 > 0.5) ps.push(V);
    ps.push(entlang(t1));
    stuecke.push({ punkte: ps.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ") });
  }
  return stuecke;
}
