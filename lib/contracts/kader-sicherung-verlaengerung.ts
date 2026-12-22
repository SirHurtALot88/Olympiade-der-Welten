/**
 * KADER_SICHERUNG am Vertragsende (22.12., Regel `lib/resolve/kader-sicherung.ts`): die Ruecklage entscheidet nicht, ob ein eigener Spieler bleibt
 * (Chris 22.12.: „eigene verlaengern darf davon niemals geblockt sein“; bei Engpaessen ueberbrueckt ein Kredit). Die KI waehlt trotzdem:
 *  1. Wen sie behalten will und wo nur die Kasse fehlte, den behaelt sie, guenstigste zuerst, solange die JAHRESRECHNUNG aufgeht: Gehalt dieses Jahres
 *     hoechstens feste Einnahmen + Kasse + normaler Kreditrahmen (`jahresRahmenFuer`). Keine Prozentgrenze (Chris 22.12.).
 *  2. Fehlen dann noch Spieler bis zum Ziel (12), behaelt sie die guenstigen dazu, auch ueber die Jahresrechnung hinaus (den Fehlbetrag traegt ein Kredit,
 *     notfalls der Notkredit). „Die teuersten vielleicht [gehen lassen], guenstige kann ich ja behalten.“
 * Den Rest fuellt der Notkader mit Vertragslosen (`lib/ai/ai-notkader-service.ts`). Rein, ohne Speicherzugriff.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { pruefeKreditAufnahme } from "@/lib/finance/kredit-pruefung";
import { berechneKreditRahmen, isDefaultedDebtBorrowBlocked } from "@/lib/finance/loan-service";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { kaderSicherungAktivFuer, kaderSicherungZiel } from "@/lib/resolve/kader-sicherung";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";

/** Die Grenze zwischen „guenstig“ und „teuer“: das mittlere Jahresgehalt (Median) aller Kaderspieler der Liga. */
export function guenstigGrenze(gameState: GameState): number {
  const gehaelter = gameState.rosters
    .map((entry) => entry.salary ?? 0)
    .filter((gehalt) => gehalt > 0)
    .sort((links, rechts) => links - rechts);
  if (gehaelter.length === 0) return Number.POSITIVE_INFINITY;
  const mitte = Math.floor(gehaelter.length / 2);
  return gehaelter.length % 2 ? gehaelter[mitte]! : (gehaelter[mitte - 1]! + gehaelter[mitte]!) / 2;
}

/**
 * Jahresrechnung: so viel Gehalt traegt ein Team in diesem Jahr, ohne den Notkredit zu brauchen: feste Einnahmen + Kasse (auch im Minus) + normaler
 * Kreditrahmen. Der Kreditrahmen zaehlt nur, wenn das Team ihn auch bekaeme (kein geplatzter Kredit, keine Sparauflage, Schuldendienst nicht schon ueber der Grenze).
 */
export function jahresRahmenFuer(gameState: GameState, teamId: string): number {
  const kasse = gameState.teams.find((entry) => entry.teamId === teamId)?.cash ?? 0;
  const kredit =
    !isDefaultedDebtBorrowBlocked(gameState, teamId) && pruefeKreditAufnahme(gameState, teamId, 0).ok ? berechneKreditRahmen(gameState, teamId).frei : 0;
  return festeEinnahmenFuer(gameState, teamId) + kasse + kredit;
}

export type KaderSicherungKandidat = {
  rosterId: string;
  teamId: string;
  /** Bleibt der Spieler nach dem Tick im Kader (Vertrag laeuft weiter, Mensch entscheidet, KI verlaengert ohnehin)? */
  bleibt: boolean;
  /** Jahresgehalt, mit dem er bleibt (0, wenn er nicht bleibt). */
  gehaltDanach: number;
  /** Nur fuer auslaufende KI-Vertraege: das verlangte Jahresgehalt, `null` wenn er nicht verlaengert (Moral, Laufzeit, Verkauf geplant). */
  verlaengerungsGehalt: number | null;
  /** Die KI wollte ihn behalten, es fehlte nur das Geld in der Kasse. */
  nurKasseFehlt: boolean;
};

/** Welche auslaufenden Vertraege (Kader-Ids) zusaetzlich um ein Jahr verlaengert werden. */
export function waehleKaderSicherungVerlaengerungen(gameState: GameState, kandidaten: readonly KaderSicherungKandidat[]): Set<string> {
  const gewaehlt = new Set<string>();
  if (!kaderSicherungAktivFuer(gameState)) return gewaehlt;
  const ziel = kaderSicherungZiel(pflichtKaderFuer(gameState));
  const jeTeam = new Map<string, KaderSicherungKandidat[]>();
  for (const kandidat of kandidaten) jeTeam.set(kandidat.teamId, [...(jeTeam.get(kandidat.teamId) ?? []), kandidat]);
  const grenze = guenstigGrenze(gameState);
  for (const [teamId, eintraege] of jeTeam) {
    const offen = eintraege
      .filter((entry) => !entry.bleibt && entry.verlaengerungsGehalt != null)
      .sort((links, rechts) => links.verlaengerungsGehalt! - rechts.verlaengerungsGehalt!);
    if (offen.length === 0) continue;
    const rahmen = jahresRahmenFuer(gameState, teamId);
    let kader = eintraege.filter((entry) => entry.bleibt).length;
    let gehalt = eintraege.reduce((summe, entry) => summe + entry.gehaltDanach, 0);
    const nimm = (entry: KaderSicherungKandidat) => {
      gewaehlt.add(entry.rosterId);
      kader += 1;
      gehalt += entry.verlaengerungsGehalt!;
    };
    for (const entry of offen) if (entry.nurKasseFehlt && gehalt + entry.verlaengerungsGehalt! <= rahmen) nimm(entry);
    for (const entry of offen) if (kader < ziel && !gewaehlt.has(entry.rosterId) && entry.verlaengerungsGehalt! <= grenze) nimm(entry);
  }
  return gewaehlt;
}

export type SicherungsLaufzeitKandidat = {
  rosterId: string;
  teamId: string;
  bleibt: boolean;
  /** Bleibt er, endet sein Vertrag dann schon mit der naechsten Saison? (bei gesicherten immer ja) */
  endetNaechsteSaison: boolean;
  gesichert: boolean;
  alter: number | null;
};

/**
 * VERLAENGERUNG-PLAN (22.12., PM): bei keinem Klub soll mehr als der halbe Kader in derselben Saison auslaufen. Gesicherte Verlaengerungen sind sonst immer ein
 * Jahr; ist es damit mehr als die Haelfte, bekommen die juengsten davon zwei. Ab 34 bleibt es bei einem Jahr.
 */
export function waehleSicherungMitZweiJahren(gameState: GameState, kandidaten: readonly SicherungsLaufzeitKandidat[]): Set<string> {
  const lang = new Set<string>();
  if (!verlaengerungPlanAktivFuer(gameState)) return lang;
  for (const teamId of new Set(kandidaten.map((k) => k.teamId))) {
    const bleibende = kandidaten.filter((k) => k.teamId === teamId && (k.bleibt || k.gesichert));
    const zuViele = bleibende.filter((k) => k.gesichert || k.endetNaechsteSaison).length - Math.floor(bleibende.length / 2);
    if (zuViele <= 0) continue;
    bleibende
      .filter((k) => k.gesichert && (k.alter ?? 0) < 34)
      .sort((a, b) => (a.alter ?? 0) - (b.alter ?? 0) || a.rosterId.localeCompare(b.rosterId))
      .slice(0, zuViele)
      .forEach((k) => lang.add(k.rosterId));
  }
  return lang;
}
