/**
 * KADER_SICHERUNG am Vertragsende (22.12., Regel `lib/resolve/kader-sicherung.ts`): die Ruecklage entscheidet nicht, ob ein eigener Spieler bleibt
 * (Chris 22.12.: „eigene verlaengern darf davon niemals geblockt sein“; bei Engpaessen ueberbrueckt ein Kredit). Die KI waehlt trotzdem:
 *  1. Wen sie behalten will und wo nur die Kasse fehlte, den behaelt sie, guenstigste zuerst, solange die Gehaelter bei hoechstens 110 % der festen Einnahmen bleiben.
 *  2. Fehlen dann noch Spieler bis zum Ziel (12), behaelt sie die guenstigen dazu. „Die teuersten vielleicht [gehen lassen], guenstige kann ich ja behalten.“
 * Den Rest fuellt der Notkader mit Vertragslosen (`lib/ai/ai-notkader-service.ts`). Rein, ohne Speicherzugriff.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { KADER_SICHERUNG_GEHALT_RAHMEN, kaderSicherungAktivFuer, kaderSicherungZiel } from "@/lib/resolve/kader-sicherung";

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
    const feste = festeEinnahmenFuer(gameState, teamId);
    const rahmen = feste > 0 ? feste * KADER_SICHERUNG_GEHALT_RAHMEN : Number.POSITIVE_INFINITY;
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
