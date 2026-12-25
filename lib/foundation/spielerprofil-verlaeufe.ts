/**
 * VERLAEUFE IM KOPF DES SPIELERPROFILS (Chris, 25.12.): Marktwert seit dem Kauf, Gehalt und fruehere Vertraege. Nur Anzeige, nur
 * Gespeichertes: frühere Saisons mit dem Endwert aus dem Archiv, die laufende Saison je Spieltag (`marktwertBuch.verlauf`).
 */
import type { ContractEventRecord } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";

/** Auf die angezeigte Stelle gerundet, damit „27,6 nach 27,4“ auch „+0,2“ ergibt. */
export const aufEineStelle = (wert: number) => Math.round(wert * 10) / 10;

const saisonNr = (text: string | null | undefined): number | null => {
  const treffer = /(\d+)\s*$/.exec(text ?? "");
  return treffer ? Number(treffer[1]) : null;
};

export type MarktwertPunkt = { art: "kauf" | "saisonende" | "spieltag" | "heute"; saison: number | null; spieltag?: number; wert: number };

export type MarktwertVerlauf = {
  /** Kauf, je abgeschlossener Saison seit dem Kauf ein Wert, dann die Spieltage der laufenden Saison, zuletzt heute. */
  punkte: MarktwertPunkt[];
  /** Heute minus Kaufpreis, auf eine Stelle. */
  seitKauf: number;
  hoechst: MarktwertPunkt;
};

/**
 * `null` ohne Kaufpreis oder wenn der Marktwert nur als Spanne bekannt ist (dann verriete jede Veraenderung den wahren Wert).
 * `zugangSaison` ist die Saison des Zugangs beim heutigen Klub.
 */
export function baueMarktwertVerlauf(
  data: Pick<PlayerDetailDrawerData, "purchasePrice" | "marketValue" | "marktwertSpanne" | "marktwertVerlauf" | "seasonHistory">,
  zugangSaison: string | null | undefined,
  laufendeSaison: string | null | undefined,
  /** Spieltag des Kaufs, wenn er in der laufenden Saison liegt: ältere Tage gehören nicht zu „seit dem Kauf“. */
  zugangSpieltag?: number | null,
): MarktwertVerlauf | null {
  const { purchasePrice, marketValue } = data;
  if (purchasePrice == null || marketValue == null || (data.marktwertSpanne && !data.marktwertSpanne.exakt)) return null;
  const zugang = saisonNr(zugangSaison);
  const jetzt = saisonNr(laufendeSaison);
  const frueher: MarktwertPunkt[] = [];
  for (const zeile of data.seasonHistory) {
    const nr = saisonNr(zeile.seasonId);
    if (nr == null || zeile.marketValue == null || zugang == null || jetzt == null || nr < zugang || nr >= jetzt) continue;
    frueher.push({ art: "saisonende", saison: nr, wert: zeile.marketValue });
  }
  frueher.sort((a, b) => a.saison! - b.saison!);
  const ab = zugang != null && zugang === jetzt ? (zugangSpieltag ?? 0) : 0;
  const tage: MarktwertPunkt[] = (data.marktwertVerlauf?.werte ?? []).flatMap((wert, i) => {
    const spieltag = data.marktwertVerlauf!.tage[i];
    return spieltag == null || spieltag < ab ? [] : [{ art: "spieltag" as const, saison: jetzt, spieltag, wert }];
  });
  const punkte: MarktwertPunkt[] = [
    { art: "kauf", saison: zugang, wert: purchasePrice },
    ...frueher,
    ...tage,
    { art: "heute", saison: jetzt, wert: marketValue },
  ];
  return {
    punkte,
    seitKauf: aufEineStelle(aufEineStelle(marketValue) - aufEineStelle(purchasePrice)),
    hoechst: punkte.reduce((a, b) => (b.wert > a.wert ? b : a)),
  };
}

export type Unterschrift = {
  saison: number | null;
  art: "verpflichtet" | "verlaengert";
  teamId: string | null;
  gehalt: number | null;
  laufzeit: number | null;
};

/**
 * Alle gespeicherten Unterschriften eines Spielers (Kaeufe und Verlaengerungen), aelteste zuerst. `laufend` ist die juengste beim
 * heutigen Klub, `fruehere` sind alle davor.
 */
export function baueVertragsVerlauf(
  data: Pick<PlayerDetailDrawerData, "transferHistory" | "teamId" | "playerId">,
  ereignisse: ReadonlyArray<ContractEventRecord> | null | undefined,
): { laufend: Unterschrift | null; fruehere: Unterschrift[] } {
  const alle: Array<Unterschrift & { zeit: string }> = [];
  for (const t of data.transferHistory) {
    if (t.transferType !== "buy") continue;
    alle.push({ saison: saisonNr(t.seasonLabel), art: "verpflichtet", teamId: t.toTeamId, gehalt: t.salary, laufzeit: t.remainingContractLength, zeit: t.happenedAt });
  }
  for (const e of ereignisse ?? []) {
    if (e.playerId !== data.playerId || e.eventType !== "contract_renewed") continue;
    alle.push({ saison: saisonNr(e.seasonId), art: "verlaengert", teamId: e.teamId, gehalt: e.newSalary, laufzeit: e.newLength, zeit: e.timestamp });
  }
  alle.sort((a, b) => (a.saison ?? 0) - (b.saison ?? 0) || a.zeit.localeCompare(b.zeit));
  const unterschriften: Unterschrift[] = alle.map((u) => ({ saison: u.saison, art: u.art, teamId: u.teamId, gehalt: u.gehalt, laufzeit: u.laufzeit }));
  const letzte = unterschriften[unterschriften.length - 1] ?? null;
  const laufend = letzte && letzte.teamId === data.teamId ? letzte : null;
  return { laufend, fruehere: laufend ? unterschriften.slice(0, -1) : unterschriften };
}

/**
 * Rundet Summanden auf zwei Stellen so, dass sie zusammen genau die gerundete Summe ergeben (die Zeilen im Hover muessen aufgehen).
 */
export function rundeSummentreu(werte: ReadonlyArray<number>): { teile: number[]; summe: number } {
  const hundert = werte.map((w) => w * 100);
  const summe = Math.round(hundert.reduce((a, b) => a + b, 0));
  const teile = hundert.map((w) => Math.floor(w));
  let rest = summe - teile.reduce((a, b) => a + b, 0);
  const reihenfolge = hundert.map((w, i) => ({ i, bruch: w - Math.floor(w) })).sort((a, b) => b.bruch - a.bruch);
  for (const { i } of reihenfolge) {
    if (rest <= 0) break;
    teile[i] += 1;
    rest -= 1;
  }
  return { teile: teile.map((t) => t / 100), summe: summe / 100 };
}
