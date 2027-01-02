/**
 * SPIELER-TIPP: war er gut? Nach fuenf Einsaetzen des Empfohlenen im Klub wird sein PP-Schnitt am Schnitt der Mitspieler gemessen,
 * egal welche Antwort der Manager gab. Moral des Tippgebers und die Freundschaft folgen, ein Bericht liegt im Postfach.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { TIPP, tippAktiv } from "@/lib/ereignisse/tipp-regel";
import type { EreignisEintrag, EreignisFolge, SpielerTipp } from "@/lib/ereignisse/typen";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";

export function tippErgebnis(freundSchnitt: number, teamSchnitt: number): NonNullable<SpielerTipp["ergebnis"]> {
  if (freundSchnitt >= teamSchnitt) return "gut";
  return freundSchnitt < teamSchnitt * TIPP.enttaeuschtUnter ? "enttaeuscht" : "ok";
}

export function rechneTippsAb(gameState: GameState, input: { saveId: string; gewertet: number; spieltag: number }): GameState {
  if (!tippAktiv(gameState)) return gameState;
  const offen = ereignisEintraege(gameState).filter((e) => e.katalogNr === "S38" && e.art === "brief" && e.tipp && !e.tipp.ergebnis && e.partnerId && e.spielerId);
  if (!offen.length) return gameState;
  const ledger = buildSeasonPointsLedger(gameState).pointEntries;
  let stand = gameState;
  for (const e of offen) {
    const freundId = e.partnerId!;
    const geber = e.spielerId!;
    if (!stand.rosters.some((r) => r.teamId === e.teamId && r.playerId === freundId)) continue;
    const eigene = ledger.filter((z) => z.teamId === e.teamId);
    const seine = eigene.filter((z) => z.playerId === freundId);
    const andere = eigene.filter((z) => z.playerId !== freundId);
    if (seine.length < TIPP.abrechnungEinsaetze || !andere.length) continue;
    const schnitt = (liste: typeof eigene) => liste.reduce((s, z) => s + z.points, 0) / liste.length;
    const ergebnis = tippErgebnis(schnitt(seine), schnitt(andere));
    stand = mitEreignisBuch(stand, ereignisEintraege(stand).map((x) => (x.id === e.id ? { ...x, tipp: { ...x.tipp!, ergebnis } } : x)));
    if (ergebnis === "ok" || !stand.rosters.some((r) => r.teamId === e.teamId && r.playerId === geber)) continue;
    const name = (id: string) => stand.players.find((p) => p.id === id)?.name ?? id;
    const vz = ergebnis === "gut" ? 1 : -1;
    const folgen: EreignisFolge[] = [
      { art: "moral", spielerIds: [geber], punkte: vz * TIPP.ausgangMoral, wer: name(geber) },
      { art: "beziehung", wer: `${name(geber)} und ${name(freundId)}:`, paare: [{ a: geber, b: freundId, punkte: vz * TIPP.ausgangBeziehung }] },
    ];
    const id = `${e.id}:tipp`;
    const bericht: EreignisEintrag = {
      id,
      katalogNr: "S38",
      ebene: "spieler",
      absender: "kabine",
      art: "bericht",
      pflicht: false,
      teamId: e.teamId,
      spielerId: geber,
      partnerId: freundId,
      seasonId: aktuelleSaisonId(stand),
      spieltag: input.spieltag,
      matchdayId: stand.season.matchdayIds?.[input.spieltag - 1] ?? "",
      platz: "nachtrag",
      nachtrag: true,
      titel: ergebnis === "gut" ? `Guter Tipp: ${name(freundId)} schlägt ein` : `${name(freundId)} enttäuscht`,
      text: [ergebnis === "gut" ? `${name(geber)} hatte ${name(freundId)} genannt und freut sich.` : `${name(geber)} hatte ${name(freundId)} genannt. Das ist nun peinlich.`],
      kacheln: [],
      optionen: [{ id: "nachtrag", label: ergebnis === "gut" ? "Guter Tipp" : "Tipp daneben", detail: "", folgen }],
      standardOptionId: "nachtrag",
      fristSpieltage: null,
    };
    stand = mitEreignisBuch(stand, [...ereignisEintraege(stand), bericht]);
    stand = beantworteEreignis(stand, { eintragId: id, optionId: "nachtrag", von: "ki", saveId: input.saveId, spieltag: input.spieltag }).gameState;
  }
  return stand;
}
