/**
 * SPONSORENTERMIN IM POSTFACH (26.12., Spur Menschen M11a). Offene Termine eines menschlichen Teams und, nur mit dem Teil "sponsortermin"
 * (neue Spiele): der offene Termin steht bei den Entscheidungen, die letzte Gelegenheit kommt als wieder ungelesene Meldung, und das
 * Postfach sagt, wenn die KI ohne Antwort entschieden hat.
 * Ohne den Teil bleiben die Meldungen wie bisher.
 */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { SPONSOR_TERMIN_TEIL, sponsorTermine, terminLetzteGelegenheit } from "@/lib/sponsors/sponsor-topf-termine";
import type { SponsorTermin } from "@/lib/sponsors/sponsor-topf-typen";

export const SPONSOR_TERMIN_QUELLE = "sponsor_topf_termin";
export const SPONSOR_TERMIN_KI_QUELLE = "sponsor_topf_termin_ki";

type Input = { saveId: string; gameState: GameState; teamId: string; teamName: string; createdAt: string };

const betragText = (betrag: number) => betrag.toFixed(1).replace(".", ",");

/** Was die KI getan hat, mit Geld und Spieler. */
function entschiedenText(gameState: GameState, termin: SponsorTermin): string {
  const name = gameState.players.find((p) => p.id === termin.spielerId)?.name;
  const form = name ? ` ${name} hat dafür eine Form-Stufe weniger.` : "";
  if (termin.status === "zugesagt") return `Die KI hat zugesagt: +${betragText(termin.betrag)} C.${form}`;
  if (termin.status === "truhe") return `Die KI hat eine Eisentruhe statt ${betragText(termin.betrag)} C genommen.${form}`;
  return "Die KI hat abgesagt: kein Geld, die Form bleibt, wie sie ist.";
}

export function buildSponsorTerminMeldungen(input: Input): GameInboxItem[] {
  const { saveId, gameState, teamId, teamName, createdAt } = input;
  const rechtzeitig = menschenTeilAktiv(gameState, SPONSOR_TERMIN_TEIL);
  const basis = {
    saveId,
    seasonId: gameState.season.id,
    teamId,
    category: "sponsor" as const,
    status: "open" as const,
    targetView: "prize",
    createdAt,
  };
  const items: GameInboxItem[] = [];
  for (const termin of sponsorTermine(gameState, teamId)) {
    if (termin.status === "offen") {
      const letzte = rechtzeitig && terminLetzteGelegenheit(gameState, termin);
      const benannt = (rechtzeitig && gameState.players.find((p) => p.id === termin.spielerId)?.name) || "ein benannter Spieler";
      const angebot = `Zusagen bringt ${betragText(termin.betrag)} C, ${benannt} hat dafür am nächsten Spieltag eine Form-Stufe weniger.`;
      items.push({
        ...basis,
        itemId: `sponsor_termin:${saveId}:${termin.id}${letzte ? ":letzte" : ""}`,
        // Offene Entscheidung: mit der Regel steht sie bei „Vor dem Spieltag“, solange sie offen ist (haelt den Spieltag nie auf).
        severity: rechtzeitig ? "warning" : "info",
        title: letzte ? "Sponsorentermin: letzte Gelegenheit" : "Sponsorentermin",
        description: letzte
          ? `${teamName}: ${angebot} Ohne Antwort entscheidet beim nächsten Spieltagsabschluss die KI.`
          : `${teamName}: ${angebot} Ohne Antwort entscheidet nach zwei Spieltagen die KI.`,
        targetParams: { team: teamId, panel: "sponsor-choice", sponsorTerminId: termin.id, ...(letzte ? { letzteGelegenheit: true } : {}) },
        ctaLabel: "Termin beantworten",
        source: SPONSOR_TERMIN_QUELLE,
      });
    } else if (rechtzeitig && termin.ohneAntwort) {
      items.push({
        ...basis,
        itemId: `sponsor_termin_ki:${saveId}:${termin.id}`,
        severity: "info",
        title: "Sponsorentermin: Die KI hat entschieden",
        description: `${teamName}: Auf den Termin nach Spieltag ${termin.nachSpieltag} kam keine Antwort. ${entschiedenText(gameState, termin)}`,
        targetParams: { team: teamId, panel: "sponsor-choice" },
        ctaLabel: "Sponsor ansehen",
        source: SPONSOR_TERMIN_KI_QUELLE,
      });
    }
  }
  return items;
}
