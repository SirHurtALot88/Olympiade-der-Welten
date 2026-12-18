/**
 * KI-KREDITANFRAGEN LESEN (18.12.): was das Postfach des Gebers von einer Anfrage zeigt. Leichtgewichtig und ohne Rechenweg
 * (kein Import der KI-Kreditentscheidung), damit das Postfach im Browser nichts davon mitladen muss. Gebaut wird die Anfrage in
 * `lib/ai/ki-kredit-anfrage.ts`; Regel und Stempel in `lib/resolve/ki-kredit-anfrage.ts`.
 */
import type { GameState, KiKreditAnfrageRecord } from "@/lib/data/olyDataTypes";

/** Quelle der Postfach-Meldung. */
export const KI_KREDIT_ANFRAGE_QUELLE = "ki_kredit_anfrage";

const zahl = (wert: number) => (Math.round(wert * 10) / 10).toFixed(1).replace(".", ",");
const prozent = (satz: number) => `${(Math.round(satz * 1000) / 10).toFixed(1).replace(".", ",")} %`;

/** Anfragen der laufenden Saison an dieses Team (offene und beantwortete). */
export function kiKreditAnfragenFuerGeber(gameState: GameState, lenderTeamId: string): KiKreditAnfrageRecord[] {
  return (gameState.seasonState.kiKreditAnfragen ?? []).filter(
    (anfrage) => anfrage.lenderTeamId === lenderTeamId && anfrage.seasonId === gameState.season.id,
  );
}

function teamName(gameState: GameState, teamId: string): string {
  return gameState.teams.find((team) => team.teamId === teamId)?.name ?? teamId;
}

/** Titel und Text der Meldung. Nur Fakten; was ein Wert heisst, steht in der Hover-Erklaerung (`kiKreditAnfrageHover`). */
export function kiKreditAnfrageTexte(gameState: GameState, anfrage: KiKreditAnfrageRecord): { titel: string; text: string } {
  const kreditnehmer = teamName(gameState, anfrage.borrowerTeamId);
  const bedingungen = `${zahl(anfrage.principal)} C, ${anfrage.termSeasons} ${anfrage.termSeasons === 1 ? "Saison" : "Saisons"}, ${prozent(anfrage.interestRatePerSeason)} Zins, ${zahl(anfrage.gesamtZinsen)} C Zinsen für dich.`;
  if (anfrage.status === "offen") {
    return { titel: `Kreditanfrage: ${kreditnehmer} bittet um ${zahl(anfrage.principal)} C`, text: `${kreditnehmer} fragt: ${bedingungen}` };
  }
  const ausgang =
    anfrage.status === "angenommen"
      ? "Du hast angenommen, der Kredit läuft."
      : anfrage.status === "abgelehnt"
        ? "Du hast abgelehnt."
        : "Die Frist ist abgelaufen.";
  const folge =
    anfrage.status === "angenommen"
      ? ""
      : anfrage.ergebnis === "anderswo"
        ? ` ${kreditnehmer} hat sich das Geld bei ${anfrage.anderswoVon ?? "einem anderen Geber"} geliehen.`
        : anfrage.ergebnis === "bedarf_entfallen"
          ? ` ${kreditnehmer} braucht den Kredit nicht mehr.`
          : ` ${kreditnehmer} hat keinen Kredit bekommen.`;
  return { titel: `Kreditanfrage von ${kreditnehmer}: ${zahl(anfrage.principal)} C`, text: `${bedingungen} ${ausgang}${folge}` };
}

/** Was die Hover-Erklaerung braucht; steht auch in `targetParams` der Postfach-Meldung, damit die Oberflaeche keinen Spielstand lesen muss. */
export type KiKreditAnfrageHoverDaten = {
  kreditnehmer: string;
  betrag: number;
  zins: number;
  zinsen: number;
  andererZins: number;
  andereZinsen: number;
};

export function kiKreditAnfrageHoverDaten(gameState: GameState, anfrage: KiKreditAnfrageRecord): KiKreditAnfrageHoverDaten {
  return {
    kreditnehmer: teamName(gameState, anfrage.borrowerTeamId),
    betrag: anfrage.principal,
    zins: anfrage.interestRatePerSeason,
    zinsen: anfrage.gesamtZinsen,
    andererZins: anfrage.andererSatz,
    andereZinsen: anfrage.andereZinsen,
  };
}

/** Erklaerungen nur als Hover (Chris, 18.12.): warum die Anfrage kommt und was Annehmen und Ablehnen bewirken. */
export function kiKreditAnfrageHover(daten: KiKreditAnfrageHoverDaten) {
  return {
    anfrage: `${daten.kreditnehmer} bekäme sonst ${prozent(daten.andererZins)} Zins (${zahl(daten.andereZinsen)} C Zinsen insgesamt). Bei dir zahlt es ${prozent(daten.zins)}, du bekommst ${zahl(daten.zinsen)} C Zinsen.`,
    annehmen: `Die ${zahl(daten.betrag)} C gehen von deiner Kasse an ${daten.kreditnehmer}. Es kommen die Raten mit Zinsen zurück. Geht nur, solange deine Kasse über dem Sicherheitspuffer bleibt.`,
    ablehnen: `Bei dir passiert nichts. ${daten.kreditnehmer} leiht sich das Geld beim nächstbesten Angebot. Ohne Antwort bis zum Abschluss des Spieltags läuft es genauso.`,
  };
}

export { prozent as kiKreditProzent, zahl as kiKreditZahl };
