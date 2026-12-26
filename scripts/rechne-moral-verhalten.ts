/**
 * KLEINE RECHNUNG zu „Moral, die Verhalten aendert“ (Spur Menschen M9b): ein Trainingstag aller Kader eines Spielstands, einmal ohne
 * und einmal mit dem Teil, ueber dieselbe Funktion, die bucht (`berechneSpieltagsZuwachs`). Dazu, wie viele Spieler heute unter ihrer
 * Wunsch-Schwelle liegen. Liest nur, speichert nichts.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/rechne-moral-verhalten.ts [saveId]     (immer auf einer KOPIE)
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { moralTrainingsFaktor } from "@/lib/morale/moral-verhalten";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { wunschSchwelle } from "@/lib/season/menschen/moral-verhalten";
import {
  baueTrainingsZielKontext,
  berechneSpieltagsZuwachs,
  bestimmeAusfallSpielerFuerSpieltag,
  bestimmeTrainingsZiel,
  hatVollenAttributbogen,
} from "@/lib/training/spieltag-training";

const service = createPersistenceService();
const saveId = process.argv[2] ?? service.listSaves().find((s) => s.status === "active")?.saveId;
const basis = saveId ? service.getSaveById(saveId)?.gameState : null;
if (!basis) throw new Error("Kein Spielstand gefunden (OLY_APP_SQLITE_PATH auf eine Kopie richten).");

const seasonId = basis.seasonState.seasonId;
const matchdayId = basis.matchdayState.matchdayId;
const spieler = new Map(basis.players.map((p) => [p.id, p]));
const ausfall = bestimmeAusfallSpielerFuerSpieltag(basis, matchdayId);

/** Der Spielstand, als waere er mit dem Teil angelegt (nur im Speicher), alle Moralwerte um `versatz` verschoben. */
function stand(mitTeil: boolean, versatz: number): GameState {
  return {
    ...basis!,
    playerMoraleState: (basis!.playerMoraleState ?? []).map((z) => ({ ...z, morale: Math.max(0, Math.min(100, z.morale + versatz)) })),
    seasonState: {
      ...basis!.seasonState,
      menschenRegel: mitTeil ? { seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: ["moral-verhalten"] } : null,
    },
  };
}

function trainingstag(gs: GameState) {
  const kontext = baueTrainingsZielKontext(gs, matchdayId, ausfall);
  return gs.rosters.flatMap((r) => {
    const player = spieler.get(r.playerId);
    if (!player || ausfall.has(player.id) || !hatVollenAttributbogen(player)) return [];
    const ziel = bestimmeTrainingsZiel(kontext, player);
    const tag = ziel && berechneSpieltagsZuwachs({ gameState: gs, player, ziel: ziel.ziel, quelle: ziel.quelle, spieltagId: matchdayId });
    return tag ? [{ playerId: player.id, teamId: r.teamId, alter: alterVonSpieler(gs, player.id), summe: tag.summe }] : [];
  });
}

const summe = (w: number[]) => w.reduce((a, b) => a + b, 0);
const prozent = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2).replace(".", ",")} %`;
const ohne = trainingstag(stand(false, 0));
const vorher = new Map(ohne.map((z) => [z.playerId, z.summe]));

console.log(`${basis.teams.length} Kader, ${ohne.length} trainierende Spieler, ${matchdayId}; Zuwachs ohne Regel ${summe(ohne.map((z) => z.summe)).toFixed(1)}`);
for (const versatz of [0, -10, 10]) {
  const gs = stand(true, versatz);
  const mit = trainingstag(gs);
  const aenderung = (auswahl: typeof mit) => (summe(auswahl.map((z) => z.summe)) / summe(auswahl.map((z) => vorher.get(z.playerId)!)) - 1) * 100;
  const teams = [...new Set(mit.map((z) => z.teamId))].map((t) => aenderung(mit.filter((z) => z.teamId === t))).sort((a, b) => a - b);
  const einzel = mit.map((z) => (moralTrainingsFaktor(gs, z.playerId).gesamt - 1) * 100).sort((a, b) => a - b);
  const bei = (p: number) => einzel[Math.floor((einzel.length - 1) * p)]!;
  console.log(`Moral ${versatz >= 0 ? "+" : ""}${versatz}: Liga ${prozent(aenderung(mit))} | bis 22 ${prozent(aenderung(mit.filter((z) => z.alter != null && z.alter <= 22)))}, ab 28 ${prozent(aenderung(mit.filter((z) => z.alter != null && z.alter >= 28)))}`);
  console.log(`   je Spieler ${prozent(bei(0))} bis ${prozent(bei(1))} (5 % ${prozent(bei(0.05))}, Mitte ${prozent(bei(0.5))}, 95 % ${prozent(bei(0.95))}); je Kader ${prozent(teams[0]!)} bis ${prozent(teams[teams.length - 1]!)}`);
}

const kader = new Set(basis.rosters.map((r) => r.playerId));
const moral = (basis.playerMoraleState ?? []).filter((z) => kader.has(z.playerId));
const tief = moral.filter((z) => spieler.has(z.playerId) && z.morale < wunschSchwelle(spieler.get(z.playerId)!));
console.log(`Heute unter der Wunsch-Schwelle: ${tief.length} von ${moral.length} Spielern (ein Wunsch braucht drei Spieltage in Folge).`);
