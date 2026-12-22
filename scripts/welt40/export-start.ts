/**
 * Holt den Startstand des 40-Saisons-Modells aus einem Spielstand-Abbild (SQLite) und schreibt eine kleine JSON-Datei.
 * Aufruf: npx tsx scripts/welt40/export-start.ts <pfad.sqlite> [ziel.json]
 * Das Abbild wird nur gelesen. Verwendet wird der Stand aus Messlauf 7 (Saison 2, Spieltag 8).
 */
import fs from "node:fs";
import zlib from "node:zlib";

import Database from "better-sqlite3";

import { knotenAbbildung } from "@/lib/alter/attribut-streckung";
import { gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";

const [, , quelle, ziel = "scripts/welt40/start-lauf7.json"] = process.argv;
if (!quelle) throw new Error("Aufruf: npx tsx scripts/welt40/export-start.ts <pfad.sqlite> [ziel.json]");

const db = new Database(quelle, { readonly: true });
const lies = (wert: unknown): any => {
  if (Buffer.isBuffer(wert)) return JSON.parse((wert[0] === 0x1f && wert[1] === 0x8b ? zlib.gunzipSync(wert) : wert).toString("utf8"));
  return JSON.parse(String(wert));
};
const zeilen = (tabelle: string): any[] => (db.prepare(`select payload_json from ${tabelle}`).all() as any[]).map((z) => lies(z.payload_json));

const state = zeilen("season_states")[0];
const meta = zeilen("game_metadata")[0];
const spieler = zeilen("players").map((z) => z.player ?? z);
const kader = zeilen("rosters");
const teams = zeilen("teams");
const saison = Number(String(state.seasonId).match(/(\d+)/)?.[1] ?? 1);

const potenzial = new Map<string, number>(meta.playerPotential.map((p: any) => [p.playerId, p.hiddenPotentialScore]));
const leben = new Map<string, any>(meta.playerLifecycle.map((p: any) => [p.playerId, p]));
const attrsGameState = { seasonState: state, season: { id: state.seasonId } } as any;

type Vertrag = { klub: string; gehalt: number; jahre: number };
const vertrag = new Map<string, Vertrag>();
for (const r of kader) {
  const jahre = Math.max(1, Number(r.contractEndSeasonNumber ?? saison) - saison + 1);
  vertrag.set(r.playerId, { klub: r.teamId, gehalt: r.negotiatedAnnualSalary ?? r.salary, jahre });
}
const klubs: Array<{ id: string; land: string; liga: 1 | 2; kasse: number }> = teams.map((t) => ({
  id: t.teamId,
  land: "OLY",
  liga: state.leagueByTeamId[t.teamId] === "liga2" ? 2 : 1,
  kasse: t.cash,
}));
for (const t of meta.schattenWelt.teams) {
  klubs.push({ id: t.id, land: t.k, liga: t.liga, kasse: t.kasse });
  for (const s of t.spieler) vertrag.set(s.p, { klub: t.id, gehalt: s.g, jahre: Math.max(1, s.e) });
}

const r2 = (x: number) => Math.round(x * 100) / 100;
// Reine Attribute (für den Nachlauf): Grundwerte aus der Datenbank, ungestreckt.
const ZWOELF = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const mittel12 = (w: Record<string, number>) => ZWOELF.reduce((s, a) => s + (w[a] ?? 0), 0) / ZWOELF.length;
const grundwerte = new Map<string, Record<string, number>>((db.prepare("select payload_json from player_baseline_catalog").all() as any[]).map((z) => lies(z.payload_json)).map((b) => [b.playerId, b.attributes]));
/** Wiedergeborene: Grundwerte mal 0,65; der Abstand zwischen Gesamtwert und reinem Schnitt wird so gemessen, wie das Spiel ihn sieht. */
const versatzNachGeburt = (w: Record<string, number>) => {
  const skaliert = Object.fromEntries(ZWOELF.map((a) => [a, (w[a] ?? 0) * 0.65])) as Record<string, number>;
  return gesamtwertAusAttributen(skaliert as never) - mittel12(skaliert);
};
const namen = ["id", "klub", "alter", "staerke", "potenzial", "entwicklung", "verlauf", "abbauStart", "tempo", "karriereEnde", "mw", "forderung", "gehalt", "jahre", "schnitt", "versatz", "grund", "grundMittel", "versatzNeu"];
const liste = spieler.map((p) => {
  const lb = leben.get(p.id);
  const v = vertrag.get(p.id);
  const g = gesamtwertAufAlteSkala(attrsGameState, gesamtwertAusAttributen(p.attributeSheetStats));
  // Echter Schnitt: neue Spiele strecken die Attribute (attributSkala); hier wird der Schnitt zurückgerechnet.
  const s = state.attributSkalaAnker;
  const echt = s ? knotenAbbildung(s.mittelNeu, s.mittelAlt, mittel12(p.attributeSheetStats)) : mittel12(p.attributeSheetStats);
  return [
    p.id,
    v ? v.klub : "",
    lb ? lb.alterBasis + (saison - lb.basisSaison) : p.age,
    r2(g),
    r2(potenzial.get(p.id) ?? g),
    lb?.entwicklung ?? "normal",
    lb?.verlauf ?? "regel",
    lb?.abbauStart ?? 33,
    lb?.abbauTempo ?? 0.04,
    lb?.karriereEnde ?? 37,
    r2(p.marketValue),
    r2(p.salaryDemand),
    v ? r2(v.gehalt) : 0,
    v ? v.jahre : 0,
    r2(echt),
    r2(g - echt),
    r2(gesamtwertAusAttributen((grundwerte.get(p.id) ?? p.attributeSheetStats) as never)),
    r2(mittel12(grundwerte.get(p.id) ?? p.attributeSheetStats)),
    r2(versatzNachGeburt(grundwerte.get(p.id) ?? p.attributeSheetStats)),
  ];
});
const anker = state.attributSkalaAnker;
fs.writeFileSync(ziel, JSON.stringify({ saison, anker: anker ? { alt: anker.gesamtAlt, neu: anker.gesamtNeu, faktor: anker.faktor } : null, klubs, namen, spieler: liste }));
console.log(`${ziel}: ${klubs.length} Klubs, ${liste.length} Spieler, ${[...vertrag.keys()].length} mit Vertrag, Saison ${saison}`);
