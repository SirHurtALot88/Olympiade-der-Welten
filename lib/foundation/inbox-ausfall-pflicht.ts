/**
 * ROTE PFLICHT-MELDUNGEN IM POSTFACH: Verletzung und Sperre (Chris, 16.12.).
 *
 * „Wie beim Football Manager: bei Sperre und bei Verletzungen führt die Leertaste in die Inbox, zu den rot markierten Meldungen,
 * die man erst lesen muss, damit man weiß: den kann ich nächstes Mal nicht einsetzen.“
 *
 * WAS ENTSTEHT: nach einem gewerteten Spieltag je Spieler des eigenen (menschlichen) Teams eine Meldung
 *  - `ausfall_verletzung`: der Spieler hat sich an diesem Spieltag verletzt (Grund, wie viele Spieltage, wann zurück),
 *  - `ausfall_sperre`: der Spieler ist am nächsten Spieltag gesperrt (Rote Karte oder fünfte Gelbe, `kartenKonto`).
 * KI-Teams bekommen nichts (sie setzen ihre Einsatzliste ohnehin ohne Gesperrte und Verletzte auf).
 *
 * ROT BLEIBT ROT, ANHALTEN NUR, WENN ES BRENNT (02.01., ergänzt den 16.12.): ungelesen ist die Meldung rot markiert
 * (`targetParams.rot`). `critical` (hält „Weiter“ an) ist sie nur, wenn der Verletzte oder Gesperrte in der offenen Aufstellung steht;
 * fehlt eine Stammkraft und bleibt ihr Platz leer, hält die Meldung „Aufstellung fehlt“ auf. Sonst `warning`. Sobald gelesen (`seasonState.inboxGelesen`), ist sie `info`. Eine Quelle für Postfach,
 * Taktgeber und Weiter-Knopf: der Schweregrad wird hier beim Bauen aus dem Gelesen-Stand abgeleitet, nicht in jedem Verbraucher einzeln.
 *
 * Reine Funktionen, kein React, keine Wertungsänderung: gelesen werden nur schon vorhandene Daten (`getPlayerAvailabilityView`, `sperreFuer`).
 */
import { nachfolgerKommt } from "@/lib/resolve/menschen-regel";
import type { GameInboxItem, GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { INJURY_UNAVAILABLE_MATCHDAYS, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { gelesenIdsFuer, inboxBesitzerFuerTeam } from "@/lib/foundation/inbox-gelesen";
import { sperreFuer } from "@/lib/resolve/schiri-karten";
import { istSportinvalide } from "@/lib/alter/karriere-aus-lesen";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";

export const AUSFALL_PFLICHT_QUELLE = "ausfall_pflicht";

export type AusfallArt = "verletzung" | "sperre";

type AusfallEingabe = {
  saveId: string;
  gameState: GameState;
  team: Team;
  roster: RosterEntry[];
  playerById: Map<string, Player>;
  controlMode: string;
  createdAt: string;
  /** Offene Aufstellung dieses Spieltags; steht der Ausfall darin, hält die Meldung „Weiter“ an. */
  lineupDraft?: { entries: ReadonlyArray<{ playerId?: string | null; activePlayerId?: string | null }> } | null;
};

/** Ist das eine Pflicht-Meldung zum Lesen (Verletzung oder Sperre)? */
export function istAusfallPflicht(item: Pick<GameInboxItem, "source">): boolean {
  return item.source === AUSFALL_PFLICHT_QUELLE;
}

/**
 * Meldungen, die „Weiter“ bis zum Öffnen anhalten: nur noch die offene Abschluss-Bestätigung (sie verfällt ohne Antwort).
 * Reine Lese-Briefe (Verletzung, Sperre, fertiges Suchprofil) zählen seit 02.01. nicht mehr dazu.
 */
export function istLesePflicht(item: Pick<GameInboxItem, "source">): boolean {
  return item.source === "abschluss_bestaetigung";
}

/** Ungelesene Pflicht-Meldung: die Leertaste geht erst nach dem Lesen weiter. */
export function istOffeneAusfallPflicht(item: Pick<GameInboxItem, "source" | "severity" | "status">): boolean {
  return (istLesePflicht(item) || istAusfallPflicht(item)) && item.status === "open" && item.severity === "critical";
}

function spieltagNummer(gameState: GameState, matchdayId: string | null | undefined): number | null {
  if (!matchdayId) return null;
  const index = gameState.season.matchdayIds?.findIndex((id) => id === matchdayId) ?? -1;
  return index >= 0 ? index + 1 : null;
}

function spieltagWort(anzahl: number) {
  return anzahl === 1 ? "1 Spieltag" : `${anzahl} Spieltage`;
}

/**
 * Meldungen zu neuen Ausfällen des Teams. `gelesen` kommt vom Besitzer des Teams (je Manager getrennt); ungelesen = `critical`.
 * Nur für menschlich gesteuerte Teams; ohne gewerteten Spieltag in der Saison gibt es keine Verletzungsmeldung, eine Sperre aus der Vorsaison schon.
 */
export function buildAusfallPflichtMeldungen(input: AusfallEingabe): GameInboxItem[] {
  if (input.controlMode !== "manual") return [];
  const { gameState, team } = input;
  const seasonId = gameState.season.id;
  const matchdayId = gameState.matchdayState.matchdayId;
  const gelesen = gelesenIdsFuer(gameState, inboxBesitzerFuerTeam(gameState, team.teamId));
  const letztGewertet = [...(gameState.seasonState.matchdayResults ?? [])]
    .reverse()
    .find((ergebnis) => ergebnis.status === "preview_applied" && ergebnis.seasonId === seasonId);
  const items: GameInboxItem[] = [];
  // Ist Disziplin 1 schon gewertet, steht die Aufstellung fest: kein Halt, den niemand auflösen kann.
  const festgelegt = (gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === seasonId && r.matchdayId === matchdayId);

  const lege = (
    art: AusfallArt,
    spieler: Player,
    itemId: string,
    inhalt: { title: string; description: string; spieltage: number; zurueck: string | null; grund: string; details?: string; /** Ausfall als Text, bei benannter Verletzung eine Spanne. */ dauerText?: string },
  ) => {
    // Steht er noch in der offenen Aufstellung, muss er ersetzt werden: dann hält die Meldung an. Eine gelesene Verletzung übernimmt
    // die Karte „Verletzter Spieler“, eine Sperre hat keine zweite Meldung und hält auch gelesen.
    const haelt = !festgelegt && (art === "sperre" || !gelesen.has(itemId)) &&
      (input.lineupDraft?.entries.some((e) => e.playerId === spieler.id || e.activePlayerId === spieler.id) ?? false);
    items.push({
      itemId,
      saveId: input.saveId,
      seasonId,
      matchday: matchdayId,
      teamId: team.teamId,
      playerId: spieler.id,
      category: "warning",
      severity: haelt ? "critical" : gelesen.has(itemId) ? "info" : "warning",
      title: inhalt.title,
      description: inhalt.description,
      ctaLabel: "Zur Einsatzliste",
      targetView: "lineup",
      targetParams: {
        team: team.teamId,
        player: spieler.id,
        art,
        grund: inhalt.grund,
        ...(gelesen.has(itemId) && !haelt ? {} : { rot: true }),
        spieltage: inhalt.spieltage,
        zurueck: inhalt.zurueck,
        ...(inhalt.details ? { details: inhalt.details } : {}),
        ...(inhalt.dauerText ? { dauerText: inhalt.dauerText } : {}),
      },
      status: "open",
      createdAt: input.createdAt,
      source: AUSFALL_PFLICHT_QUELLE,
    });
  };

  for (const eintrag of input.roster) {
    const spieler = input.playerById.get(eintrag.playerId);
    if (!spieler) continue;

    const sicht = getPlayerAvailabilityView(gameState, eintrag.playerId, team.teamId, matchdayId);

    // Sperre: gilt am kommenden Spieltag (Rot oder fünfte Gelbe, ein Spieltag).
    const sperre = sperreFuer(gameState, eintrag.playerId, matchdayId);
    if (sperre) {
      const grund = sperre.grund === "bestechung" ? "Schiri bestochen" : sperre.grund === "rot" ? "Rote Karte" : "Fünfte Gelbe Karte";
      const nummer = spieltagNummer(gameState, matchdayId);
      const zurueck = nummer != null && nummer < (gameState.season.matchdayIds?.length ?? 0) ? `Spieltag ${nummer + 1}` : null;
      lege(
        "sperre",
        spieler,
        `ausfall_sperre:${input.saveId}:${seasonId}:${team.teamId}:${eintrag.playerId}:${sperre.gebuchtSaisonId}:${sperre.gebuchtMatchdayId}`,
        {
          title: `Gesperrt: ${spieler.name}`,
          description: `${spieler.name} ist wegen ${sperre.grund === "bestechung" ? "der Schiri-Bestechung" : sperre.grund === "rot" ? "der Roten Karte" : "der fünften Gelben Karte"} am nächsten Spieltag gesperrt (1 Spieltag) und kann nicht eingesetzt werden. Training und Moral laufen weiter.`,
          spieltage: 1,
          zurueck,
          grund,
        },
      );
    }

    // Verletzung: neu an dem Spieltag, der zuletzt gewertet wurde. Ältere Ausfälle melden weiter die Karten „Verletzter Spieler“.
    if (
      sicht.injuryStatus === "injured" &&
      sicht.isUnavailable &&
      letztGewertet &&
      sicht.injuredAtMatchdayId === letztGewertet.matchdayId &&
      (!sicht.injuredAtSeasonId || sicht.injuredAtSeasonId === seasonId)
    ) {
      const vonNummer = spieltagNummer(gameState, sicht.injuredAtMatchdayId);
      const bisNummer = spieltagNummer(gameState, sicht.injuryUntilMatchday);
      // V3: mit benannter Verletzung nennt die Meldung Name, Schwere und Ursache; ohne (alter Regelstand) bleibt der Text wie bisher.
      const angabe = verletzungsAngabeFuer(gameState, eintrag.playerId);
      const bisSaisonende = angabe != null && angabe.spanne == null;
      // Unbenannt (alter Regelstand) dauert immer einen Spieltag; benannt steht nur die Spanne da.
      const gebucht = vonNummer != null && bisNummer != null && bisNummer > vonNummer ? bisNummer - vonNummer : INJURY_UNAVAILABLE_MATCHDAYS;
      const spieltage = angabe ? (angabe.spanne?.max ?? 0) : gebucht;
      const rueckNummer = vonNummer != null ? vonNummer + gebucht + 1 : null;
      const zurueck = angabe ? angabe.zurueckText : rueckNummer != null && rueckNummer <= (gameState.season.matchdayIds?.length ?? 0) ? `Spieltag ${rueckNummer}` : null;
      const dauerText = angabe ? angabe.restText.replace(/^noch /, "") : spieltagWort(gebucht);
      const karriereAus = istSportinvalide(gameState, eintrag.playerId);
      lege(
        "verletzung",
        spieler,
        `ausfall_verletzung:${input.saveId}:${seasonId}:${team.teamId}:${eintrag.playerId}:${sicht.injuredAtMatchdayId}`,
        {
          title: karriereAus ? `Karriereende: ${spieler.name}${angabe ? ` (${angabe.diagnose})` : ""}` : angabe ? `Verletzt: ${spieler.name} (${angabe.diagnose})` : `Verletzt: ${spieler.name}`,
          description: karriereAus
            ? `${spieler.name}${angabe ? `: ${angabe.diagnose} (${angabe.schwereName}, ${angabe.ursacheText})` : " hat sich schwer verletzt"}. Die Karriere ist vorbei: kein Einsatz mehr, Gehalt bis Saisonende, danach endet der Vertrag ohne Kosten.${nachfolgerKommt(gameState) ? " Zur neuen Saison kommt ein Nachfolger." : ""}`
            : `${
            angabe ? `${spieler.name}: ${angabe.diagnose} (${angabe.schwereName}, ${angabe.ursacheText}). ${spieler.name} fällt ` : `${spieler.name} hat sich verletzt und fällt `
          }${dauerText} aus${zurueck && !bisSaisonende ? ` (wieder einsetzbar ab ${zurueck})` : ""}. In dieser Zeit steht ${spieler.name} nicht für die Einsatzliste zur Verfügung und trainiert nicht.`,
          spieltage,
          dauerText,
          zurueck: bisSaisonende ? null : zurueck,
          grund: angabe ? angabe.diagnose : "Verletzung",
          ...(angabe ? { details: `${angabe.schwereName} · ${angabe.ursacheText}` } : {}),
        },
      );
    }
  }
  return items;
}
