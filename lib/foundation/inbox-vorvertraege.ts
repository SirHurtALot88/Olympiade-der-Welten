/**
 * POSTFACH-MELDUNGEN „Vorvertrag“ (22.12., Stempel `vorvertrag`, Doku `docs/regeln/vorvertrag.md`). Aus `seasonState.vorvertraege` abgeleitet, kein eigener Zustand.
 *   - Eigener Spieler wird angesprochen: EINE offene „Handeln“-Meldung je Spieler mit allen Geboten und Frist (`ACT_SOURCES`, verlaengern geht dagegen).
 *   - Eigener Spieler hat unterschrieben bzw. eigenes Angebot angenommen/abgelehnt: Info unter „Erledigt“.
 * Info-Schwere: haelt nie einen Spieltag auf. Kein React.
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { GameInboxItem, GameState, Team, VorvertragRecord } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { vorvertragWartet } from "@/lib/market/abschluss-bestaetigung";
import { konkurrenzSatz, konkurrenzVorvertrag } from "@/lib/market/konkurrenz";
import { vorvertraegeDerSaison, vorvertragEntscheidetNach } from "@/lib/market/vorvertrag-lesen";
import { handgeldAufschlagAktivFuer } from "@/lib/resolve/handgeld-aufschlag";
import { pronomen } from "@/lib/text/pronomen";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";

export const VORVERTRAG_QUELLE = "vorvertrag";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

function zahl(wert: number): string {
  return wert.toFixed(1).replace(".", ",");
}

export function buildVorvertragMeldungen(input: Eingabe): GameInboxItem[] {
  const gs = input.gameState;
  if (!vorvertragAktivFuer(gs)) return [];
  const teamId = input.team.teamId;
  const delegiert = isBereichDelegiert(getTeamControlSettings(gs, teamId), "transfers");
  const spielerName = (id: string) => gs.players.find((p) => p.id === id)?.name ?? "Spieler";
  const klubName = (v: VorvertragRecord) => v.ausland?.name ?? gs.teams.find((t) => t.teamId === v.zielTeamId)?.name ?? v.zielTeamId;
  const meldung = (v: VorvertragRecord, rolle: "alt" | "neu", offen: boolean, titel: string, text: string): GameInboxItem => ({
    itemId: `${VORVERTRAG_QUELLE}:${input.saveId}:${v.id}:${rolle}:${v.status}`,
    saveId: input.saveId,
    seasonId: gs.season.id,
    matchday: gs.matchdayState.matchdayId,
    teamId,
    playerId: v.playerId,
    createdAt: input.createdAt,
    category: "transfer",
    severity: "info",
    title: titel,
    description: text,
    ctaLabel: "Zum Spieler",
    targetView: "playerProfile",
    targetParams: { team: teamId, player: v.playerId, playerId: v.playerId },
    status: offen ? "open" : "done",
    source: VORVERTRAG_QUELLE,
  });
  const items: GameInboxItem[] = [];
  const alle = vorvertraegeDerSaison(gs);
  // EIGENE SPIELER: eine Meldung je Spieler, alle werbenden Klubs gebuendelt. Offen = „Handeln“ (haelt den Spieltag nie auf).
  for (const playerId of [...new Set(alle.filter((v) => v.vonTeamId === teamId).map((v) => v.playerId))]) {
    const seine = alle.filter((v) => v.vonTeamId === teamId && v.playerId === playerId);
    const name = spielerName(playerId);
    const zusage = seine.find((v) => v.status === "zugesagt" || v.status === "vollzogen");
    if (zusage) {
      items.push(
        vorvertragWartet(zusage)
          ? meldung(zusage, "alt", false, `${name} ist mit ${klubName(zusage)} einig`, `${klubName(zusage)} muss noch bestätigen. Danach geht ${name} zum Saisonende ablösefrei.`)
          : meldung(zusage, "alt", false, `${name} wechselt zu ${klubName(zusage)}`, `${name} hat unterschrieben und geht zum Saisonende ablösefrei.`),
      );
      continue;
    }
    const offene = seine.filter((v) => v.status === "offen").sort((a, b) => b.punkte - a.punkte);
    if (offene.length === 0) continue;
    const frist = vorvertragEntscheidetNach(gs, playerId);
    const gebote = offene.map((v) => `${klubName(v)} bietet ${zahl(v.gehalt)} C je Saison`).join(", ");
    items.push({
      ...meldung(
        offene[0]!,
        "alt",
        !delegiert,
        offene.length === 1 ? `${klubName(offene[0]!)} will ${name}` : `${offene.length} Klubs wollen ${name}`,
        `${pronomen(gs.players.find((p) => p.id === playerId)).Sein()} Vertrag läuft aus: ${gebote}. ${pronomen(gs.players.find((p) => p.id === playerId)).Er} entscheidet nach Spieltag ${frist}. Verlängere vorher mit mehr Gehalt, sonst geht ${pronomen(gs.players.find((p) => p.id === playerId)).er} zum Saisonende ablösefrei.`,
      ),
      // Neues Gebot = neue Meldung (wieder ungelesen).
      itemId: `${VORVERTRAG_QUELLE}:${input.saveId}:${playerId}:alt:${offene.map((v) => v.id).sort().join("+")}`,
      ctaLabel: "Vertrag ansehen",
      // Rote Briefe (`inbox-rot.ts`): der Spieler entscheidet nach diesem Spieltag.
      targetParams: { team: teamId, player: playerId, playerId, ...(frist != null && (spieltagNummer(gs.matchdayState.matchdayId) ?? 0) >= frist ? { fristJetzt: true } : {}) },
    });
  }
  // EIGENE ANGEBOTE an fremde Spieler.
  for (const v of alle) {
    if (v.zielTeamId !== teamId) continue;
    const name = spielerName(v.playerId);
    if (v.status === "offen") {
      const konkurrenz = konkurrenzVorvertrag(gs, teamId, v.playerId);
      const lauf = `${name} überlegt: ${zahl(v.gehalt)} C je Saison. ${pronomen(gs.players.find((p) => p.id === v.playerId)).Er} entscheidet nach Spieltag ${vorvertragEntscheidetNach(gs, v.playerId)}.`;
      if (!konkurrenz || delegiert) {
        items.push(meldung(v, "neu", false, `Angebot an ${name} läuft`, lauf));
      } else {
        // KONKURRENZ: eine Aufgabe (Handeln). Neuer Interessent oder ein neues eigenes Angebot = wieder ungelesen.
        const wege = handgeldAufschlagAktivFuer(gs) ? "Du kannst beim Spieler nachbessern." : "Du kannst zurückziehen und neu bieten.";
        const satz = konkurrenzSatz(konkurrenz, pronomen(gs.players.find((p) => p.id === v.playerId)));
        items.push({
          ...meldung(
            v,
            "neu",
            true,
            `Konkurrenz um ${name}`,
            `${satz}${konkurrenz.tendenz ? ` ${konkurrenz.tendenz}` : ""} Dein Angebot: ${zahl(v.gehalt)} C je Saison. ${pronomen(gs.players.find((p) => p.id === v.playerId)).Er} entscheidet nach Spieltag ${vorvertragEntscheidetNach(gs, v.playerId)}. ${wege}`,
          ),
          itemId: `${VORVERTRAG_QUELLE}:${input.saveId}:${v.id}:neu:${konkurrenz.namen.join("+")}+${konkurrenz.weitere}`,
          ctaLabel: "Angebot ansehen",
        });
      }
    } else if (vorvertragWartet(v)) {
      continue; // steht als „X hat zugestimmt“ da (`inbox-abschluss.ts`)
    } else if (v.status === "zugesagt" || v.status === "vollzogen") {
      items.push(meldung(v, "neu", false, `${name} kommt zum Saisonende`, `${name} hat unterschrieben (${zahl(v.gehalt)} C je Saison, ablösefrei).`));
    } else if (v.status === "abgelehnt" || v.status === "gescheitert") {
      items.push(meldung(v, "neu", false, `${name}: Angebot abgelehnt`, v.grund === "verlaengert" ? `${name} hat bei seinem Klub verlängert.` : `${name} hat sich anders entschieden.`));
    }
  }
  return items;
}
