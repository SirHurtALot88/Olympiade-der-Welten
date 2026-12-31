/**
 * Aufstand gegen die Transferliste (31.12.): wer sich wehrt, der Brief S93, die Antworten, die Folgen.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bucheBeziehungPaar, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, ereignisMoralPunkte } from "@/lib/ereignisse/buch";
import { aufstandKiOption } from "@/lib/ereignisse/katalog-aufstand";
import { stelleBriefZu } from "@/lib/ereignisse/takt";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { bucheListenStimmung, listenReaktion, listenVorschau } from "@/lib/market/listen-reaktion";
import { setzeAufTransferliste } from "@/lib/market/transferliste";
import { ohneUeberfluessigenAerger } from "@/lib/market/transferliste-ki-service";
import { istWaehlerisch, wortfuehrerVon } from "@/lib/morale/liste-aufstand";
import { presseAnstoesse } from "@/lib/morale/beschwerde";
import { teamListenStand } from "@/lib/morale/listen-stimmung";
import { stempleListenStimmung } from "@/lib/resolve/listen-stimmung";
import { stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";
import { stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_VERHANDLUNG", "OLY_TRANSFERLISTE", "OLY_LISTEN_STIMMUNG", "OLY_MENSCHEN", "OLY_MENSCHEN_AUS"] as const;
const gemerkt: Record<string, string | undefined> = {};

const basis = () => stempleMenschenRegelNeuesSpiel(stempleListenStimmung(stempleTransferlisteRegel(stempleVerhandlungRegel(structuredClone(createSingleplayerGameState())))));

/** Erster Spieler, der beim Listen gekraenkt waere, als Lauter mit zwei Freunden. */
function rebellenStand(): { gs: GameState; teamId: string; playerId: string; freunde: string[] } {
  const gs = basis();
  for (const r of gs.rosters) {
    const reaktion = listenReaktion(gs, r.teamId, r.playerId);
    if (reaktion?.art !== "gekraenkt") continue;
    const player = gs.players.find((p) => p.id === r.playerId)!;
    player.traitsPositive = [];
    player.traitsNegative = ["aggressive", "arrogant", "attention seeker", "hothead"];
    const freunde = gs.rosters.filter((x) => x.teamId === r.teamId && x.playerId !== r.playerId).slice(0, 2).map((x) => x.playerId);
    let stand = spielerBeziehungenVon(gs);
    for (const f of freunde) stand = bucheBeziehungPaar(stand, r.playerId, f, { laufend: 70 }, { laufend: 70 });
    gs.seasonState.spielerBeziehungen = stand;
    if (wortfuehrerVon(gs, r.teamId, r.playerId, reaktion)?.typ === "rebell") return { gs: alsMensch(gs, r.teamId), teamId: r.teamId, playerId: r.playerId, freunde };
  }
  throw new Error("kein Rebell im Testspiel");
}

/** Ein Mensch fuehrt den Klub, sonst beantwortet die KI den Brief sofort. */
function alsMensch(gs: GameState, teamId: string): GameState {
  gs.seasonState.teamControlSettings = { ...gs.seasonState.teamControlSettings, [teamId]: { teamId, controlMode: "manual", ownerId: "user_local" } } as NonNullable<GameState["seasonState"]["teamControlSettings"]>;
  return gs;
}

function gelistet(gs: GameState, teamId: string, playerId: string): GameState {
  const platz = gs.rosters.find((r) => r.teamId === teamId && r.playerId === playerId)!;
  const ergebnis = setzeAufTransferliste(gs, { teamId, activePlayerId: platz.id, quelle: "mensch" });
  if (!ergebnis.ok) throw new Error(ergebnis.grund);
  return bucheListenStimmung(gs, ergebnis.gameState);
}

function mitBrief(gs: GameState, teamId: string, spieltag = 3) {
  const team = gs.teams.find((t) => t.teamId === teamId)!;
  const ctx = { gameState: gs, teamId, saveId: "s", seasonId: gs.seasonState.seasonId, spieltag, halbserie: 1 as const };
  return stelleBriefZu(gs, ctx, "S93", "nachtrag", team);
}

const s93 = (gs: GameState) => ereignisEintraege(gs).filter((e) => e.katalogNr === "S93");

describe("Aufstand gegen die Transferliste", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
    process.env.OLY_VERHANDLUNG = "neu";
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("die Vorschau warnt und nennt die Freunde, ohne Regel nicht", () => {
    const { gs, teamId, playerId, freunde } = rebellenStand();
    const vorschau = listenVorschau(gs, teamId, playerId)!;
    expect(vorschau.aufstand?.typ).toBe("rebell");
    expect(vorschau.aufstand?.freunde.map((f) => f.id).sort()).toEqual([...freunde].sort());
    gs.seasonState.menschenRegel!.teile = gs.seasonState.menschenRegel!.teile!.filter((t) => t !== "liste-aufstand");
    expect(listenVorschau(gs, teamId, playerId)!.aufstand).toBeNull();
  });

  it("der Brief kommt erst nach dem Setzen und nur einmal je Halbserie", () => {
    const { gs, teamId, playerId } = rebellenStand();
    expect(mitBrief(gs, teamId)).toBeNull();
    const stand = mitBrief(gelistet(gs, teamId, playerId), teamId)!;
    expect(s93(stand)).toHaveLength(1);
    expect(s93(stand)[0]!.titel).toContain("Barrikaden");
    expect(s93(stand)[0]!.spielerId).toBe(playerId);
    expect(mitBrief(stand, teamId, 4)).toBeNull();
  });

  it("die Antworten verraten keine Folgen", () => {
    const { gs, teamId, playerId } = rebellenStand();
    const brief = s93(mitBrief(gelistet(gs, teamId, playerId), teamId)!)[0]!;
    for (const o of brief.optionen!) expect(o.detail).not.toMatch(/Stimmung|gekränkt|beruhigt|Presse|wählerisch|ziehen mit/);
  });

  it("der Kapitaen schlichtet nur, wenn er nicht zu seinen Freunden gehoert", () => {
    const { gs, teamId, playerId, freunde } = rebellenStand();
    const fremder = gs.rosters.find((r) => r.teamId === teamId && r.playerId !== playerId && !freunde.includes(r.playerId))!.playerId;
    const mitKapitaen = (id: string) => {
      const stand = gelistet(gs, teamId, playerId);
      stand.seasonState.spielerBeziehungen = gs.seasonState.spielerBeziehungen;
      stand.seasonState.teamControlSettings = gs.seasonState.teamControlSettings;
      const kapitaen = { seasonId: stand.season.id, teamId, playerId: id } as NonNullable<GameState["teamCaptains"]>[number];
      return s93(mitBrief({ ...stand, teamCaptains: [kapitaen] }, teamId)!)[0]!.optionen!.map((o) => o.id);
    };
    expect(mitKapitaen(freunde[0]!)).not.toContain("kapitaen");
    expect(mitKapitaen(playerId)).not.toContain("kapitaen");
    let stand = spielerBeziehungenVon(gs)!;
    stand = { ...stand, von: { ...stand.von, [playerId]: Object.fromEntries(Object.entries(stand.von[playerId]!).filter(([id]) => id !== fremder)) } };
    gs.seasonState.spielerBeziehungen = stand;
    expect(mitKapitaen(fremder)).toContain("kapitaen");
  });

  it("Aussitzen: Freunde verlieren Stimmung, er wird waehlerischer, die Zeitung darf", () => {
    const { gs, teamId, playerId, freunde } = rebellenStand();
    const stand = mitBrief(gelistet(gs, teamId, playerId), teamId)!;
    const vorher = ereignisMoralPunkte(stand, freunde[0]!);
    const antwort = beantworteEreignis(stand, { eintragId: s93(stand)[0]!.id, optionId: "aussitzen", von: "mensch", saveId: "s", spieltag: 3 });
    expect("fehler" in antwort ? antwort.fehler : "").toBe("");
    expect(ereignisMoralPunkte(antwort.gameState, freunde[0]!)).toBeLessThan(vorher);
    expect(istWaehlerisch(stand, playerId)).toBe(false);
    expect(istWaehlerisch(antwort.gameState, playerId)).toBe(true);
    expect(presseAnstoesse(antwort.gameState).some((g) => g.playerId === playerId)).toBe(true);
    expect(teamListenStand(antwort.gameState, teamId).gelistet.has(playerId)).toBe(true);
  });

  it("Von der Liste nehmen: er steht nicht mehr drauf", () => {
    const { gs, teamId, playerId } = rebellenStand();
    const stand = mitBrief(gelistet(gs, teamId, playerId), teamId)!;
    const antwort = beantworteEreignis(stand, { eintragId: s93(stand)[0]!.id, optionId: "runter", von: "mensch", saveId: "s", spieltag: 3 });
    expect("fehler" in antwort ? antwort.fehler : "").toBe("");
    expect(teamListenStand(antwort.gameState, teamId).gelistet.has(playerId)).toBe(false);
    expect(antwort.gameState.seasonState.listenStimmungen!.find((e) => e.playerId === playerId)!.weg).not.toBeNull();
  });

  it("ein delegierter Mensch nimmt niemanden herunter", () => {
    const { gs, teamId, playerId } = rebellenStand();
    const stand = mitBrief(gelistet(gs, teamId, playerId), teamId)!;
    const team = stand.teams.find((t) => t.teamId === teamId)!;
    expect(aufstandKiOption(stand, s93(stand)[0]!, team, true)).toBe("erklaeren");
    expect(["runter", "kapitaen", "erklaeren", "aussitzen"]).toContain(aufstandKiOption(stand, s93(stand)[0]!, team, false));
  });

  it("die KI-Filterung laesst Menschen-Eintraege unberuehrt", () => {
    const { gs, teamId, playerId } = rebellenStand();
    const nachher = gelistet(gs, teamId, playerId);
    expect(ohneUeberfluessigenAerger(gs, nachher)).toBe(nachher);
  });
});
