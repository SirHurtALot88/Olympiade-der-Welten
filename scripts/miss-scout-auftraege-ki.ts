// ===================================================================================
// SCOUTING-AUFTRÄGE, MESSUNG MIT 32 KI-TEAMS ÜBER EINE SAISON (13.12., PR 3 und 4; docs/design/scouting-auftraege-chefscout-13-12.md).
//
// Rechnet auf einer KOPIE des live-save-Abbilds alle Spieltage einer Saison durch (nur das Scouting, keine Spiele, Kader bleiben stehen) und misst:
//   - Gebühren je Team und im Ganzen, Zahl der Aufträge je Quelle
//   - Sichtungen und Funde je KI-Team, Quote der Funde, die der KI-Merkliste nützen (Kaufnutzen > Stop) gegen die Grundquote im Markt
//   - Wirkung auf den Kaufplan: was die KI-Teams (Kaufplaner `planOrganicDraftForTeam`) vorher und nachher kaufen würden
//   - Dauer je Spieltag, Größe des Spielstands (Aufträge, Wissen, Wunschliste), Gerüchte
// Schreibt nichts.
//
// AUFRUF: OLY_APP_SQLITE_PATH=<kopie.sqlite> npx tsx scripts/miss-scout-auftraege-ki.ts [saveId] [--ohne-plan]
// ===================================================================================
import { berechneKiMerklisteFuerTeam, istKiTeam } from "@/lib/ai/ki-merkliste";
import { planOrganicDraftForTeam } from "@/lib/ai/organic-squad/draft-adapter";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleScoutAuftragRegel } from "@/lib/resolve/scout-auftrag-regel";
import { advanceScoutIntelTick } from "@/lib/scouting/facility-scout-pipeline-service";
import { fuehreScoutAuftraegeMitChefscout } from "@/lib/scouting/scout-chefscout";
import { scoutAuftragStand } from "@/lib/scouting/scout-auftraege";

if (!process.env.OLY_APP_SQLITE_PATH) {
  console.error("OLY_APP_SQLITE_PATH fehlt: dieses Skript liest nur aus einer Kopie.");
  process.exit(1);
}
const SAVE = process.argv.find((a, i) => i >= 2 && !a.startsWith("--")) ?? process.env.IB_SAVE ?? "new-game-1795114260527-nzr0z9";
const OHNE_PLAN = process.argv.includes("--ohne-plan");
const save = createPersistenceService().getSaveById(SAVE);
if (!save) throw new Error(`Spielstand ${SAVE} nicht gefunden`);
// Wie ein NEUES Spiel: die Regel gilt ab Spieltag 1 (der Lade-Stempel des Abbilds setzt sie erst ab dem ersten ungewerteten Spieltag).
const roh = save.gameState;
let gs: GameState = stempleScoutAuftragRegel({
  ...roh,
  seasonState: { ...roh.seasonState, scoutAuftragRegel: { seasonId: roh.season.id, wechsel: [{ ab: null, format: "neu" }] } },
} as GameState);
const ids = gs.season.matchdayIds ?? [];
console.log(`${SAVE}: ${gs.season.id}, ${ids.length} Spieltage, ${gs.teams.length} Teams, ${gs.players.length} Spieler, Stempel ${JSON.stringify(gs.seasonState.scoutAuftragRegel?.wechsel)}`);

const kiTeams = gs.teams.filter((t) => istKiTeam(gs, t.teamId));
const menschen = gs.teams.filter((t) => !istKiTeam(gs, t.teamId));
console.log(`KI-Teams ${kiTeams.length}, Menschen ${menschen.length}`);
const kb = (wert: unknown) => Math.round(JSON.stringify(wert ?? null).length / 1024);
const groesseVor = { auftraege: kb(gs.seasonState.scoutAuftraegeByTeamId), wissen: kb(gs.seasonState.scoutIntelByTeamId), wunsch: kb(gs.seasonState.transferWishlist) };
const kasseVor = new Map(gs.teams.map((t) => [t.teamId, t.cash] as const));

// ---- Kaufplan vorher ------------------------------------------------------------------------------------------------------
type Plan = { kaeufe: string[]; endkasse: number };
function kaufplaene(zustand: GameState): Map<string, Plan> {
  const ergebnis = new Map<string, Plan>();
  const besetzt = new Set((zustand.rosters ?? []).map((r) => r.playerId));
  const frei = zustand.players.filter((p) => !besetzt.has(p.id));
  for (const team of kiTeams) {
    const eigene = new Set((zustand.rosters ?? []).filter((r) => r.teamId === team.teamId).map((r) => r.playerId));
    const plan = planOrganicDraftForTeam({
      gameState: zustand,
      team: zustand.teams.find((t) => t.teamId === team.teamId)!,
      identity: zustand.teamIdentities.find((i) => i.teamId === team.teamId),
      startingSquad: zustand.players.filter((p) => eigene.has(p.id)),
      candidates: frei,
      draftSeed: null,
    });
    ergebnis.set(team.teamId, { kaeufe: plan.decisions.map((d) => d.playerId), endkasse: plan.finalCash });
  }
  return ergebnis;
}
const tPlan0 = Date.now();
const planVorher = OHNE_PLAN ? null : kaufplaene(gs);
if (planVorher) console.log(`Kaufplan vorher: ${Date.now() - tPlan0} ms, ${[...planVorher.values()].reduce((s, p) => s + p.kaeufe.length, 0)} Käufe in Summe`);

// ---- Eine Saison Spieltage ------------------------------------------------------------------------------------------------
const dauer: number[] = [];
for (const matchdayId of ids) {
  const t0 = Date.now();
  gs = fuehreScoutAuftraegeMitChefscout(advanceScoutIntelTick({ gameState: gs, phase: "matchday", matchdayId }), { matchdayId });
  dauer.push(Date.now() - t0);
}
const summe = (liste: number[]) => liste.reduce((a, b) => a + b, 0);
console.log(`\nSpieltage ${dauer.length}: Dauer je Spieltag Mittel ${Math.round(summe(dauer) / dauer.length)} ms, erster ${dauer[0]} ms, max ${Math.max(...dauer)} ms`);

// ---- Gebühren, Aufträge, Funde --------------------------------------------------------------------------------------------
const zeilen = gs.teams.map((team) => {
  const stand = scoutAuftragStand(gs, team.teamId);
  const gebuehr = summe(stand.gebuehren.map((g) => g.betrag));
  const funde = summe(stand.auftraege.map((a) => a.funde.length));
  const knapp = summe(stand.auftraege.map((a) => a.knappDaneben.length));
  const gesichtet = summe(stand.auftraege.map((a) => a.gesichtet.length));
  return { team, ki: istKiTeam(gs, team.teamId), stand, gebuehr, funde, knapp, gesichtet, kasseDelta: Math.round((team.cash - (kasseVor.get(team.teamId) ?? 0)) * 10) / 10 };
});
const quellen: Record<string, number> = {};
for (const z of zeilen) for (const a of z.stand.auftraege) quellen[a.quelle] = (quellen[a.quelle] ?? 0) + 1;
console.log(`Aufträge je Quelle: ${JSON.stringify(quellen)}`);
const ki = zeilen.filter((z) => z.ki);
const median = (liste: number[]) => [...liste].sort((a, b) => a - b)[Math.floor(liste.length / 2)] ?? 0;
console.log(`KI-Teams: Sichtungen je Team min ${Math.min(...ki.map((z) => z.gesichtet))} / Median ${median(ki.map((z) => z.gesichtet))} / max ${Math.max(...ki.map((z) => z.gesichtet))}; Funde Median ${median(ki.map((z) => z.funde))}, knapp daneben Median ${median(ki.map((z) => z.knapp))}`);
console.log(`Gebühren: KI-Teams zusammen ${summe(ki.map((z) => z.gebuehr)).toFixed(1)} C (Median ${median(ki.map((z) => z.gebuehr)).toFixed(1)} C je Team), Menschen ${menschen.map((t) => `${t.teamId} ${zeilen.find((z) => z.team.teamId === t.teamId)!.gebuehr.toFixed(1)} C`).join(", ") || "-"}`);
console.log(`Plätze/Office: ${[...new Set(zeilen.map((z) => z.stand.auftraege.length))].sort().join("/")} Aufträge je Team; Teams mit ruhenden Aufträgen (leere Kasse): ${zeilen.filter((z) => z.stand.auftraege.some((a) => a.letzterLauf?.ruhte)).length}`);

// ---- Quote der Funde, die der KI nützen -------------------------------------------------------------------------------------
let fundeGesamt = 0;
let fundeAufMerkliste = 0;
let gesichtetGesamt = 0;
let gesichtetAufMerkliste = 0;
let grundquoteSumme = 0;
let grundquoteN = 0;
const tMerk0 = Date.now();
for (const z of ki) {
  // Aufträge suchen nur freie Spieler (Standard), also zählt auch nur der freie Teil der Merkliste.
  const liste = new Set(berechneKiMerklisteFuerTeam(gs, z.team.teamId).filter((e) => e.besitzerTeamId === null).map((e) => e.playerId));
  const frei = gs.players.length - (gs.rosters ?? []).length;
  grundquoteSumme += liste.size / Math.max(1, frei);
  grundquoteN += 1;
  const funde = new Set(z.stand.auftraege.flatMap((a) => [...a.funde, ...a.knappDaneben].map((f) => f.playerId)));
  const gesichtet = new Set(z.stand.auftraege.flatMap((a) => a.gesichtet));
  fundeGesamt += funde.size;
  gesichtetGesamt += gesichtet.size;
  for (const id of funde) if (liste.has(id)) fundeAufMerkliste += 1;
  for (const id of gesichtet) if (liste.has(id)) gesichtetAufMerkliste += 1;
}
console.log(`\nMerkliste (Kaufnutzen > Stop), ${Date.now() - tMerk0} ms: Funde auf der Merkliste ${fundeAufMerkliste}/${fundeGesamt} (${Math.round((100 * fundeAufMerkliste) / Math.max(1, fundeGesamt))} %), alle Gesichteten ${gesichtetAufMerkliste}/${gesichtetGesamt} (${Math.round((100 * gesichtetAufMerkliste) / Math.max(1, gesichtetGesamt))} %), Grundquote im Markt ${Math.round((100 * grundquoteSumme) / Math.max(1, grundquoteN))} %`);

// ---- Kaufplan nachher -------------------------------------------------------------------------------------------------------
if (planVorher) {
  const planNachher = kaufplaene(gs);
  let gleich = 0;
  let anders = 0;
  let ausFunden = 0;
  let neueKaeufe = 0;
  for (const z of ki) {
    const vor = planVorher.get(z.team.teamId)!;
    const nach = planNachher.get(z.team.teamId)!;
    const funde = new Set(z.stand.auftraege.flatMap((a) => [...a.funde, ...a.knappDaneben].map((f) => f.playerId)));
    const vorSet = new Set(vor.kaeufe);
    for (const id of nach.kaeufe) {
      if (vorSet.has(id)) gleich += 1;
      else {
        anders += 1;
        if (funde.has(id)) ausFunden += 1;
      }
    }
    neueKaeufe += nach.kaeufe.filter((id) => !vorSet.has(id)).length;
  }
  const vorSumme = [...planVorher.values()].reduce((s, p) => s + p.kaeufe.length, 0);
  const nachSumme = [...planNachher.values()].reduce((s, p) => s + p.kaeufe.length, 0);
  console.log(`Kaufplan nachher: Käufe ${vorSumme} -> ${nachSumme}; unverändert ${gleich}, andere Spieler ${anders} (davon aus den Funden des Teams ${ausFunden}), Endkasse Summe ${[...planVorher.values()].reduce((s, p) => s + p.endkasse, 0).toFixed(0)} -> ${[...planNachher.values()].reduce((s, p) => s + p.endkasse, 0).toFixed(0)} C`);
  void neueKaeufe;
}

// ---- Größe, Gerüchte, Auto-Wunschliste ---------------------------------------------------------------------------------------
const groesseNach = { auftraege: kb(gs.seasonState.scoutAuftraegeByTeamId), wissen: kb(gs.seasonState.scoutIntelByTeamId), wunsch: kb(gs.seasonState.transferWishlist) };
console.log(`\nSpielstand-Größe (KiB, JSON): Aufträge ${groesseVor.auftraege} -> ${groesseNach.auftraege}, Wissen ${groesseVor.wissen} -> ${groesseNach.wissen}, Wunschliste ${groesseVor.wunsch} -> ${groesseNach.wunsch}, Gerüchte ${kb(gs.seasonState.scoutGeruechte)}`);
const geruechte = gs.seasonState.scoutGeruechte ?? [];
console.log(`Gerüchte im Spielstand ${geruechte.length} (je Spieltag höchstens 2), Teams mit Gerücht ${new Set(geruechte.map((g) => g.teamId)).size}, KI-Anteil ${Math.round((100 * geruechte.filter((g) => ki.some((z) => z.team.teamId === g.teamId)).length) / Math.max(1, geruechte.length))} %`);
for (const t of menschen) {
  const auto = (gs.seasonState.transferWishlist ?? []).filter((e) => e.teamId === t.teamId && e.autoScout).length;
  console.log(`Auto-Wunschliste ${t.teamId}: ${auto} Einträge`);
}
