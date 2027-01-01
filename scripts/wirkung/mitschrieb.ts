/**
 * WIRKUNGS-TRACKING, MITSCHRIEB: was der Spielstand vergisst (nur letzte Saison oder nur „jetzt“). Der Messlauf schreibt je Spieltag
 * und je Saisonende eine Zeile in `wirkung-mitschrieb.jsonl`; die Auswertung liest sie, wenn sie da ist. Nur lesend.
 */
import fs from "node:fs";
import path from "node:path";

import type { GameState } from "@/lib/data/olyDataTypes";

import { ATTRIBUTE } from "../saisonlauf-bericht";
import { saisonNr } from "./daten";

type Obj = Record<string, any>;
const liste = (x: unknown): Obj[] => (Array.isArray(x) ? (x as Obj[]) : []);
const r1 = (x: number) => Math.round(x * 10) / 10;

export const MITSCHRIEB_DATEI = "wirkung-mitschrieb.jsonl";

export type SpieltagNotiz = {
  art: "spieltag";
  saison: number;
  spieltag: string;
  /** Moral je Kaderspieler. */
  moral: Record<string, number>;
  /** Form je Kaderspieler. */
  form: Record<string, number>;
  kapitaene: Record<string, string>;
};

export type SaisonNotiz = {
  art: "saisonende";
  saison: number;
  /** Moral je Kaderspieler am Saisonende. */
  moralEnde: Record<string, number>;
  /** Aus dem Endstand eines alten Laufs nachgetragen, nicht waehrend des Laufs mitgeschrieben. */
  nachgetragen?: boolean;
  ansprachen: Obj[];
  ansagen: Obj[];
  derbys: Obj[];
  wechselWuensche: Array<{ playerId: string; teamId: string }>;
  leiden: Obj[];
  /** Mittel der laufenden Beziehungswerte zwischen Mitspielern je Klub. */
  zusammenhalt: Record<string, number>;
  /** Mittlere Attributsumme der besten 11 je Klub, je Gruppe („uns liga1“, „AUR liga2“ …). */
  staerke: Record<string, number>;
};

export type Notiz = SpieltagNotiz | SaisonNotiz;

export function zusammenhaltJeKlub(g: GameState): Record<string, number> {
  const von = ((g.seasonState as unknown as Obj).spielerBeziehungen?.von ?? {}) as Record<string, Record<string, { laufend?: number }>>;
  const kader = new Map<string, string[]>();
  for (const r of g.rosters) kader.set(r.teamId, [...(kader.get(r.teamId) ?? []), r.playerId]);
  return Object.fromEntries(
    [...kader].map(([team, ids]) => {
      let summe = 0;
      for (const a of ids) for (const b of ids) if (a !== b) summe += Number(von[a]?.[b]?.laufend ?? 0);
      return [team, Math.round((summe / Math.max(1, ids.length * (ids.length - 1))) * 1000) / 1000];
    }),
  );
}

export function staerkeJeGruppe(g: GameState): Record<string, number> {
  const summe = new Map(
    g.players.map((p) => [p.id, ATTRIBUTE.reduce((a, k) => a + Number((p.attributeSheetStats as unknown as Obj | undefined)?.[k] ?? 0), 0)]),
  );
  const ligen = ((g.seasonState as unknown as Obj).leagueByTeamId ?? {}) as Record<string, string>;
  const klubs = new Map<string, string[]>();
  const gruppe = new Map<string, string>();
  for (const r of g.rosters) {
    klubs.set(r.teamId, [...(klubs.get(r.teamId) ?? []), r.playerId]);
    gruppe.set(r.teamId, `uns ${ligen[r.teamId] ?? "?"}`);
  }
  for (const t of g.schattenWelt?.teams ?? []) {
    klubs.set(t.id, t.spieler.map((s) => s.p));
    gruppe.set(t.id, `${(t as unknown as Obj).k} liga${(t as unknown as Obj).liga}`);
  }
  const jeGruppe = new Map<string, number[]>();
  for (const [klub, ids] of klubs) {
    const beste = ids.map((id) => summe.get(id) ?? 0).sort((a, b) => b - a).slice(0, 11);
    if (!beste.length) continue;
    const name = gruppe.get(klub)!;
    jeGruppe.set(name, [...(jeGruppe.get(name) ?? []), beste.reduce((a, b) => a + b, 0) / beste.length]);
  }
  return Object.fromEntries([...jeGruppe].map(([n, w]) => [n, r1(w.reduce((a, b) => a + b, 0) / w.length)]));
}

export function spieltagNotiz(g: GameState, spieltag: string): SpieltagNotiz {
  const imKader = new Set(g.rosters.map((r) => r.playerId));
  const s = g as unknown as Obj;
  return {
    art: "spieltag",
    saison: saisonNr(g.season.id),
    spieltag,
    moral: Object.fromEntries(liste(s.playerMoraleState).filter((m) => imKader.has(m.playerId)).map((m) => [m.playerId, r1(Number(m.morale))])),
    form: Object.fromEntries(liste(s.playerFormState).filter((m) => imKader.has(m.playerId)).map((m) => [m.playerId, r1(Number(m.form))])),
    kapitaene: Object.fromEntries(liste(s.teamCaptains).map((k) => [k.teamId, k.playerId])),
  };
}

export function saisonNotiz(g: GameState, seasonId: string = g.season.id): SaisonNotiz {
  const ss = g.seasonState as unknown as Obj;
  const id = seasonId;
  const dieser = (x: unknown) => liste(x).filter((e) => e.seasonId === id);
  return {
    art: "saisonende",
    saison: saisonNr(id),
    moralEnde: spieltagNotiz(g, "").moral,
    ansprachen: dieser(ss.ansprachen),
    ansagen: dieser(ss.ansagen),
    derbys: dieser(ss.derbyBuch),
    wechselWuensche: liste(ss.wechselWuensche).map((w) => ({ playerId: w.playerId, teamId: w.teamId })),
    leiden: dieser(ss.leidenEreignisse),
    zusammenhalt: zusammenhaltJeKlub(g),
    staerke: staerkeJeGruppe(g),
  };
}

export function schreibeNotiz(ordner: string, notiz: Notiz): void {
  fs.appendFileSync(path.join(ordner, MITSCHRIEB_DATEI), `${JSON.stringify(notiz)}\n`);
}

/** Fuer alte Laeufe ohne Mitschrieb: was der Endstand von der letzten gespielten Saison noch weiss. */
export function nachtragNotiz(g: GameState): SaisonNotiz | null {
  const letzte = ((g.seasonState as unknown as Obj).seasonSnapshots as Obj[] | undefined)?.map((s) => String(s.seasonId)).sort((a, b) => saisonNr(a) - saisonNr(b)).at(-1);
  return letzte ? { ...saisonNotiz(g, letzte), nachgetragen: true } : null;
}

/** Liest den Mitschrieb; nach einer Fortsetzung doppelte Zeilen: die letzte gilt. */
export function leseNotizen(ordner: string): Notiz[] {
  const datei = path.join(ordner, MITSCHRIEB_DATEI);
  if (!fs.existsSync(datei)) return [];
  const zeilen = new Map<string, Notiz>();
  for (const z of fs.readFileSync(datei, "utf8").split("\n")) {
    if (!z.trim()) continue;
    const n = JSON.parse(z) as Notiz;
    zeilen.set(`${n.art}|${n.saison}|${n.art === "spieltag" ? n.spieltag : ""}`, n);
  }
  return [...zeilen.values()];
}
