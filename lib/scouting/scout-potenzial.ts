/**
 * SCOUTING-AUFTRÄGE: das Potenzial eines Funds als Spanne (18.12.).
 *
 * Chris, 18.12.: „dann wüsste ich halt gerne, wie hoch auch das Potenzial ist, wenn ich die Spieler scoute. Bei den anderen kann das
 * ruhig vernebelt sein und auch krass vernebelt sein, mit so 30 Punkte Range oder so.“
 *
 * Reine Anzeige (keine Wertung): der Scout zeigt, was er auf seiner Wissensstufe sieht. Je mehr er über den Spieler weiß, desto
 * schmaler die Spanne: Stufe 0 etwa 30 Punkte, danach enger, aber NIE ganz genau (Chris, 21.12.: „Scouting kann das Potenzial niemals vollständig
 * aufdecken, ein bisschen Bereich bleibt wie beim FM meist immer übrig“): eine Restspanne von `SCOUT_POTENZIAL_REST` Punkten bleibt auch bei vollem Wissen.
 * Auch der eigene Kader behält die Restspanne (PM-Entscheid 21.12., wie im Profil bei Scouting-Büro 5: ±3); genau ist nur der Schalter „Nebel aus“.
 *
 * NEBEL: die Spanne ist NICHT um den wahren Wert zentriert (sonst verriete die Mitte ihn), sondern um einen festen, aus Spieler und
 * Saison gewürfelten Anteil verschoben; der wahre Wert liegt immer drin. Dieselbe Spanne bei jedem Ansehen, bei höherer Stufe liegt die
 * schmalere Spanne in der breiteren (kein Widerspruch beim Reifen). Die Quelle ist `playerPotential[].hiddenPotentialScore`.
 */
import { potenzialStaerkeFuer } from "@/lib/resolve/potenzial-staerke";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { mindestSpanneFuer } from "@/lib/resolve/potenzial-unsicher";

/**
 * Breite der gezeigten Spanne je Wissen in % (dieselbe Zahl, die die Liste als „Wissen“ zeigt; Stützstellen, dazwischen linear):
 * bis 25 % etwa 30 Punkte, 50 % → 20, 75 % → 10, ab 95 % genau (Chris, 18.12.: „viel Nebel“).
 */
export const SCOUT_POTENZIAL_STUETZEN: ReadonlyArray<readonly [number, number]> = [[0, 30], [25, 30], [50, 20], [75, 10], [95, 1]];
export const SCOUT_POTENZIAL_GENAU_AB = 95;
/**
 * RESTSPANNE (Chris, 21.12.): so viele Punkte breit (±3, wie die Spanne des Profils bei vollem Scouting) bleibt die Spanne eines FREMDEN Spielers immer.
 * `0` = alte Rechnung (ab `SCOUT_POTENZIAL_GENAU_AB` genau); nur für Vergleiche und Tests.
 */
export const SCOUT_POTENZIAL_REST = 7;

export function potenzialBreite(wissenProzent: number, rest: number = SCOUT_POTENZIAL_REST): number {
  const boden = Math.max(1, Math.round(rest));
  const p = Math.max(0, Math.min(100, Number.isFinite(wissenProzent) ? wissenProzent : 0));
  if (p >= SCOUT_POTENZIAL_GENAU_AB) return boden;
  for (let i = 1; i < SCOUT_POTENZIAL_STUETZEN.length; i += 1) {
    const [x1, y1] = SCOUT_POTENZIAL_STUETZEN[i]!;
    const [x0, y0] = SCOUT_POTENZIAL_STUETZEN[i - 1]!;
    if (p <= x1) return Math.max(2, boden, Math.round(y0 + ((y1 - y0) * (p - x0)) / (x1 - x0)));
  }
  return boden;
}
/** „Talent“, wenn schon die UNTERGRENZE der gezeigten Spanne so weit über der heutigen Stärke liegt. */
export const SCOUT_TALENT_ABSTAND = 10;

export type ScoutPotenzial = {
  von: number;
  bis: number;
  exakt: boolean;
  /** Heutige Stärke (CA aus den vier Achsen) als Mitte der gezeigten Spanne; bei bekannten Achsen genau. */
  heute: number;
  /** Untere und obere Grenze der gezeigten Stärke heute (solange die Achsen nur als Bereich bekannt sind); bei genauem Wissen gleich `heute`. */
  heuteVon: number;
  heuteBis: number;
  /** Die Untergrenze liegt mindestens `SCOUT_TALENT_ABSTAND` über der heutigen Stärke: sicher Luft nach oben. */
  talent: boolean;
  /** Scouting-Spannen: Mitte, nach der die Zahl gefärbt wird; ohne die Regel nicht gesetzt. */
  farbe?: number;
};

/** Die gezeigte Stärke heute als Spanne (aus den Achsen-Bereichen); ohne Angabe die genaue CA. */
export type ScoutHeuteSpanne = { von: number; bis: number };

function fnv(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

/**
 * Die Spanne für einen wahren Potenzialwert bei `wissenProzent` Wissen (rein, damit sie sich testen lässt).
 *
 * UNTERGRENZE (Chris, 18.12.: „das Potenzial ist manchmal niedriger als der aktuelle Wert, das darf nicht sein“): Potenzial heißt
 * „mindestens so viel wie heute“. Mit `heuteBis` (obere Grenze der gezeigten Stärke heute) liegt weder der wahre Wert noch die
 * Untergrenze der Spanne darunter; die Spanne bleibt eine Spanne (mindestens zwei Punkte), solange das Wissen nicht genau ist.
 */
export function potenzialSpanne(wahr: number, wissenProzent: number, anteil: number, nebelAus: boolean, heuteBis = 0, rest: number = SCOUT_POTENZIAL_REST, mindest = 0): { von: number; bis: number; exakt: boolean } {
  const w = Math.max(1, Math.min(99, Math.round(Math.max(wahr, heuteBis))));
  const breite = nebelAus ? 1 : Math.max(potenzialBreite(wissenProzent, rest), mindest);
  if (breite <= 1) return { von: w, bis: w, exakt: true };
  const a = Math.max(0, Math.min(0.9999, anteil));
  // UNSICHERES POTENZIAL (`mindest` > 0): der Wert liegt eher im oberen Teil, die Spanne reicht also weiter nach unten.
  const versatz = Math.floor((mindest > 0 ? 0.45 + 0.35 * a : a) * (breite - 1));
  const von0 = Math.max(1, Math.min(100 - breite, w - versatz));
  const von = Math.min(98, Math.max(von0, Math.round(heuteBis)));
  const bis = Math.min(99, Math.max(von0 + breite - 1, von + 1));
  return { von: Math.min(von, bis - 1), bis, exakt: false };
}

/**
 * Das Potenzial, das `teamId` bei diesem Spieler bei `wissenProzent` Wissen sieht; `null`, wenn der Spielstand keinen Potenzialwert hat.
 * Der eigene Kader sieht es wie volles Wissen: mit Restspanne (die Stärke heute kennt er genau).
 */
export function scoutPotenzialFuer(gameState: GameState, teamId: string, player: Player, wissenProzent: number, heuteSpanne?: ScoutHeuteSpanne): ScoutPotenzial | null {
  const eigen = gameState.rosters.some((r) => r.teamId === teamId && r.playerId === player.id);
  const genau = Math.round(computeCurrentAbilityScore(player.coreStats) ?? 0);
  const heuteVon = eigen || !heuteSpanne ? genau : heuteSpanne.von;
  const heuteBis = eigen || !heuteSpanne ? genau : heuteSpanne.bis;
  // Potenzial und Stärke auf einer Skala (`potenzialStaerke`): „über der heutigen Stärke" misst ab der Stärke aus den Attributen.
  const skalaAbstand = Math.max(0, Math.round(potenzialStaerkeFuer(gameState, player) ?? genau) - genau);
  const spanne = potenzialSpanneFuerSpieler(gameState, player, eigen ? 100 : wissenProzent, heuteBis + skalaAbstand, SCOUT_POTENZIAL_REST);
  if (!spanne) return null;
  return { ...spanne, heute: Math.round((heuteVon + heuteBis) / 2), heuteVon, heuteBis, talent: spanne.von >= heuteBis + skalaAbstand + SCOUT_TALENT_ABSTAND };
}

/** Die Spanne eines Spielers bei `wissenProzent` Wissen, ohne Team (für Anzeigen, die nur die Intel-Zahl kennen); `null` ohne Potenzialwert. Mit `heuteBis` liegt sie nie unter der gezeigten Stärke heute. */
export function potenzialSpanneFuerSpieler(gameState: GameState, player: Player, wissenProzent: number, heuteBis = 0, rest: number = SCOUT_POTENZIAL_REST): { von: number; bis: number; exakt: boolean } | null {
  const record = gameState.playerPotential?.find((r) => r.playerId === player.id);
  const wahr = record?.hiddenPotentialScore;
  if (typeof wahr !== "number" || !Number.isFinite(wahr) || wahr <= 0) return null;
  return potenzialSpanne(wahr, wissenProzent, fnv(mitSpannenSaat(gameState, `${player.id}|${gameState.season.id}`)), isScoutingNebelAus(gameState), heuteBis, rest, mindestSpanneFuer(gameState, player.id));
}

/** Text der Spanne: „55–84“ bzw. genau „72“. */
export function potenzialText(p: Pick<ScoutPotenzial, "von" | "bis" | "exakt">): string {
  return p.exakt ? String(p.von) : `${p.von}–${p.bis}`;
}
