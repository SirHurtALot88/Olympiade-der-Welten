/**
 * KLEINE RECHNUNG zu Freundschaft und Moral (Spur Menschen M5): um wie viel verschiebt sich die Moral je Kader, und wen trifft ein
 * Verkauf? Kader und Aufstellungen sind die echten eines Spielstands; die Beziehungen wachsen wie in `rechne-zusammenwachsen.ts`
 * (Start nur Vorgeschichte, gespielte Spieltage auf 20 wiederholt, zweite Saison mit denselben Kadern). Liest nur, speichert nichts.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/rechne-freundschaft-moral.ts [saveId]     (immer auf einer KOPIE)
 */
import { ergaenzeLoreBeziehungen } from "@/lib/beziehungen/lore-beziehungen";
import { startSpielerBeziehungen, verblasseSpielerBeziehungen, type SpielerBeziehungenStand } from "@/lib/beziehungen/spieler-beziehungen";
import { imSelbenKader, wachseZusammen } from "@/lib/beziehungen/zusammenwachsen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { freundschaftStandZeilen, verkaufTrifft } from "@/lib/morale/freundschaft-moral";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { gemeinsameEinsaetzeVon, passungWortNachschlagen } from "@/lib/season/menschen/beziehungen";

const SPIELTAGE = 20;

const service = createPersistenceService();
const saveId = process.argv[2] ?? service.listSaves().find((s) => s.status === "active")?.saveId;
const gameState = saveId ? service.getSaveById(saveId)?.gameState : null;
if (!gameState) throw new Error("Kein Spielstand gefunden (OLY_APP_SQLITE_PATH auf eine Kopie richten).");

const seasonId = gameState.seasonState.seasonId;
const gespielt = [...new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.status === "preview_applied").map((r) => r.matchdayId))];
if (gespielt.length === 0) throw new Error("Der Spielstand hat in dieser Saison noch keinen gewerteten Spieltag.");
const einsaetze = gespielt.map((id) => gemeinsameEinsaetzeVon(gameState, id));
const passung = passungWortNachschlagen(gameState);

const kader = new Map<string, string[]>();
for (const r of gameState.rosters) kader.set(r.teamId, [...(kader.get(r.teamId) ?? []), r.playerId]);

/** Der Spielstand, als waere er mit den Regeln angelegt (nur im Speicher). */
function mitStand(spielerBeziehungen: SpielerBeziehungenStand): GameState {
  const wechsel = [{ ab: null, format: "neu" as const }];
  return {
    ...gameState!,
    transferHistory: [],
    seasonState: {
      ...gameState!.seasonState,
      menschenRegel: { seasonId, wechsel, ursprung: "neu", teile: ["beziehungen", "freundschaft-moral"] },
      spielerBeziehungenRegel: { seasonId, wechsel },
      spielerBeziehungen,
    },
  };
}

const mittel = (w: number[]) => (w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0);
const zahl = (n: number) => n.toFixed(2).replace(".", ",");
const spanne = (w: number[]) => {
  const s = [...w].sort((a, b) => a - b);
  return `kleinster ${zahl(s[0])}, Mitte ${zahl(s[Math.floor(s.length / 2)])}, groesster ${zahl(s[s.length - 1])}`;
};

function bericht(titel: string, stand: SpielerBeziehungenStand) {
  const gs = mitStand(stand);
  const alle: number[] = [];
  const jeKader: number[] = [];
  const schlimmsterVerkauf: number[] = [];
  let verkaeufeMitTreffer = 0;
  let spieler = 0;
  for (const [teamId, ids] of kader) {
    const punkte = ids.map((id) => freundschaftStandZeilen(gs, id, teamId).reduce((s, z) => s + z.valueDelta, 0));
    alle.push(...punkte);
    jeKader.push(mittel(punkte));
    const treffer = ids.map((id) => -verkaufTrifft(gs, id, teamId).reduce((s, t) => s + t.punkte, 0));
    spieler += ids.length;
    verkaeufeMitTreffer += treffer.filter((t) => t > 0).length;
    schlimmsterVerkauf.push(Math.max(0, ...treffer));
  }
  console.log(`${titel}`);
  console.log(`   Moral je Kader (Schnitt je Spieler): ${zahl(mittel(jeKader))} Punkte; ${spanne(jeKader)}`);
  console.log(`   Spieler mit Bonus ${zahl((alle.filter((p) => p > 0).length / alle.length) * 100)} %, mit Abzug ${zahl((alle.filter((p) => p < 0).length / alle.length) * 100)} %; hoechster ${zahl(Math.max(...alle))}, tiefster ${zahl(Math.min(...alle))}`);
  console.log(`   Verkaeufe, die jemanden treffen: ${zahl((verkaeufeMitTreffer / spieler) * 100)} %; schwerster Verkauf je Kader (Summe aller Betroffenen): ${spanne(schlimmsterVerkauf)}`);
}

const gespeichert = (gameState.playerMoraleState ?? []).filter((m) => gameState.rosters.some((r) => r.playerId === m.playerId)).map((m) => m.morale);
console.log(`${kader.size} Kader, ${gespielt.length} echte Spieltage auf ${SPIELTAGE} wiederholt. Moral heute im Schnitt ${zahl(mittel(gespeichert))} (0 bis 100).`);

const ids = new Set(gameState.players.map((p) => p.id));
const start = ergaenzeLoreBeziehungen(startSpielerBeziehungen(ids), ids);
function saison(stand: SpielerBeziehungenStand, id: string): SpielerBeziehungenStand {
  let s = stand;
  for (let tag = 0; tag < SPIELTAGE; tag += 1) s = wachseZusammen(s, einsaetze[tag % einsaetze.length], passung, id);
  return s;
}
bericht("Start (nur Vorgeschichte)", start);
const eins = saison(start, "season-1");
bericht("Nach 20 Spieltagen", eins);
bericht("Zweite Saison mit denselben Kadern", saison(verblasseSpielerBeziehungen(eins, imSelbenKader(gameState.rosters))!, "season-2"));
