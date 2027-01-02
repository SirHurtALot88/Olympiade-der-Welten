/**
 * KREDITGELD (Chris 01.01.: "kredit soll nutzbar sein fuer transfers etc. der puffer wird mit einkommen aus der GuV gefuellt").
 *
 * Ein neuer Kredit ist ein eigener Posten: zu 100 % frei fuer Abloesen und Gebaeude, ohne Vorstandsquote, Ruecklage oder frueheren Ueberzug.
 * Der Posten steht am Kredit (`LoanRecord.kreditGeld`), Kredite ohne ihn (alte, Saison-, Not- und Auffuell-Kredite) rechnen wie bisher.
 * Verbraucht wird er zuerst: jede Abloese, jedes Handgeld und jeder Bau ab Aufnahme zehrt ihn auf, bevor der normale Topf belastet wird.
 * Nichts wird fortgeschrieben; der Verbrauch ist aus den Buchungen ab der Aufnahme-Saison gerechnet und laeuft ueber den Saisonwechsel weiter.
 * Rein: keine Abhaengigkeit von `loan-service` oder dem Vorstandsbudget.
 */
import type { GameState, LoanRecord } from "@/lib/data/olyDataTypes";
import { abloeseSaisonNr, barBezahltBeiKauf, ratenBelegung, ratenGebuchtInSaison } from "@/lib/finance/abloese-raten";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** `OLY_KREDIT_GELD=alt`: neue Kredite ohne Posten. `alt-sofort`: auch vorhandene Posten gelten nicht. */
export function kreditGeldModus(env: Record<string, string | undefined> = typeof process === "undefined" ? {} : process.env): "neu" | "alt" | "alt-sofort" {
  const wert = env.OLY_KREDIT_GELD?.trim();
  return wert === "alt" || wert === "alt-sofort" ? wert : "neu";
}

/** Was ein Klub in den Saisons `von` bis `bis` fuer Abloesen und Gebaeude ausgegeben hat (dieselben Buchungen wie der Vorstandstopf). */
function ausgaben(gameState: GameState, teamId: string, von: number, bis: number): number {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  const dabei = (seasonId: string) => {
    const n = abloeseSaisonNr(seasonId);
    return n >= von && n <= bis;
  };
  let summe = 0;
  for (const e of gameState.transferHistory ?? []) {
    if (e.transferType === "buy" && e.toTeamId === teamId && dabei(e.seasonId)) summe += barBezahltBeiKauf(e) + (e.handgeld ?? 0);
  }
  for (const z of gameState.seasonState?.klubZahlungen ?? []) {
    if (z.vonTeamId === teamId && z.art !== "leihe_gehaltsausgleich" && z.art !== "leihe_kaufoption" && dabei(z.seasonId)) summe += z.betrag;
  }
  for (const ev of gameState.seasonState?.facilityEvents ?? []) {
    if (ev.teamId === teamId && !ev.ausUeberschuss && Number.isFinite(ev.cost) && dabei(ev.seasonId)) summe += ev.cost;
  }
  for (let n = von; n <= Math.min(bis, jetzt); n += 1) {
    if (n === jetzt) {
      const raten = ratenBelegung(gameState, teamId);
      summe += raten.gebuchtDieseSaison + raten.offenDieseSaison;
    } else summe += ratenGebuchtInSaison(gameState, teamId, gameState.season.id.replace(/\d+/, String(n))).ausgabe;
  }
  return summe;
}

/** Der Posten eines Kredits, der JETZT aufgenommen wird. */
export function neuesKreditGeld(gameState: GameState, teamId: string, betrag: number): NonNullable<LoanRecord["kreditGeld"]> {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  return { betrag: r2(betrag), ausgegebenStart: r2(ausgaben(gameState, teamId, jetzt, jetzt)) };
}

export type KreditGeldStand = {
  /** Noch freies Kreditgeld (C). */
  offen: number;
  /** Davon schon durch Ausgaben des laufenden Topfs verbraucht: dieser Teil der Ausgaben belastet den normalen Topf nicht. */
  verbrauchtImTopf: number;
  /** Je Kredit der bisher verbrauchte Teil. */
  verbrauchtJeKredit: ReadonlyMap<string, number>;
};

const LEER: KreditGeldStand = { offen: 0, verbrauchtImTopf: 0, verbrauchtJeKredit: new Map() };

/** `imTopf` = was der laufende Vorstandstopf als ausgegeben zaehlt (Fenster-Topf: nur seit dem Fenster). */
export function kreditGeldStand(gameState: GameState, teamId: string, imTopf = 0): KreditGeldStand {
  if (kreditGeldModus() === "alt-sofort") return LEER;
  const kredite = (gameState.seasonState?.loans ?? []).filter((l) => l.borrowerTeamId === teamId && l.kreditGeld && l.kreditGeld.betrag > 0);
  if (kredite.length === 0) return LEER;
  const jetzt = abloeseSaisonNr(gameState.season.id);
  const erste = Math.min(...kredite.map((l) => abloeseSaisonNr(l.originatedSeasonId)));
  const gesamt = ausgaben(gameState, teamId, erste, jetzt);
  const posten = kredite
    .map((kredit) => {
      const ab = abloeseSaisonNr(kredit.originatedSeasonId);
      return {
        kredit,
        start: (ab > erste ? ausgaben(gameState, teamId, erste, ab - 1) : 0) + kredit.kreditGeld!.ausgegebenStart,
        // Ein zurueckgezahlter Kredit zaehlt Ausgaben nur bis zu seiner letzten Saison, danach ist sein Posten zu.
        ende: kredit.status === "paid" && kredit.bezahltSaisonId ? ausgaben(gameState, teamId, erste, abloeseSaisonNr(kredit.bezahltSaisonId)) : Infinity,
      };
    })
    .sort((a, b) => a.start - b.start);
  const verteile = (ausgegeben: number) => {
    let zeiger = 0;
    let summe = 0;
    const je = new Map<string, number>();
    for (const { kredit, start, ende } of posten) {
      const ab = Math.max(zeiger, start);
      const genutzt = Math.min(kredit.kreditGeld!.betrag, Math.max(0, Math.min(ausgegeben, ende) - ab));
      zeiger = ab + genutzt;
      summe += genutzt;
      je.set(kredit.loanId, r2(genutzt));
    }
    return { summe, je };
  };
  const heute = verteile(gesamt);
  const offen = posten.reduce((s, { kredit }) => s + (kredit.status === "paid" ? 0 : kredit.kreditGeld!.betrag - (heute.je.get(kredit.loanId) ?? 0)), 0);
  const vorher = verteile(gesamt - Math.max(0, imTopf)).summe;
  return { offen: r2(Math.max(0, offen)), verbrauchtImTopf: r2(Math.max(0, heute.summe - vorher)), verbrauchtJeKredit: heute.je };
}

/** Vorzeitige Rueckzahlung: das zurueckgezahlte Geld ist nicht mehr frei. Schon Verbrauchtes bleibt. */
export function kreditGeldNachRueckzahlung(gameState: GameState, kredit: LoanRecord, tilgung: number): LoanRecord["kreditGeld"] {
  if (!kredit.kreditGeld) return undefined;
  const genutzt = kreditGeldStand(gameState, kredit.borrowerTeamId).verbrauchtJeKredit.get(kredit.loanId) ?? 0;
  return { ...kredit.kreditGeld, betrag: r2(Math.max(genutzt, kredit.kreditGeld.betrag - tilgung)) };
}
