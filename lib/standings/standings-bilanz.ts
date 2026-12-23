/**
 * SIEG / UNENTSCHIEDEN / NIEDERLAGE JE TEAM — Saisonstand-Auftrag Chris, 02.11.: „Alle sind 1v1
 * Duelle zwischen den teams das ist doch der punkt vom Modus." Der Battle Mode ist ein Liga-Format
 * aus Duellen; die Tabelle zeigte bisher nur die Punkte, nicht die Bilanz dahinter.
 *
 * KEINE NEUE RECHNUNG: abgelesen wird `teamPoints` der gebuchten Zeilen (2 = Sieg, 1 = Unentschieden,
 * 0 = Niederlage) — also genau die Zahl, die auch in `standings[team].points` landet. Gezaehlt wird
 * JE DISZIPLIN-EINSATZ (zwei je Spieltag), denn jede Disziplin hat ihre eigenen 2/1/0(-0) Punkte.
 *
 * VIERER-PODS ZAEHLEN SEIT DEM 02.11. MIT (zweite Praezisierung von Chris, selber Tag, nachdem die
 * erste Fassung Pods bewusst ausgeklammert hatte: „auch die Vierer Disziplinen sollen da reinzählen,
 * weil es gibt ja dort einen Sieger. Das ist der mit den 2 Punkten, unentschieden kriegt der mit
 * 1 Punkt und die anderen beiden Teams kriegen halt eine Niederlage. [...] jeder Einsatz soll ja
 * auch ein Ergebnis haben."). Ein Vierer-Pod (Mini-DM, Battlefield, Takeshi's Castle, Staffel) bucht
 * bereits 2/1/0/0 nach Platz (`teamPoints` auf der Disziplin-Zeile, dieselbe Zahl wie bei einem
 * Duell) — dieselbe Zuordnung wie bei Duellen (>=2 Sieg, >=1 Unentschieden, sonst Niederlage) gilt
 * deshalb unveraendert auch hier. `podPlaetze[0..3]` (Platz 1..4) bleibt zusaetzlich erhalten, weil
 * die genaue Platzierung (2. vs. 3. vs. 4. Platz sind beides „Niederlage") fuer den Hover weiterhin
 * eine ehrliche Zusatzinfo ist.
 *
 * Wie `summiereSaisonVerhaeltnis` bei jedem Lesen aus den gebuchten Zeilen neu summiert (idempotent
 * gegen `forceReplace`), und `null` statt einer leeren Map, wenn die Saison KEINE gewertete Zeile
 * traegt — jeder Manager-Save zeigt dann gar keine Bilanz-Spalte.
 */
import type { DisciplineResultRecord, GameState } from "@/lib/data/olyDataTypes";
import { formatPunkte } from "@/lib/standings/punkte-format";

export type SaisonBilanz = {
  /** ALLE Siege (3P und 2P zusammen); `siege3` ist der Teil davon mit 3 Punkten. */
  siege: number;
  /** Siege mit 3 Punkten (Disziplin mit 5 oder 6 Slots, Regel `lib/resolve/drei-punkte.ts`, ab 13.12.). Fehlt = 0. */
  siege3?: number;
  unentschieden: number;
  niederlagen: number;
  /** Anzahl Platz 1, 2, 3, 4 in Vierer-Pods. */
  podPlaetze: [number, number, number, number];
  /**
   * STAFFEL „GROSS“ (18.12., B12-Fundstelle 1): Anzahl Platz 1 bis 16 in Rennen mit der ganzen Liga (16 Teams). Fehlt, solange kein
   * solches Rennen gewertet ist (jeder bestehende Spielstand und jede Tabelle ohne Gross-Staffel bleibt unveraendert).
   */
  podPlaetzeGross?: number[];
  /**
   * STAFFEL „GROSS“: die einzelnen Rennen mit ganzer Liga. Die Tabelle bucht die Punkte der Leiter (5 / 4,5 / 4 ...), die Bilanz
   * zaehlt nach Vierteln (3P/2P/U/N). `staffelAusgleich` ist genau die Differenz, damit 3×3P + 2×2P + U + Ausgleich = Punkte.
   */
  staffelRennen?: Array<{ platz: number; teams: number; punkte: number; art: BilanzArt }>;
};

const BILANZ_PUNKTE: Record<BilanzArt, number> = { "3P": 3, "2P": 2, U: 1, N: 0 };

/** Punkte, die die Grosse Staffel ueber (oder unter) das hinaus bringt, was die Bilanz zaehlt. 0 ohne solche Rennen. */
export function staffelAusgleich(bilanz: Pick<SaisonBilanz, "staffelRennen">): number {
  const summe = (bilanz.staffelRennen ?? []).reduce((s, r) => s + r.punkte - BILANZ_PUNKTE[r.art], 0);
  return Math.round(summe * 10) / 10;
}

/** „+2“, „−0,5“, „±0“. */
export function formatiereAusgleich(wert: number): string {
  if (wert === 0) return "±0";
  return `${wert > 0 ? "+" : "−"}${formatPunkte(Math.abs(wert))}`;
}

export type BilanzArt = "3P" | "2P" | "U" | "N";

/** Wie zählt eine gebuchte Disziplinzeile in 3P-2P-U-N? `null` = gar nicht (nicht gewertet). */
export function bilanzArtDerZeile(row: Pick<DisciplineResultRecord, "resolutionSource" | "teamPoints" | "miniDmPod">): BilanzArt | null {
  const istGewertet =
    row.resolutionSource === "arena" || row.resolutionSource === "pps_duell" || row.resolutionSource === "mini_dm_pod";
  if (!istGewertet || typeof row.teamPoints !== "number") return null;
  // STAFFEL „GROSS“ (18.12.): die Zeile traegt ihren Viertel-Eintrag (3P/2P/U/N) selbst; Punkte (4,5 ... 0,5) sagen darueber nichts.
  const viertel = row.resolutionSource === "mini_dm_pod" ? row.miniDmPod?.bilanz : undefined;
  if (viertel) return viertel === "3P" || viertel === "2P" || viertel === "U" ? viertel : "N";
  return row.teamPoints >= 3 ? "3P" : row.teamPoints >= 2 ? "2P" : row.teamPoints >= 1 ? "U" : "N";
}

function leereBilanz(): SaisonBilanz {
  return { siege: 0, siege3: 0, unentschieden: 0, niederlagen: 0, podPlaetze: [0, 0, 0, 0] };
}

export function summiereSaisonBilanz(
  gameState: Pick<GameState, "seasonState">,
  seasonId: string,
): Map<string, SaisonBilanz> | null {
  const gewerteteIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((result) => result.seasonId === seasonId && result.status === "preview_applied")
      .map((result) => result.id),
  );
  if (gewerteteIds.size === 0) return null;

  const bilanz = new Map<string, SaisonBilanz>();
  let gefunden = false;
  for (const row of gameState.seasonState.disciplineResults ?? []) {
    if (!gewerteteIds.has(row.matchdayResultId)) continue;
    const art = bilanzArtDerZeile(row);
    if (!art) continue;

    const eintrag = bilanz.get(row.teamId) ?? leereBilanz();
    if (art === "3P") {
      eintrag.siege += 1;
      eintrag.siege3 = (eintrag.siege3 ?? 0) + 1;
    } else if (art === "2P") eintrag.siege += 1;
    else if (art === "U") eintrag.unentschieden += 1;
    else eintrag.niederlagen += 1;

    // STAFFEL „GROSS“ (18.12.): Rennen mit der ganzen Liga fuehren ihre Plaetze 1 bis 16 getrennt.
    if (row.resolutionSource === "mini_dm_pod" && row.miniDmPod?.bilanz) {
      const platzGross = row.miniDmPod.platz;
      if (typeof platzGross === "number" && platzGross >= 1) {
        const plaetze = (eintrag.podPlaetzeGross ??= new Array<number>(row.miniDmPod.teamIds.length ?? 16).fill(0));
        while (plaetze.length < platzGross) plaetze.push(0);
        plaetze[platzGross - 1]! += 1;
        (eintrag.staffelRennen ??= []).push({ platz: platzGross, teams: plaetze.length, punkte: row.teamPoints!, art });
      }
      bilanz.set(row.teamId, eintrag);
      gefunden = true;
      continue;
    }

    if (row.resolutionSource === "mini_dm_pod") {
      const platz = row.miniDmPod?.platz;
      if (platz === 1 || platz === 2 || platz === 3 || platz === 4) {
        eintrag.podPlaetze[platz - 1] += 1;
      }
    }

    bilanz.set(row.teamId, eintrag);
    gefunden = true;
  }
  return gefunden ? bilanz : null;
}

/** Siege mit 3 Punkten bzw. mit 2 Punkten (Summe = `siege`). */
export function siegeNachPunkten(bilanz: Pick<SaisonBilanz, "siege" | "siege3">): { dreiP: number; zweiP: number } {
  const dreiP = Math.min(bilanz.siege, bilanz.siege3 ?? 0);
  return { dreiP, zweiP: bilanz.siege - dreiP };
}

/** Kopf der Bilanz-Spalte überall in der App (Chris, 13.12.: 3P-2P-U-N statt S-U-N). */
export const BILANZ_KOPF = "3P-2P-U-N";

/** „3-6-2-5" (Siege mit 3 Punkten, Siege mit 2 Punkten, Unentschieden, Niederlagen). */
export function formatiereBilanz(bilanz: Pick<SaisonBilanz, "siege" | "siege3" | "unentschieden" | "niederlagen">): string {
  const { dreiP, zweiP } = siegeNachPunkten(bilanz);
  return `${dreiP}-${zweiP}-${bilanz.unentschieden}-${bilanz.niederlagen}`;
}

/** Ausfuehrlicher Hover-Text inklusive der Vierer-Pod-Platzierungen (die in 3P-2P-U-N mitzaehlen). */
export function beschreibeBilanz(bilanz: SaisonBilanz): string {
  const einsaetze = bilanz.siege + bilanz.unentschieden + bilanz.niederlagen;
  const { dreiP, zweiP } = siegeNachPunkten(bilanz);
  const teile = [
    `${dreiP} Siege mit 3 Punkten (Disziplin mit 5 oder 6 Slots) · ${zweiP} Siege mit 2 Punkten · ${bilanz.unentschieden} Unentschieden · ${bilanz.niederlagen} Niederlagen in ${einsaetze} Einsätzen`,
  ];
  const gross = bilanz.podPlaetzeGross?.reduce((summe, anzahl) => summe + anzahl, 0) ?? 0;
  if (gross > 0) {
    teile.push(`davon ${gross} Staffel-Rennen mit der ganzen Liga (Viertel-Bilanz): ` + bilanz.podPlaetzeGross!.map((anzahl, index) => (anzahl > 0 ? `${anzahl}× Platz ${index + 1}` : null)).filter(Boolean).join(", "));
  }
  const pods = bilanz.podPlaetze.reduce((summe, anzahl) => summe + anzahl, 0);
  if (pods > 0) {
    teile.push(
      `davon ${pods} Vierer-Pods: ` +
        bilanz.podPlaetze.map((anzahl, index) => `${anzahl}× Platz ${index + 1}`).join(", "),
    );
  }
  const ausgleich = staffelAusgleich(bilanz);
  if (ausgleich !== 0) {
    teile.push(`Die Staffel bringt Punkte nach Platz, die Bilanz zählt nach Vierteln: ${formatiereAusgleich(ausgleich)} Punkte zusätzlich zu 3P, 2P und U`);
  }
  return teile.join(" — ");
}
