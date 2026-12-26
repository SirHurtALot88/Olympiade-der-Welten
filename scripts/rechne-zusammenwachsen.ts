/**
 * KLEINE RECHNUNG zum Zusammenwachsen (Spur Menschen M3, `docs/design/zusammenwachsen-26-12.md`): wie viele Paare je Kader sind nach
 * 20 Spieltagen Freund oder Rivale? Kader, Aufstellungen und Ergebnisse sind die echten eines Spielstands; fehlen Spieltage bis 20, wiederholen
 * sich die ersten. Start ist wie in einem neuen Spiel (nur Vorgeschichte). Liest nur, speichert nichts, simuliert nichts in der Arena.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/rechne-zusammenwachsen.ts [saveId]     (immer auf einer KOPIE)
 */
import { gzipSync } from "node:zlib";
import { ergaenzeLoreBeziehungen } from "@/lib/beziehungen/lore-beziehungen";
import {
  beziehungFuer,
  startSpielerBeziehungen,
  verblasseSpielerBeziehungen,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";
import { imSelbenKader, wachseZusammen } from "@/lib/beziehungen/zusammenwachsen";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { gemeinsameEinsaetzeVon, passungWortNachschlagen } from "@/lib/season/menschen/beziehungen";

const SPIELTAGE = 20;

const service = createPersistenceService();
const saveId = process.argv[2] ?? service.listSaves().find((s) => s.status === "active")?.saveId;
const gameState = saveId ? service.getSaveById(saveId)?.gameState : null;
if (!gameState) throw new Error("Kein Spielstand gefunden (OLY_APP_SQLITE_PATH auf eine Kopie richten).");

const gespielt = [...new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.seasonState.seasonId && r.status === "preview_applied").map((r) => r.matchdayId))];
if (gespielt.length === 0) throw new Error("Der Spielstand hat in dieser Saison noch keinen gewerteten Spieltag.");
const einsaetze = gespielt.map((id) => gemeinsameEinsaetzeVon(gameState, id));

const kader = new Map<string, string[]>();
for (const r of gameState.rosters) kader.set(r.teamId, [...(kader.get(r.teamId) ?? []), r.playerId]);
const paare = [...kader.values()].flatMap((ids) => ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b] as const)));
const passung = passungWortNachschlagen(gameState);

/** Je Paar zaehlt die staerkere Richtung (wie der Zusammenhalt in der Einsatzliste). */
function wert(stand: SpielerBeziehungenStand, a: string, b: string): number {
  const [x, y] = [beziehungFuer(stand, a, b), beziehungFuer(stand, b, a)];
  return Math.abs(x) >= Math.abs(y) ? x : y;
}

const zaehle = (stand: SpielerBeziehungenStand) => paare.map(([a, b]) => wert(stand, a, b));
const zahl = (n: number) => (n / kader.size).toFixed(2).replace(".", ",");
const groesse = (stand: SpielerBeziehungenStand) => {
  const json = JSON.stringify(stand);
  return `${Math.round(json.length / 1024)} KB, gepackt ${Math.round(gzipSync(json).length / 1024)} KB`;
};

const ids = new Set(gameState.players.map((p) => p.id));
const start = ergaenzeLoreBeziehungen(startSpielerBeziehungen(ids), ids);
const startWerte = zaehle(start);

function bericht(titel: string, stand: SpielerBeziehungenStand) {
  const werte = zaehle(stand);
  const je = (pruefe: (w: number) => boolean) => zahl(werte.filter(pruefe).length);
  console.log(`${titel}: je Kader Freund/Bund ${je((w) => w >= 30)} (neu ${zahl(werte.filter((w, i) => w >= 30 && startWerte[i] < 30).length)}), Bekannte ${je((w) => w >= 10 && w < 30)}, ` +
    `Reibung ${je((w) => w <= -10 && w > -30)}, Rivale/Erzfeind ${je((w) => w <= -30)} (neu ${zahl(werte.filter((w, i) => w <= -30 && startWerte[i] > -30).length)}); Stand ${groesse(stand)}`);
  const jeKader = [...kader.values()].map((k) => k.flatMap((a, i) => k.slice(i + 1).map((b) => [a, b] as const)).filter(([a, b]) => wert(stand, a, b) >= 30).length).sort((x, y) => x - y);
  console.log(`   Freund/Bund je Kader: wenigste ${jeKader[0]}, Mitte ${jeKader[Math.floor(jeKader.length / 2)]}, meiste ${jeKader[jeKader.length - 1]}`);
}

function saison(stand: SpielerBeziehungenStand, seasonId: string): SpielerBeziehungenStand {
  let s = stand;
  for (let tag = 0; tag < SPIELTAGE; tag += 1) s = wachseZusammen(s, einsaetze[tag % einsaetze.length], passung, seasonId);
  return s;
}

const woerter = paare.map(([a, b]) => passung(a, b));
console.log(`${kader.size} Kader, ${paare.length} Paare im selben Kader (${zahl(paare.length)} je Kader); passt ${zahl(woerter.filter((w) => w === "passt").length)}, ` +
  `neutral ${zahl(woerter.filter((w) => w === "neutral").length)}, reibt sich ${zahl(woerter.filter((w) => w === "reibt-sich").length)} je Kader. ` +
  `${gespielt.length} echte Spieltage, auf ${SPIELTAGE} wiederholt.`);
bericht("Start (nur Vorgeschichte)", start);
const eins = saison(start, "season-1");
bericht("Nach 20 Spieltagen", eins);
const zwei = saison(verblasseSpielerBeziehungen(eins, imSelbenKader(gameState.rosters))!, "season-2");
bericht("Zweite Saison mit denselben Kadern", zwei);
