/**
 * PROBE KI_MARKT_LISTE: ein Spieltagsabschluss-Handel auf einer KOPIE eines Stands, vorher (ohne die Regel) und nachher (mit ihr).
 * Zaehlt Listeneintraege je Welt und Grund, Angebote, vollzogene Wechsel und Preis zu Marktwert. Kein Saisonlauf, keine Messung der Wertung.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/probe-ki-markt-liste.ts <alt|neu>
 */
import { fuehreAuslandsKaufRunde } from "@/lib/ai/ki-ausland-runde";
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import { fuehreStreuRunde } from "@/lib/ai/angebots-streuung";
import { aktualisiereKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import type { GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { fuehreKiVermittlerAus } from "@/lib/market/spielervermittler-ki-service";
import { fuehreVermittlerSucheAus } from "@/lib/market/spielervermittler-markt";
import { alleTransferlisten } from "@/lib/market/transferliste";
import { fuehreKiTransferlisteAus } from "@/lib/market/transferliste-ki-service";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { kiMarktListeAktivFuer, stempleKiMarktListeNeuesSpiel } from "@/lib/resolve/ki-markt-liste";
import { stempleNormalPreisNeuesSpiel } from "@/lib/resolve/normal-preis";
import { stempleVerkaufsWegeNeuesSpiel } from "@/lib/resolve/verkaufs-wege";
import { fuehreAuslandsAngeboteAus } from "@/lib/schatten/auslands-angebote";

const modus = process.argv[2] === "alt" ? "alt" : "neu";
const persistence = createPersistenceService();
const saveId = persistence.listSaves()[0]!.saveId;
const lese = () => persistence.getSaveById(saveId)!;

const zaehle = <T,>(werte: T[], schluessel: (w: T) => string) => werte.reduce<Record<string, number>>((z, w) => ({ ...z, [schluessel(w)]: (z[schluessel(w)] ?? 0) + 1 }), {});
const median = (werte: number[]) => (werte.length ? [...werte].sort((a, b) => a - b)[Math.floor(werte.length / 2)]!.toFixed(2) : "-");

function vorbereiten() {
  const save = lese();
  // Die Lade-Migration hat Alt-Staende schon mit „alt“ gestempelt: Stempel loesen und wie bei einem neuen Spiel setzen.
  const { normalPreis: _n, verkaufsWege: _v, kiMarktListe: _k, ...rest } = save.gameState.seasonState as GameState["seasonState"] & Record<string, unknown>;
  let gs: GameState = stempleVerkaufsWegeNeuesSpiel(stempleNormalPreisNeuesSpiel({ ...save.gameState, seasonState: rest as GameState["seasonState"] }));
  if (modus === "neu") gs = stempleKiMarktListeNeuesSpiel(gs);
  // Die Auslandswelle dieses Spieltags lief beim Erzeugen des Stands schon: fuer beide Laeufe neu ziehen lassen.
  const gebucht = gs.seasonState.matchdayResults?.filter((r) => r.seasonId === gs.season.id).length ?? 0;
  gs = { ...gs, seasonState: { ...gs.seasonState, auslandsAngebotListe: (gs.seasonState.auslandsAngebotListe ?? []).filter((a) => a.erstelltSpieltag !== gebucht) } };
  persistence.saveSingleplayerState(saveId, gs, { status: save.status });
}

const platzVon = (gs: GameState) => new Map([
  ...gs.rosters.map((r) => [r.playerId, r.teamId] as const),
  ...(gs.schattenWelt?.teams ?? []).flatMap((k) => k.spieler.map((v) => [v.p, k.id] as const)),
]);

vorbereiten();
const start = lese().gameState;
console.log("Regel aktiv:", kiMarktListeAktivFuer(start), "Auslandsklubs:", start.schattenWelt?.teams.length ?? 0);
const vorher = platzVon(start);
const angebotIds = new Set([...(start.seasonState.angebote ?? []), ...(start.seasonState.auslandsAngebotListe ?? [])].map((a) => a.id));
const uhr = Date.now();
/** Die Liste direkt nach dem Eintragen: wer danach wechselt, faellt aus der Liste heraus. */
let angeboten = new Set<string>();
const lauf = { saveId, persistence };
const schritte: Array<[string, () => unknown]> = [
  ["liste", () => { fuehreKiTransferlisteAus(lauf); angeboten = new Set(alleTransferlisten(lese().gameState).map((e) => e.playerId)); }],
  ["gebote", () => {
    const save = lese();
    persistence.saveSingleplayerState(saveId, aktualisiereKaeuferGebote(save.gameState, saveId, false), { status: save.status });
  }],
  ["vermittler", () => fuehreKiVermittlerAus(lauf)],
  ["vermittlerSuche", () => fuehreVermittlerSucheAus(lauf)],
  ["kiAngebote", () => gesammeltSpeichern(saveId, () => fuehreKiAngeboteAus(lauf))],
  ["kaeufer", () => gesammeltSpeichern(saveId, () => { legeKiAngeboteImAbschluss(lauf); fuehreAngeboteAus({ ...lauf, abschluss: true }); })],
  ["nachruecken", () => gesammeltSpeichern(saveId, () => fuehreNachrueckRunden(lauf))],
  ["streuung", () => gesammeltSpeichern(saveId, () => fuehreStreuRunde(lauf))],
  ["auslandsKauf", () => gesammeltSpeichern(saveId, () => fuehreAuslandsKaufRunde(lauf))],
  ["auslandsAngebote", () => fuehreAuslandsAngeboteAus(lauf)],
];
for (const [name, schritt] of schritte) {
  const t = Date.now();
  try {
    schritt();
  } catch (error) {
    console.log(`Schritt ${name} fehlgeschlagen:`, (error as Error).message);
  }
  console.log(`  ${name}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
}

const ende = lese().gameState;
const liste = alleTransferlisten(ende);
const welt = (teamId: string) => (ende.teams.some((t) => t.teamId === teamId) ? "wir" : "ausland");
const spieler = new Map(ende.players.map((p) => [p.id, p] as const));
const mw = (id: string) => marktwertFuer(ende, spieler.get(id));
const neueAngebote = (ende.seasonState.angebote ?? []).filter((a) => !angebotIds.has(a.id));
const neueAusland = (ende.seasonState.auslandsAngebotListe ?? []).filter((a) => !angebotIds.has(a.id));
const nachher = platzVon(ende);
const gewechselt = [...vorher].filter(([id, team]) => nachher.has(id) && nachher.get(id) !== team).map(([id]) => id);
const gelistetVorher = angeboten;

console.log(`\nModus ${modus} · ${start.season.id} ${start.matchdayState.matchdayId} · ${((Date.now() - uhr) / 1000).toFixed(0)} s`);
console.log("Liste:", liste.length, zaehle(liste, (e) => `${welt(e.teamId)}:${e.quelle}:${e.grund ?? "-"}`));
console.log("Von den anfangs Gelisteten gewechselt:", gewechselt.filter((id) => angeboten.has(id)).length, "von", angeboten.size);
console.log("Klubs mit Eintrag:", zaehle([...new Set(liste.map((e) => e.teamId))], welt));
console.log("Preisvorstellung:", liste.filter((e) => e.wunschpreis != null).length, "mit, Median Preis/MW", median(liste.flatMap((e) => (e.wunschpreis != null && mw(e.playerId) > 0 ? [e.wunschpreis / mw(e.playerId)] : []))));
console.log("Angebote (Liga):", neueAngebote.length, zaehle(neueAngebote, (a) => a.status), "davon auf Gelistete:", neueAngebote.filter((a) => gelistetVorher.has(a.playerId)).length);
console.log("Angebote (Ausland an uns):", neueAusland.length, zaehle(neueAusland, (a) => `${a.status}${a.verkaufsweg ? ":liste" : ""}`));
console.log("Zugesagte Wechsel:", neueAngebote.filter((a) => a.status === "angenommen" || a.status === "ausgefuehrt").length + neueAusland.filter((a) => a.status === "vollzogen").length, "· schon vollzogen:", gewechselt.length);
console.log("Preis/MW zugesagter Liga-Angebote:", median(neueAngebote.filter((a) => a.status === "angenommen" || a.status === "ausgefuehrt").flatMap((a) => (mw(a.playerId) > 0 ? [a.betrag / mw(a.playerId)] : []))), "· auf Gelistete:", median(neueAngebote.filter((a) => (a.status === "angenommen" || a.status === "ausgefuehrt") && gelistetVorher.has(a.playerId)).flatMap((a) => (mw(a.playerId) > 0 ? [a.betrag / mw(a.playerId)] : []))));
console.log("Vermittler-Auftraege:", (ende.seasonState.verkaufVormerkungen ?? []).filter((v) => v.vermittler).length);
const zuKlein = ende.teams.filter((t) => ende.rosters.filter((r) => r.teamId === t.teamId).length < 12).length;
console.log("Klubs unter 12:", zuKlein);
console.log("Preisvorstellung/MW je Grund:", [...new Set(liste.map((e) => e.grund ?? "-"))].map((g) => `${g}=${median(liste.flatMap((e) => (e.grund === g && e.wunschpreis != null && mw(e.playerId) > 0 ? [e.wunschpreis / mw(e.playerId)] : [])))}`).join(" "));
const ausListe = [
  ...neueAngebote.filter((a) => (a.status === "angenommen" || a.status === "ausgefuehrt") && angeboten.has(a.playerId)).map((a) => a.verkaeuferTeamId),
  ...neueAusland.filter((a) => (a.status === "angenommen" || a.status === "vollzogen") && angeboten.has(a.playerId)).map((a) => a.teamId),
];
console.log("Verkaeufe aus der Liste:", ausListe.length, "· hoechstens je Klub:", Math.max(0, ...Object.values(zaehle(ausListe, (t) => t))));
console.log("Kleinster Kader: wir", Math.min(...ende.teams.map((t) => ende.rosters.filter((r) => r.teamId === t.teamId).length)), "· Ausland", Math.min(...(ende.schattenWelt?.teams ?? []).map((t) => t.spieler.length)), "· Klubs im Ausland mit ueberzaehligen Eintraegen:", new Set(liste.filter((e) => welt(e.teamId) === "ausland" && e.grund === "ueberzaehlig").map((e) => e.teamId)).size);
