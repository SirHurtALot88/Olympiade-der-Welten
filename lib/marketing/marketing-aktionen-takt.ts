/**
 * MARKETING-AKTIONEN: was beim Spieltagsabschluss passiert (26.12., Doku `docs/regeln/marketing-aktionen.md`).
 *   1. KI-Klubs (und delegierte Manager), die im gewerteten Block noch nichts gewaehlt haben, waehlen.
 *   2. War es der letzte Spieltag des Blocks: Werbetopf je Liga ausgleichen.
 *   3. KI-Klubs waehlen fuer den Block des naechsten Spieltags.
 * Alles deterministisch (Saat aus Spielstand, Saison, Team und Block) und idempotent.
 *
 * WERBETOPF: Geld wird nur umverteilt. Je Liga wird die Netto-Summe aller Aktions-Betraege eines Blocks gleichmaessig auf alle Klubs
 * der Liga verteilt; Aktionen plus Ausgleich sind je Liga auf den Cent null (der Rest geht an den letzten Klub).
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { bucheFolgen } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { gmGewichte } from "@/lib/ereignisse/takt-team";
import type { EreignisEintrag, EreignisFolge } from "@/lib/ereignisse/typen";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { bucheAktion, marketingAktionenAktivFuer, marketingAngebote, type GesichtWahl, type MarketingAngebot } from "@/lib/marketing/marketing-aktionen";
import { aktionDesBlocks, aktionsWahlen, blockDesEintrags, blockEnde, blockStart, blockVon, topfId, type MarketingAktionId } from "@/lib/marketing/marketing-aktionen-buch";
import { getLeagueOf } from "@/lib/season/league-split";

/** Unter dieser Kasse waehlt ein KI-Klub nur, was Geld bringt. */
export const KI_KASSE_KNAPP = 10;
/** So viel Zufall (aus der Saat) streut die KI-Wahl, damit nicht alle Klubs dasselbe tun. */
const KI_STREUUNG = 6;
/** Aktionen, die Geld bringen (bei knapper Kasse die einzigen). */
const GELD_AKTIONEN: readonly MarketingAktionId[] = ["sponsorenabend", "gesicht", "trikot"];

/** Kleine feste Streuung 0..1 aus einem Text (FNV-1a, kein Zufall). */
function streu(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

function geldVon(folgen: EreignisFolge[]): number {
  return folgen.reduce((s, f) => s - (f.art === "kasse" ? f.betrag : 0), 0);
}

export type KiRecht = "mensch" | "delegiert" | "ki";

export function marketingRechtVon(gameState: GameState, team: Team): KiRecht {
  const settings = gameState.seasonState.teamControlSettings?.[team.teamId];
  const controlMode = settings?.controlMode ?? (team.humanControlled ? "manual" : "ai");
  if (controlMode !== "manual") return "ki";
  return isBereichDelegiert(settings, "marketing") ? "delegiert" : "mensch";
}

/** Die Wahl der KI: knappe Kasse heisst Geld, sonst eine Mischung nach dem Charakter des Sportchefs. */
export function kiAktionsWahl(
  gameState: GameState,
  team: Team,
  input: { saveId: string; spieltag: number; delegiert: boolean },
): { angebot: MarketingAngebot; playerId: string | null } | null {
  const block = blockVon(input.spieltag);
  const saison = aktuelleSaisonId(gameState);
  const saat = `${input.saveId}|${saison}|${team.teamId}|${block}`;
  const g = gmGewichte(gameState, team.teamId);
  const knapp = (team.cash ?? 0) < KI_KASSE_KNAPP;
  const vorher = aktionsWahlen(gameState, team.teamId).find((e) => e.seasonId === saison && blockDesEintrags(e) === block - 1);
  const kandidaten = marketingAngebote(gameState, team.teamId, input.spieltag).flatMap((angebot) => {
    // Gesicht nur mit einem Spieler, dem der Termin nicht hart faellt.
    let gesicht: GesichtWahl | null = null;
    if (angebot.id === "gesicht") {
      gesicht = angebot.spielerWahl?.find((x) => x.haltung !== "stoert") ?? null;
      if (!gesicht) return [];
    }
    const folgen = gesicht?.folgen ?? angebot.folgen;
    // Delegierte Manager: nie eine Aktion, die Geld kostet (auch nicht spaeter beim Gehalt).
    if (input.delegiert && (geldVon(folgen) < 0 || angebot.id === "trikot")) return [];
    if (knapp && !GELD_AKTIONEN.includes(angebot.id)) return [];
    const nutzen = folgen.reduce((s, f) => {
      if (f.art === "kasse") return s + g.kasse * f.betrag;
      if (f.art === "fans") return s + g.fans * f.prozent;
      if (f.art === "moral") return s + 0.25 * g.moral * f.punkte * f.spielerIds.length;
      if (f.art === "vertrauen") return s + 2 * g.vertrauen * f.punkte;
      return s;
    }, 0);
    const wert = (knapp ? geldVon(folgen) : nutzen - (angebot.id === "trikot" ? 1 : 0) - (vorher?.katalogNr === `MA-${angebot.id}` ? 2 : 0)) + streu(`${saat}|${angebot.id}`) * (knapp ? 1 : KI_STREUUNG);
    return [{ angebot, playerId: gesicht?.playerId ?? angebot.spielerId ?? null, wert }];
  });
  const beste = kandidaten.sort((a, b) => b.wert - a.wert || a.angebot.id.localeCompare(b.angebot.id))[0];
  return beste ? { angebot: beste.angebot, playerId: beste.playerId } : null;
}

/** KI-Klubs (und auf Wunsch delegierte Manager) ohne Wahl im Block von `spieltag` waehlen jetzt. */
export function kiWaehltAktionen(gameState: GameState, input: { saveId: string; spieltag: number; auchDelegierte: boolean }): GameState {
  if (!marketingAktionenAktivFuer(gameState, input.spieltag)) return gameState;
  const block = blockVon(input.spieltag);
  let stand = gameState;
  for (const t of gameState.teams) {
    const team = stand.teams.find((x) => x.teamId === t.teamId)!;
    const recht = marketingRechtVon(stand, team);
    if (recht === "mensch" || (recht === "delegiert" && !input.auchDelegierte) || aktionDesBlocks(stand, team.teamId, block)) continue;
    const wahl = kiAktionsWahl(stand, team, { saveId: input.saveId, spieltag: input.spieltag, delegiert: recht === "delegiert" });
    if (!wahl) continue;
    stand = bucheAktion(stand, { teamId: team.teamId, angebot: wahl.angebot, playerId: wahl.playerId, von: "ki", spieltag: input.spieltag, schlank: recht === "ki" });
  }
  return stand;
}

/**
 * AUSGLEICH WERBETOPF fuer einen Block (idempotent). Haengt bewusst NICHT an der Regel: was gewaehlt ist, wird immer ausgeglichen,
 * auch wenn die Aktionen inzwischen abgeschaltet sind.
 */
export function rechneWerbetopfAb(gameState: GameState, input: { block: number; laeuftAb?: number | null }): GameState {
  const saison = aktuelleSaisonId(gameState);
  const alle = ereignisEintraege(gameState);
  const wahlen = aktionsWahlen(gameState).filter((e) => e.seasonId === saison && blockDesEintrags(e) === input.block);
  if (!wahlen.length || alle.some((e) => e.id.startsWith(`${saison}:ma-topf:${input.block}:`))) return gameState;
  const ids = gameState.season.matchdayIds ?? [];
  const laenge = ids.length || 20;
  const ende = blockEnde(input.block, laenge);
  const zeigeAb = Math.min(laenge, input.laeuftAb ?? ende);
  const ligen = new Map<string, string[]>();
  for (const t of gameState.teams) {
    const liga = getLeagueOf(gameState, t.teamId) ?? "liga";
    ligen.set(liga, [...(ligen.get(liga) ?? []), t.teamId]);
  }
  let stand = gameState;
  const neu: EreignisEintrag[] = [];
  for (const teamIds of ligen.values()) {
    teamIds.sort();
    const dabei = new Set(teamIds);
    // Netto-Ausgaben der Liga in Cent (Einnahmen sind negativ): genau das zahlen bzw. bekommen alle zurueck.
    const cent = wahlen.filter((e) => dabei.has(e.teamId)).reduce((s, e) => s + (e.antwort?.wirkung ?? []).reduce((x, f) => x + (f.art === "kasse" ? Math.round(f.betrag * 100) : 0), 0), 0);
    if (cent === 0) continue;
    const gesamt = -cent;
    const anteil = Math.round(gesamt / teamIds.length);
    teamIds.forEach((teamId, i) => {
      const betragCent = i === teamIds.length - 1 ? gesamt - anteil * (teamIds.length - 1) : anteil;
      if (betragCent === 0) return;
      const folge: EreignisFolge = { art: "kasse", betrag: betragCent / 100, an: `Spieltage ${blockStart(input.block)} bis ${ende}` };
      const eintrag: EreignisEintrag = {
        id: topfId(saison, input.block, teamId),
        katalogNr: "MA-topf",
        ebene: "liga",
        absender: "liga_zeitung",
        art: "bericht",
        nachtrag: true,
        platz: "nachtrag",
        pflicht: false,
        teamId,
        spielerId: null,
        seasonId: saison,
        spieltag: zeigeAb,
        matchdayId: ids[ende - 1] ?? "",
        titel: "Ausgleich Werbetopf",
        ...(marketingRechtVon(gameState, gameState.teams.find((t) => t.teamId === teamId)!) === "ki"
          ? {}
          : { text: ["Was Klubs durch Marketing-Aktionen zusätzlich holen, zahlen alle aus dem gemeinsamen Werbetopf der Liga. Jetzt ist der Abschnitt ausgeglichen."] }),
        standardOptionId: null,
        fristSpieltage: null,
        antwort: { optionId: "topf", von: "ki", spieltag: zeigeAb, wirkung: [folge] },
      };
      stand = bucheFolgen(stand, eintrag, [folge]);
      neu.push(eintrag);
    });
  }
  return neu.length ? mitEreignisBuch(stand, [...ereignisEintraege(stand), ...neu]) : gameState;
}

/** EINE Stelle fuer den Spieltagsabschluss. `gewertet` = gerade abgeschlossener Spieltag (1-basiert), `naechster` = folgender oder `null`. */
export function marketingAktionenNachSpieltag(gameState: GameState, input: { saveId: string; gewertet: number; naechster: number | null }): GameState {
  if (input.gewertet < 1) return gameState;
  const laenge = gameState.season.matchdayIds?.length || 20;
  const block = blockVon(input.gewertet);
  let stand = kiWaehltAktionen(gameState, { saveId: input.saveId, spieltag: input.gewertet, auchDelegierte: true });
  if (input.gewertet === blockEnde(block, laenge)) stand = rechneWerbetopfAb(stand, { block, laeuftAb: input.naechster });
  if (input.naechster != null && blockVon(input.naechster) !== block) stand = kiWaehltAktionen(stand, { saveId: input.saveId, spieltag: input.naechster, auchDelegierte: false });
  return stand;
}
