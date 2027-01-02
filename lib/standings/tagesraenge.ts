/**
 * RANG EINES SPIELTAGS: eine Rechnung für Spieltagswertung und „Nach dem Spieltag“ (02.01. aus `spieltagswertung-zeilen.ts`).
 * Rein: kein React.
 */
import { vergebeTabellenraenge, vergleicheTabellenKennzahlen, type TabellenKennzahlen } from "@/lib/standings/standings-tiebreaker-policy";

export type TagesZeile = { teamId: string; gesamt: number; diff: number | null; erzielt: number | null };

/** Die Kennzahlen eines Tages fuer die eine Tabellen-Kette: Gesamt (Punkte), Diff, erzielte Punkte. */
export function tagesKennzahlen(z: Pick<TagesZeile, "gesamt" | "diff" | "erzielt">): TabellenKennzahlen {
  return { punkte: z.gesamt, diff: z.diff, erzielt: z.erzielt };
}

/**
 * Tagesraenge mit der einen Kette (Punkte, dann Diff, dann mehr erzielte Punkte; erst danach geteilter Platz,
 * PM-Beschluss 19.12.). Ersetzt `resolveMatchdayRanks` (nur Gesamt) fuer die Spieltagswertung.
 */
export function resolveTagesraenge(zeilen: TagesZeile[]): Map<string, number> {
  const sortiert = [...zeilen].sort((a, b) => vergleicheTabellenKennzahlen(tagesKennzahlen(a), tagesKennzahlen(b)));
  const raenge = vergebeTabellenraenge(sortiert, tagesKennzahlen);
  return new Map(sortiert.map((z, i) => [z.teamId, raenge[i]!] as const));
}
