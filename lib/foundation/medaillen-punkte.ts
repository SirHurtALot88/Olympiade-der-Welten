/**
 * MEDAILLEN- UND AWARD-PUNKTE (Chris, 22.12.; Entwurf `docs/design/bestenlisten-22-12.md`, Abschnitt 4).
 *
 * DIE EINE STELLE für diese Werte: Bestenlisten und Leistungsseite im Profil lesen hier. Nur Anzeige, nie Wertung.
 *
 * Nichts zählt doppelt: jeder Einsatz zählt einmal, in seiner besten Stufe. Die Zähler im Spiel sind verschachtelt
 * (`top10` enthält die Medaillen, `top25` enthält `top10`), darum wird je Stufe nur der Rest gezählt.
 */

/** Spieler: Platz im ganzen Starterfeld eines Spieltags, beide Ligen zusammen. */
export const SPIELER_PUNKTE = { gold: 5, silber: 3, bronze: 1, top10: 0.5, top25: 0.2, top50: 0.1 } as const;
/** Teams: Saisonwertung je Disziplin über alle Teams. Engere Stufen, weil es nur 40 Teams sind. */
export const TEAM_PUNKTE = { gold: 5, silber: 3, bronze: 1, top5: 0.5, top10: 0.2, top20: 0.1 } as const;

/**
 * PLATZ-PUNKTE DER MEDAILLEN- UND AWARD-TABELLEN (Chris, 25.12.: „Gold 3, Silber 2, Bronze 1“): die Tabellen „Wer hat wie viele“,
 * „Medaillen und Preisgeld“ und der Medaillenspiegel-Award der Bestenliste reihen nach diesen Punkten statt nach der bloßen Zahl.
 */
export const PODEST_PUNKTE = { gold: 3, silber: 2, bronze: 1 } as const;
export const PODEST_PUNKTE_TEXT = `Gold ${PODEST_PUNKTE.gold} · Silber ${PODEST_PUNKTE.silber} · Bronze ${PODEST_PUNKTE.bronze} Punkte`;
export function podestPunkte(gold: number, silber: number, bronze: number): number {
  return gold * PODEST_PUNKTE.gold + silber * PODEST_PUNKTE.silber + bronze * PODEST_PUNKTE.bronze;
}

/** Nur der Sieger (Stufe 1) eines Awards bekommt Punkte; beim All-Star-Team zählen alle drei Teams gleich. */
export const AWARD_PUNKTE: ReadonlyArray<{ awardId: string; punkte: number; kurz: string }> = [
  { awardId: "mvp", punkte: 10, kurz: "MVP der Saison" },
  { awardId: "pow", punkte: 5, kurz: "Bester in Power" },
  { awardId: "spe", punkte: 5, kurz: "Bester in Speed" },
  { awardId: "men", punkte: 5, kurz: "Bester in Mental" },
  { awardId: "soc", punkte: 5, kurz: "Bester in Social" },
  { awardId: "mip", punkte: 5, kurz: "Aufsteiger der Saison" },
  { awardId: "allstar", punkte: 3, kurz: "All-Star-Team" },
];

const AWARD_WERT = new Map(AWARD_PUNKTE.map((a) => [a.awardId, a.punkte] as const));

/** Gilt diese Stufe als gewonnen? Sonst nur Stufe 1, beim All-Star-Team jedes der drei Teams. */
export function awardGewonnen(awardId: string, stufe: number): boolean {
  return stufe === 1 || awardId === "allstar";
}

/** Punkte für einen Award in dieser Stufe (0, wenn er nicht gewonnen ist oder ohne Punkte zählt). */
export function awardPunkte(awardId: string, stufe: number): number {
  return awardGewonnen(awardId, stufe) ? (AWARD_WERT.get(awardId) ?? 0) : 0;
}

/**
 * Platz-Zähler eines Spielers. `null` = in diesen Saisons nicht erfasst (alte Spielstände zählen nur Siege), nie als 0 lesen.
 */
export type SpielerPlaetze = {
  gold: number | null;
  silber: number | null;
  bronze: number | null;
  top10: number | null;
  top25: number | null;
  top50: number | null;
};

export type TeamPlaetze = { gold: number; silber: number; bronze: number; top5: number; top10: number; top20: number };

const zehntel = (x: number) => Math.round(x * 10) / 10;

export function spielerMedaillenPunkte(p: SpielerPlaetze): number {
  const gold = p.gold ?? 0;
  const silber = p.silber ?? 0;
  const bronze = p.bronze ?? 0;
  const medaillen = gold + silber + bronze;
  // Ohne die feinen Zähler gibt es nur die Medaillen; die Stufen dahinter bleiben weg.
  const top10 = p.top10 ?? medaillen;
  const top25 = p.top25 ?? top10;
  const top50 = p.top50 ?? top25;
  const s = SPIELER_PUNKTE;
  return zehntel(
    s.gold * gold +
      s.silber * silber +
      s.bronze * bronze +
      s.top10 * Math.max(0, top10 - medaillen) +
      s.top25 * Math.max(0, top25 - top10) +
      s.top50 * Math.max(0, top50 - top25),
  );
}

export function teamMedaillenPunkte(p: TeamPlaetze): number {
  const medaillen = p.gold + p.silber + p.bronze;
  const s = TEAM_PUNKTE;
  return zehntel(
    s.gold * p.gold +
      s.silber * p.silber +
      s.bronze * p.bronze +
      s.top5 * Math.max(0, p.top5 - medaillen) +
      s.top10 * Math.max(0, p.top10 - p.top5) +
      s.top20 * Math.max(0, p.top20 - p.top10),
  );
}

export const leerePlaetze = (): SpielerPlaetze => ({ gold: 0, silber: 0, bronze: 0, top10: 0, top25: 0, top50: 0 });
export const unbekanntePlaetze = (): SpielerPlaetze => ({ gold: null, silber: null, bronze: null, top10: null, top25: null, top50: null });
export const leereTeamPlaetze = (): TeamPlaetze => ({ gold: 0, silber: 0, bronze: 0, top5: 0, top10: 0, top20: 0 });

/** Ein Platz in einem Feld auf die Team-Zähler buchen (verschachtelt wie bei den Spielern). */
export function zaehleTeamPlatz(p: TeamPlaetze, platz: number): void {
  if (platz === 1) p.gold += 1;
  else if (platz === 2) p.silber += 1;
  else if (platz === 3) p.bronze += 1;
  if (platz <= 5) p.top5 += 1;
  if (platz <= 10) p.top10 += 1;
  if (platz <= 20) p.top20 += 1;
}

/** Ein Einsatz mit Platz im Starterfeld auf die Spieler-Zähler buchen. */
export function zaehleSpielerPlatz(p: SpielerPlaetze, platz: number): void {
  p.gold = (p.gold ?? 0) + (platz === 1 ? 1 : 0);
  p.silber = (p.silber ?? 0) + (platz === 2 ? 1 : 0);
  p.bronze = (p.bronze ?? 0) + (platz === 3 ? 1 : 0);
  p.top10 = (p.top10 ?? 0) + (platz >= 1 && platz <= 10 ? 1 : 0);
  p.top25 = (p.top25 ?? 0) + (platz >= 1 && platz <= 25 ? 1 : 0);
  p.top50 = (p.top50 ?? 0) + (platz >= 1 && platz <= 50 ? 1 : 0);
}

/** Zwei Zählerstände addieren. Bleibt `null`, nur wenn beide Seiten den Wert nicht kennen. */
export function addierePlaetze(a: SpielerPlaetze, b: SpielerPlaetze): SpielerPlaetze {
  const plus = (x: number | null, y: number | null) => (x == null && y == null ? null : (x ?? 0) + (y ?? 0));
  return {
    gold: plus(a.gold, b.gold),
    silber: plus(a.silber, b.silber),
    bronze: plus(a.bronze, b.bronze),
    top10: plus(a.top10, b.top10),
    top25: plus(a.top25, b.top25),
    top50: plus(a.top50, b.top50),
  };
}
