/**
 * PROBE ANGEBOTE ZWISCHEN TEAMS V1 (20.12.): kleine Probe, keine Messung. Stempelt angebotVorgang/verhandlungRegel/transferImmer/transferMitte/
 * transferWechsel im Speicher auf neu, legt am Abbild Angebote an (menschliches Team als Kaeufer, KI-Kaeufer, KI-Kaeufer an den Menschen), laesst die
 * Verkaeufer-KI antworten (zwei Spieltagsabschluesse), oeffnet dann das Mittel-Fenster und fuehrt aus. Druckt Zahl der Angebote nach Status, Kassen
 * vorher/nachher, Kader. SCHREIBT in den Spielstand: IMMER auf die KOPIE zeigen.
 * Nutzung: OLY_APP_SQLITE_PATH=/tmp/probe.sqlite npx tsx scripts/probe-angebot-vorgang.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { legeAngebotAn, verwalteAngebote, fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { verkaeuferPreis } from "@/lib/market/angebot-preis";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";
import { stempleTransferImmer } from "@/lib/resolve/transfer-immer";
import { stempleTransferMitte } from "@/lib/resolve/transfer-mitte";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const persistence = createPersistenceService();
const save = persistence.getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const gestempelt = stempleAngebotVorgang(stempleVerhandlungRegel(stempleTransferImmer(stempleTransferWechsel(stempleTransferMitte(save.gameState)))));
const ab = { seasonId: gestempelt.season.id, wechsel: [{ ab: null, format: "neu" as const }] };
let gs: GameState = {
  ...gestempelt,
  seasonState: { ...gestempelt.seasonState, verhandlungRegel: ab, angebotVorgang: ab, transferImmer: ab, transferMitte: ab, transferWechsel: ab },
};
const r2 = (v: number) => Math.round(v * 100) / 100;
const mensch = gs.activeManagerTeamId ?? gs.teams.find((t) => !istKiTeam(gs, t.teamId))?.teamId;
if (!mensch) throw new Error("kein aktives Team");
const kassen = (g: GameState) => Object.fromEntries(g.teams.filter((t) => t.teamId === mensch || (g.seasonState.angebote ?? []).some((a) => a.kaeuferTeamId === t.teamId || a.verkaeuferTeamId === t.teamId)).map((t) => [t.teamId, r2(t.cash)]));
const zaehle = (g: GameState) => {
  const z: Record<string, number> = {};
  for (const a of g.seasonState.angebote ?? []) z[a.status] = (z[a.status] ?? 0) + 1;
  return z;
};
console.log(`Spielstand ${save.saveId} | ${gs.season.id} Spieltag ${gs.season.currentMatchday} | Mensch ${mensch} Kasse ${r2(gs.teams.find((t) => t.teamId === mensch)!.cash)}`);

// Kandidaten: Spieler fremder KI-Teams mit Preis.
const kandidaten = gs.rosters
  .filter((r) => r.teamId !== mensch && istKiTeam(gs, r.teamId))
  .map((r) => ({ r, p: verkaeuferPreis(gs, r.teamId, r.playerId, save.saveId) }))
  .filter((x) => x.p.ok && (x.r.contractLength ?? 0) > 0)
  .map((x) => ({ teamId: x.r.teamId, playerId: x.r.playerId, preis: (x.p as { richtpreis: number }).richtpreis, mw: (x.p as { marktwert: number }).marktwert }))
  .filter((x) => x.preis < 40)
  .slice(0, 400);
const nichtZuHaben = gs.rosters.filter((r) => r.teamId !== mensch && istKiTeam(gs, r.teamId)).filter((r) => !verkaeuferPreis(gs, r.teamId, r.playerId, save.saveId).ok).length;
console.log(`Spieler fremder KI-Teams mit Preis: ${kandidaten.length}+, nicht zu haben/Mindestkader: ${nichtZuHaben}; Preis ÷ MW Ø ${r2(kandidaten.reduce((a, k) => a + k.preis / Math.max(0.01, k.mw), 0) / Math.max(1, kandidaten.length))}`);

// Kaeufer: Teams, bei denen der Vorstand Abloese freigibt (im Abbild haben die meisten 0; gleiche Sperre wie beim Kauf).
const kaeufer = gs.teams
  .map((t) => ({ t, frei: kaufRahmen(gs, t.teamId).abloeseFrei }))
  .filter((x) => istKiTeam(gs, x.t.teamId) && Number.isFinite(x.frei) && x.frei > 2)
  .sort((a, b) => b.frei - a.frei);
console.log(`Kaeufer mit Vorstands-Freigabe > 2 C: ${kaeufer.map((x) => `${x.t.teamId} ${r2(x.frei)}`).join(", ")}`);
const waehle = (kaeuferId: string, grenze: number, ausser: string[]) =>
  kandidaten.find((k) => k.teamId !== kaeuferId && !ausser.includes(k.teamId) && k.preis <= grenze);
const [b1, b2, b3, b4, b5] = kaeufer;
const k1 = waehle(b1.t.teamId, b1.frei / 1.15, [])!;
const k2 = waehle(b2.t.teamId, b2.frei, [k1.teamId])!;
const k3 = waehle(b3.t.teamId, b3.frei, [k1.teamId, k2.teamId])!;
const menschSpieler = gs.rosters.find((r) => r.teamId === mensch && (r.contractLength ?? 0) > 0)!.playerId;
const versuche: Array<[string, string, string, number, "mensch" | "ki"]> = [
  [`${b1.t.teamId} bietet 100 % Richtpreis`, b1.t.teamId, k1.playerId, k1.preis, "mensch"],
  [`${b2.t.teamId} bietet 92 %`, b2.t.teamId, k2.playerId, k2.preis * 0.92, "mensch"],
  [`${b3.t.teamId} bietet 70 %`, b3.t.teamId, k3.playerId, k3.preis * 0.7, "mensch"],
  [`${b4.t.teamId} bietet auf denselben Spieler wie ${b1.t.teamId} 110 %`, b4.t.teamId, k1.playerId, k1.preis * 1.1, "ki"],
  [`${b5.t.teamId} bietet 3 C auf Spieler vom Menschen ${mensch}`, b5.t.teamId, menschSpieler, 3, "ki"],
];
for (const [text, team, pid, betrag, art] of versuche) {
  const e = legeAngebotAn(gs, { kaeuferTeamId: team, playerId: pid, betrag, anbieterart: art });
  if (e.ok) gs = e.gameState;
  console.log(`  ${text}: ${e.ok ? "angelegt " + r2(betrag) : "ABGELEHNT " + e.grund}`);
}
console.log("Nach Anlegen:", JSON.stringify(zaehle(gs)), "Kassen", JSON.stringify(kassen(gs)));

gs = verwalteAngebote(gs, { abschluss: false, saveId: save.saveId });
console.log("Nach Antwort der Verkaeufer-KI:", JSON.stringify(zaehle(gs)));
for (const a of gs.seasonState.angebote ?? []) console.log(`   ${a.anbieterart} ${a.kaeuferTeamId}→${a.verkaeuferTeamId} ${a.playerId} ${a.betrag} ${a.status}${a.gegenBetrag ? " gegen " + a.gegenBetrag : ""}${a.grund ? " (" + a.grund + ")" : ""}`);
for (let i = 1; i <= 3; i++) {
  gs = verwalteAngebote(gs, { abschluss: true, saveId: save.saveId });
  console.log(`Nach Spieltagsabschluss ${i}:`, JSON.stringify(zaehle(gs)));
}

// Frische Angebote fuers Fenster (die alten sind verfallen bzw. abgelehnt): zwei Kaeufer, zwei Spieler.
for (const [kae, k] of [[b1, k1], [b2, k2]] as const) {
  const e = legeAngebotAn(gs, { kaeuferTeamId: kae.t.teamId, playerId: k.playerId, betrag: k.preis });
  if (e.ok) gs = e.gameState;
  console.log(`  Fenster-Vorbereitung ${kae.t.teamId} ← ${k.playerId}: ${e.ok ? "angelegt" : "ABGELEHNT " + e.grund}`);
}
const kiE = legeAngebotAn(gs, { kaeuferTeamId: b4.t.teamId, playerId: k1.playerId, betrag: k1.preis * 1.1, anbieterart: "ki" });
if (kiE.ok) gs = kiE.gameState;
console.log(`  ${b4.t.teamId} überbietet auf ${k1.playerId}: ${kiE.ok ? "angelegt" : "ABGELEHNT " + kiE.grund}`);
// Fenster oeffnen: Spieltag mitte+1, nicht gewertet.
const mitte = mittelSpieltagNummer(gs)!;
const ziel = gs.season.matchdayIds[mitte];
gs = { ...gs, season: { ...gs.season, currentMatchday: mitte + 1 }, matchdayState: { ...gs.matchdayState, matchdayId: ziel, status: "planning" } };
persistence.saveSingleplayerState(save.saveId, gs, { status: save.status });
const vor = Object.fromEntries(gs.teams.map((t) => [t.teamId, t.cash]));
const kaderVor = Object.fromEntries(gs.teams.map((t) => [t.teamId, gs.rosters.filter((r) => r.teamId === t.teamId).length]));
const t0 = Date.now();
const erg = fuehreAngeboteAus({ saveId: save.saveId, persistence, abschluss: true });
const nach = persistence.getSaveById(save.saveId)!.gameState;
console.log(`Fenster (Spieltag ${mitte + 1}) ${r2((Date.now() - t0) / 1000)} s:`, JSON.stringify(erg));
console.log("Status danach:", JSON.stringify(zaehle(nach)));
for (const t of nach.teams) {
  const d = r2(t.cash - vor[t.teamId]);
  const dk = nach.rosters.filter((r) => r.teamId === t.teamId).length - kaderVor[t.teamId];
  if (d !== 0 || dk !== 0) console.log(`   ${t.teamId}: Kasse ${d >= 0 ? "+" : ""}${d}, Kader ${dk >= 0 ? "+" : ""}${dk}`);
}
const insgesamtVor = Object.values(vor).reduce((a, b) => a + b, 0);
const insgesamtNach = nach.teams.reduce((a, t) => a + t.cash, 0);
console.log(`Summe aller Kassen: ${r2(insgesamtVor)} → ${r2(insgesamtNach)} (Differenz ${r2(insgesamtNach - insgesamtVor)}: Restgehalt/Verkaufsabzug, nichts darf aus dem Nichts kommen)`);
for (const a of nach.seasonState.angebote ?? []) console.log(`   ${a.id} ${a.status}${a.preis ? " Preis " + a.preis : ""}${a.grund ? " (" + a.grund + ")" : ""}`);
