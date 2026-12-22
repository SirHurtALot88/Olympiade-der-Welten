/**
 * ZAEHLER FUER DEN MESSLAUF (22.12.): haelt nach jedem Spieltag und an jedem Kontrollpunkt fest, was fuer „funktionieren Vertraege und Transfers?“ gebraucht wird.
 * Je Aufruf eine Zeile in `zaehl.jsonl`: Orte/Gehalt/Vertragsende aller gebundenen Spieler, Kassen, Kredite und nur das NEUE bzw. Geaenderte an Angeboten,
 * Vorvertraegen, Vertragsereignissen, Verletzungen und Transfers. Ausgewertet wird danach (`scripts/werte-claude-lauf-aus.py`), ohne den Lauf zu wiederholen.
 * Nur lesend; veraendert nie den Spielstand.
 */
import fs from "node:fs";
import path from "node:path";

import type { GameState } from "@/lib/data/olyDataTypes";
import { verkaeuferPreis } from "@/lib/market/angebot-preis";
import { sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { auslandBuchungFuer } from "@/lib/resolve/ausland-buchung";
import { auslandMarktAktivFuer } from "@/lib/resolve/ausland-markt";
import { schattenBremseFuer } from "@/lib/resolve/schatten-bremse";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { angebotsGehaltJeLand } from "@/lib/schatten/auslands-angebote";
import { bereiteKaeufer, pruefeKaufMitSicht } from "@/lib/schatten/auslands-kern";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { auslandsPreisFuerSpieler } from "@/lib/schatten/auslands-preis";
import { auslandsEinnahmen } from "@/lib/schatten/schatten-kern";
import { mitLohnKlassen } from "@/lib/schatten/schatten-lohn";
import { SCHATTEN_STAMM, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
import { getLeagueOf } from "@/lib/season/league-split";

type Zeile = Record<string, any>;
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Zeitpunkte, an denen gezaehlt wird, welche Auslandsklubs ueberhaupt einen Ligaspieler holen duerften. */
const ZIEL_PUNKTE = /^(nach-draft|s\d+-spieltag-(3|10)|s\d+-nach-verlaengern)$/;

/**
 * KLUBS OHNE ZIEL je Auslandsliga, mit derselben Pruefung wie das Spiel (Rolle, Gehaltsforderung). Waehrend der Saison rechnet das Spiel die Einnahmen nach der
 * freien Formel, beim Saisonwechsel (`wechsel`) nach dem Sponsor-Topf. Grund je Klub ohne Ziel: Geld vor Passung, denn wer an Gehalt oder Kasse scheitert,
 * haette den Spieler gebrauchen koennen.
 */
function zaehleZiele(gs: any, wechsel: boolean) {
  const welt = gs.schattenWelt;
  if (!welt) return null;
  return mitLohnKlassen(gs, () => {
    const mw = new Map<string, number>(gs.players.map((p: any) => [p.id, p.marketValue]));
    const spieler = new Map<string, any>(gs.players.map((p: any) => [p.id, p]));
    const gehalt = new Map<string, ReturnType<typeof angebotsGehaltJeLand>>();
    for (const r of gs.rosters) if (spieler.has(r.playerId)) gehalt.set(r.playerId, angebotsGehaltJeLand(gs, spieler.get(r.playerId), r));
    const stammVon = new Map(SCHATTEN_STAMM.map((x) => [x.id, x] as const));
    const plan = wechsel && auslandBuchungFuer(gs) === "neu" ? auslandsEinnahmen({ teams: welt.teams, stammVon, faktor: 1, topfAlt: welt.topf, modus: "neu", ligageld: welt.ligageld ? {} : null }).plan : null;
    const bezug = unserBestes6Von(gs);
    const bremse = schattenBremseFuer(gs);
    const markt = auslandMarktAktivFuer(gs);
    const vkWeg = vkWegAktivFuer(gs);
    const je: Record<string, { klubs: number; ohne: number; erlaubt: number; gruende: Record<string, number> }> = {};
    for (const klub of welt.teams) {
      const stamm = stammVon.get(klub.id);
      if (!stamm) continue;
      const sicht = bereiteKaeufer({ team: klub, stamm, mwVon: (id) => mw.get(id), unserBestes6: bezug, bremse, markt, einnahmenPlan: plan?.get(klub.id) });
      const gruende: Record<string, number> = {};
      let erlaubt = 0;
      for (const r of gs.rosters) {
        const wert = mw.get(r.playerId) ?? 0;
        const x = pruefeKaufMitSicht(sicht, wert, auslandsPreisFuerSpieler(wert, klub.k, 0, vkWeg), gehalt.get(r.playerId)?.(klub.k), r.playerId);
        if (x.ok) erlaubt += 1;
        else gruende[x.grund] = (gruende[x.grund] ?? 0) + 1;
      }
      const e = (je[`${klub.k}-L${klub.liga}`] ??= { klubs: 0, ohne: 0, erlaubt: 0, gruende: {} });
      e.klubs += 1;
      e.erlaubt += erlaubt;
      if (erlaubt) continue;
      e.ohne += 1;
      const geld = (["gehalt", "kasse"] as const).filter((g) => gruende[g]).sort((a, b) => gruende[b]! - gruende[a]!)[0];
      const grund = geld ?? Object.entries(gruende).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "-";
      e.gruende[grund] = (e.gruende[grund] ?? 0) + 1;
    }
    return je;
  });
}

export function erstelleZaehler(saveId: string, ordner: string) {
  const datei = path.join(ordner, "zaehl.jsonl");
  /** id -> Zustand, damit jede Zeile nur Neues traegt. Bei Fortsetzung aus der Datei aufgebaut. */
  const gesehen = new Map<string, string>();
  if (fs.existsSync(datei)) {
    for (const z of fs.readFileSync(datei, "utf8").split("\n").filter(Boolean)) {
      for (const [art, liste] of Object.entries((JSON.parse(z) as Zeile).neu ?? {})) for (const e of liste as Zeile[]) gesehen.set(`${art}|${e.id}`, e.stand);
    }
  }
  let vorher: GameState | null = null;

  const richtpreis = (gs: any, verkaeufer: string, playerId: string): number | null => {
    try {
      const unser = gs.teams.some((t: any) => t.teamId === verkaeufer);
      const vp = verkaeuferPreis(unser ? gs : sichtFuerSpieler(gs, playerId), verkaeufer, playerId, saveId) as any;
      return vp.ok ? r2(vp.richtpreis) : null;
    } catch {
      return null;
    }
  };

  return function erfasse(gameState: GameState, label: string) {
    const gs = gameState as any;
    const ss = gs.seasonState;
    const spieler = new Map<string, any>(gs.players.map((p: any) => [p.id, p]));
    const mw = (id: string) => r2(marktwertFuer(gs, spieler.get(id)) ?? 0);
    const orte: Record<string, [string, number, number]> = {};
    for (const r of gs.rosters) orte[r.playerId] = [r.teamId, r2(r.salary ?? 0), r.contractLength ?? 0];
    const klubs: Record<string, [number, number, string]> = {};
    let doppelt = 0;
    for (const t of gs.schattenWelt?.teams ?? []) {
      klubs[t.id] = [r2(t.kasse), t.spieler.length, `${t.k}-L${t.liga}`];
      for (const v of t.spieler) {
        if (orte[v.p]) doppelt += 1;
        orte[v.p] = [t.id, r2(v.g ?? 0), v.e ?? 0];
      }
    }
    const teams: Record<string, [number, number, string]> = {};
    const kader = new Map<string, number>();
    for (const r of gs.rosters) kader.set(r.teamId, (kader.get(r.teamId) ?? 0) + 1);
    for (const t of gs.teams) teams[t.teamId] = [r2(t.cash ?? 0), kader.get(t.teamId) ?? 0, String(getLeagueOf(gs, t.teamId) ?? "?")];
    const nachMw = gs.players.map((p: any) => [p.id, mw(p.id)] as const).sort((a: any, b: any) => b[1] - a[1]);

    const neu: Record<string, Zeile[]> = {};
    const merke = (art: string, id: string, stand: string, daten: () => Zeile) => {
      const k = `${art}|${id}`;
      if (gesehen.get(k) === stand) return;
      gesehen.set(k, stand);
      (neu[art] ??= []).push({ id, stand, ...daten() });
    };
    for (const a of ss.angebote ?? [])
      merke("angebote", a.id, `${a.status}|${a.grund ?? ""}|${a.betrag}`, () => ({
        saisonId: a.seasonId, kaeufer: a.kaeuferTeamId, verkaeufer: a.verkaeuferTeamId, playerId: a.playerId, art: a.anbieterart, betrag: a.betrag, gegen: a.gegenBetrag ?? null,
        status: a.status, grund: a.grund ?? null, runde: a.runde ?? null, mw: mw(a.playerId), richtpreis: richtpreis(gs, a.verkaeuferTeamId, a.playerId),
      }));
    for (const a of ss.auslandsAngebotListe ?? [])
      merke("auslandsAngebote", a.id, `${a.status}|${a.betrag}`, () => ({
        saisonId: a.seasonId, team: a.teamId, klub: a.kaeuferId, playerId: a.playerId, betrag: a.betrag, mw: a.mw, gehaltJetzt: a.gehaltJetzt, gehaltDort: a.gehaltDort, status: a.status, grund: a.grund ?? null, fenster: a.fenster ?? null,
      }));
    for (const v of ss.vorvertraege ?? [])
      merke("vorvertraege", v.id, `${v.status}|${v.grund ?? ""}`, () => ({
        saisonId: v.seasonId, von: v.vonTeamId, ziel: v.zielTeamId, ausland: Boolean(v.ausland), playerId: v.playerId, art: v.anbieterart, gehalt: v.gehalt, referenzGehalt: v.referenzGehalt,
        erstelltSpieltag: v.erstelltSpieltag, status: v.status, grund: v.grund ?? null,
      }));
    for (const e of ss.contractEvents ?? [])
      merke("vertraege", e.eventId, "x", () => ({ saisonId: e.seasonId, team: e.teamId, playerId: e.playerId, ereignis: e.eventType, quelle: e.source, alt: e.oldSalary, neuGehalt: e.newSalary, laufzeit: e.newLength, grund: e.decisionReason ?? null, mw: e.marketValueAtExit ?? mw(e.playerId) }));
    for (const e of ss.injuryEvents ?? [])
      if (e.result === "injured") merke("verletzungen", e.eventId, "x", () => ({ saisonId: e.seasonId, spieltagId: e.matchdayId, team: e.teamId, playerId: e.playerId, ausfall: e.unavailableForMatchdays ?? 1, ursache: e.ursache ?? null }));
    for (const l of ss.loans ?? [])
      merke("kredite", l.loanId, `${l.status}|${l.principalOutstanding}`, () => ({ team: l.borrowerTeamId, saisonId: l.originatedSeasonId, summe: l.principalOriginal, offen: l.principalOutstanding, zweck: l.zweck ?? null, fenster: l.uebergangsFensterSaison ?? null, geber: l.lenderType, status: l.status }));
    for (const t of gs.transferHistory ?? [])
      merke("transfers", t.id, "x", () => {
        const vor = vorher as any;
        const rp = vor && t.transferType === "buy" && t.fromTeamId && vor.players.some((p: any) => p.id === t.playerId) ? richtpreis(vor, t.fromTeamId, t.playerId) : null;
        return { saisonId: t.seasonId, spieltagId: t.matchdayId ?? null, art: t.transferType, quelle: t.source ?? null, von: t.fromTeamId, nach: t.toTeamId, playerId: t.playerId, fee: t.fee, gehalt: t.salary, mw: t.marketValue, richtpreis: rp, grund: t.grund ?? null, aufloesung: t.aufloesung ?? false };
      });

    const zeile = {
      label,
      saisonId: gs.season.id,
      saison: Number(String(gs.season.id).replace(/\D/g, "")),
      spieltag: gebuchteSpieltage(gs),
      phase: gs.gamePhase,
      figuren: gs.players.length,
      figurenEindeutig: spieler.size,
      doppelt,
      frei: gs.players.filter((p: any) => !orte[p.id]).length,
      topFrei: nachMw.slice(0, 200).filter(([id]: any) => !orte[id]).map(([id, wert]: any, i: number) => [spieler.get(id)?.name ?? id, wert, i]),
      top100Frei: nachMw.slice(0, 100).filter(([id]: any) => !orte[id]).length,
      teams,
      klubs,
      orte,
      neu,
      ziele: ZIEL_PUNKTE.test(label) ? zaehleZiele(gs, label.endsWith("nach-verlaengern")) : undefined,
    };
    fs.appendFileSync(datei, `${JSON.stringify(zeile)}\n`);
    vorher = gameState;
  };
}
