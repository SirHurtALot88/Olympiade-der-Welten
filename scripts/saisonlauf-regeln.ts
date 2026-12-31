/**
 * REGELPRUEFUNG JE SAISONENDE IM LANGLAUF (31.12., Chris: „bis zu 20 Seasons“). Nur lesend, nur Messung: feste Regeln gegen den Stand und die
 * Groesse des Spielstands je Feld. Ein Verstoss wird als ALARM gemeldet, nichts wird geaendert. Ergebnis: `regeln-sN.md` und `regeln.json`.
 */
import fs from "node:fs";

import Database from "better-sqlite3";

import type { GameState } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { dekodiereJsonSpalte } from "@/lib/persistence/blob-ablage";
import { leseSaisonChronik, summenAusAuftritten, SAISON_CHRONIK_TABELLE } from "@/lib/persistence/saison-chronik";

import { ATTRIBUTE } from "./saisonlauf-bericht";

type Obj = Record<string, any>;

/** Schwellen dieser Pruefung (Annahmen der Messung, keine Spielregeln). */
export const REGELN = {
  gehaltZuEinnahmenTeam: 1.25,
  gehaltZuEinnahmenLiga: 1.1,
  kaderMin: 12,
  kaderMax: 20,
  /** Mittleres Alter unserer Kader: Abweichung in Jahren gegen den ersten geprueften Stand. */
  alterDrift: 3,
  anteilAb33: 0.3,
  /** Stärke (Attributsumme je Kaderspieler) gegen den ersten geprueften Stand. */
  staerkeDrift: 0.15,
} as const;

const r1 = (x: number) => Math.round(x * 10) / 10;
const mittel = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const attributSumme = (p: GameState["players"][number]) => ATTRIBUTE.reduce((a, k) => a + Number((p.attributeSheetStats as unknown as Obj | undefined)?.[k] ?? 0), 0);

export type RegelKennzahlen = {
  kaderMittel: number;
  kaderMin: number;
  kaderMax: number;
  klubsImMinus: number;
  alterUnsere: number;
  anteilAb33: number;
  bisZwanzig: number;
  wiedergeboren: number;
  ehemalige: number;
  spieler: number;
  staerke: Record<string, number>;
  gehaltZuEinnahmen: Record<string, number>;
};

export type RegelErgebnis = { alarme: string[]; zahlen: RegelKennzahlen };

/**
 * @param vorherIds Spieler-IDs am Ende der vorigen Saison (oder am Start): verschwundene ohne Akte (`ehemalige`) sind ein Alarm.
 * @param basis Kennzahlen des ersten geprueften Stands (Drift).
 */
export function pruefeRegeln(input: {
  g: GameState;
  ligaVon: (g: GameState, teamId: string) => string | null;
  festeEinnahmen: (g: GameState, teamId: string) => number;
  vorherIds?: readonly string[] | null;
  basis?: RegelKennzahlen | null;
}): RegelErgebnis {
  const { g } = input;
  const ss = g.seasonState as unknown as Obj;
  const alarme: string[] = [];
  const liste = (titel: string, eintraege: string[]) => {
    if (eintraege.length) alarme.push(`${titel}: ${eintraege.length} (${eintraege.slice(0, 8).join(", ")}${eintraege.length > 8 ? ", …" : ""})`);
  };

  // Ungueltige Zahlen (NaN wird beim Speichern zu null).
  const zahlOk = (x: unknown) => typeof x === "number" && Number.isFinite(x);
  liste("Kasse ungueltig", g.teams.filter((t) => !zahlOk(t.cash)).map((t) => `${t.teamId}=${t.cash}`));
  liste("Gehalt ungueltig oder negativ", g.rosters.filter((r) => !zahlOk(r.salary) || r.salary! < 0).map((r) => `${r.teamId}/${r.playerId}=${r.salary}`));
  liste("Marktwert ungueltig oder negativ", g.players.filter((p) => p.marketValue != null && (!zahlOk(p.marketValue) || p.marketValue < 0)).map((p) => `${p.id}=${p.marketValue}`));
  liste("Attribut ungueltig", g.players.filter((p) => ATTRIBUTE.some((k) => !zahlOk((p.attributeSheetStats as unknown as Obj | undefined)?.[k]))).map((p) => p.id));
  liste("Rating ungueltig", g.players.filter((p) => p.rating != null && !zahlOk(p.rating)).map((p) => p.id));

  // Doppelte und verschwundene Spieler.
  const ids = g.players.map((p) => p.id);
  const vorhanden = new Set(ids);
  liste("Spieler doppelt in der Spielerliste", ids.filter((id, i) => ids.indexOf(id) !== i));
  const orte = new Map<string, string[]>();
  const merke = (id: string, wo: string) => orte.set(id, [...(orte.get(id) ?? []), wo]);
  for (const r of g.rosters) merke(r.playerId, r.teamId);
  for (const t of g.schattenWelt?.teams ?? []) for (const s of t.spieler) merke(s.p, t.id);
  liste("Spieler in zwei Kadern", [...orte].filter(([, w]) => w.length > 1).map(([id, w]) => `${id}: ${w.join("+")}`));
  liste("Kader zeigt auf fehlenden Spieler", [...orte.keys()].filter((id) => !vorhanden.has(id)));
  const ehemalige = (ss.ehemalige ?? {}) as Obj;
  if (input.vorherIds) liste("Spieler verschwunden (keine Akte)", input.vorherIds.filter((id) => !vorhanden.has(id) && !ehemalige[id]));

  // Geld, Gehalt, Kader je Klub.
  const kader = new Map<string, typeof g.rosters>();
  for (const r of g.rosters) kader.set(r.teamId, [...(kader.get(r.teamId) ?? []), r]);
  const jeTeam = g.teams.map((t) => {
    const k = kader.get(t.teamId) ?? [];
    return { id: t.teamId, liga: input.ligaVon(g, t.teamId) ?? "?", kasse: t.cash ?? 0, n: k.length, gehalt: k.reduce((a, r) => a + (r.salary ?? 0), 0), fest: input.festeEinnahmen(g, t.teamId) };
  });
  liste("Klubs im Minus", jeTeam.filter((t) => t.kasse < 0).map((t) => `${t.id} ${r1(t.kasse)} C`));
  liste(`Kader unter ${REGELN.kaderMin} oder ueber ${REGELN.kaderMax}`, jeTeam.filter((t) => t.n < REGELN.kaderMin || t.n > REGELN.kaderMax).map((t) => `${t.id} ${t.n}`));
  liste(`Gehalt ueber ${REGELN.gehaltZuEinnahmenTeam * 100} % der festen Einnahmen`, jeTeam.filter((t) => t.fest > 0 && t.gehalt / t.fest > REGELN.gehaltZuEinnahmenTeam).map((t) => `${t.id} ${Math.round((100 * t.gehalt) / t.fest)} %`));
  const ligen = [...new Set(jeTeam.map((t) => t.liga))].sort();
  const gehaltZuEinnahmen: Record<string, number> = {};
  for (const l of ligen) {
    const t = jeTeam.filter((x) => x.liga === l);
    const q = t.reduce((a, x) => a + x.gehalt, 0) / Math.max(1e-9, t.reduce((a, x) => a + x.fest, 0));
    gehaltZuEinnahmen[l] = r1(100 * q);
    if (q > REGELN.gehaltZuEinnahmenLiga) alarme.push(`Gehalt zu Einnahmen ${l}: ${r1(100 * q)} %`);
  }

  // Alter, Nachwuchs, Wiedergeburt.
  const unsere = new Set(g.rosters.map((r) => r.playerId));
  const alter = [...unsere].map((id) => alterVonSpieler(g, id)).filter((a): a is number => a != null);
  const alterAlle = g.players.map((p) => alterVonSpieler(g, p.id)).filter((a): a is number => a != null);
  const wiedergeboren = Object.values(ehemalige).filter((e) => (e as Obj).nachfolgerId).length;

  // Staerke je Liga und im Ausland: Attributsumme je Kaderspieler.
  const nachId = new Map(g.players.map((p) => [p.id, p]));
  const staerkeVon = (idsHier: string[]) => r1(mittel(idsHier.flatMap((id) => (nachId.has(id) ? [attributSumme(nachId.get(id)!)] : []))));
  const staerke: Record<string, number> = {};
  for (const l of ligen) staerke[l] = staerkeVon(g.rosters.filter((r) => input.ligaVon(g, r.teamId) === l).map((r) => r.playerId));
  const ausland = (g.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((s) => s.p));
  if (ausland.length) staerke.ausland = staerkeVon(ausland);
  staerke.welt = staerkeVon(ids);

  const zahlen: RegelKennzahlen = {
    kaderMittel: r1(mittel(jeTeam.map((t) => t.n))),
    kaderMin: Math.min(...jeTeam.map((t) => t.n)),
    kaderMax: Math.max(...jeTeam.map((t) => t.n)),
    klubsImMinus: jeTeam.filter((t) => t.kasse < 0).length,
    alterUnsere: r1(mittel(alter)),
    anteilAb33: alter.length ? Math.round((100 * alter.filter((a) => a >= 33).length) / alter.length) / 100 : 0,
    bisZwanzig: alterAlle.filter((a) => a <= 20).length,
    wiedergeboren,
    ehemalige: Object.keys(ehemalige).length,
    spieler: g.players.length,
    staerke,
    gehaltZuEinnahmen,
  };

  if (zahlen.anteilAb33 > REGELN.anteilAb33) alarme.push(`Ueberalterung: ${Math.round(100 * zahlen.anteilAb33)} % unserer Kaderspieler sind 33 oder aelter`);
  const basis = input.basis;
  if (basis) {
    if (basis.alterUnsere && Math.abs(zahlen.alterUnsere - basis.alterUnsere) > REGELN.alterDrift) alarme.push(`Mittleres Alter ${basis.alterUnsere} → ${zahlen.alterUnsere}`);
    for (const [k, v] of Object.entries(zahlen.staerke)) {
      const alt = basis.staerke[k];
      if (alt && Math.abs(v / alt - 1) > REGELN.staerkeDrift) alarme.push(`Staerke ${k} ${alt} → ${v} (${Math.round(100 * (v / alt - 1))} %)`);
    }
    if (zahlen.spieler !== basis.spieler) alarme.push(`Spielerzahl ${basis.spieler} → ${zahlen.spieler}`);
  }
  return { alarme, zahlen };
}

/** Die Einsaetze einer laufenden Saison, ueber alle Spieltage gesammelt (der Stand selbst leert sie beim Wechsel). */
export function sammleEinsaetze(g: GameState, in_: Map<string, Obj>): void {
  for (const a of (g.seasonState.playerDisciplinePerformances ?? []) as unknown as Obj[]) if (a.seasonId == null || a.seasonId === g.season.id) in_.set(a.id, a);
}

/**
 * ARCHIV (31.12.): jeder im Lauf gesehene Einsatz liegt im Archiv, die Archiv-Summen passen zu den Zeilen, und die Einsaetze je Spieler
 * stimmen mit dem Saison-Rueckblick (`seasonSnapshots.playerPerformances`) ueberein.
 */
export function pruefeArchivZeilen(gesehen: Iterable<Obj>, archiv: Obj[], summen: Obj[], rueckblick: Obj[]): string[] {
  const alarme: string[] = [];
  const ids = new Set(archiv.map((a) => a.id));
  const fehlt = [...gesehen].filter((a) => !ids.has(a.id));
  if (archiv.length === 0) return ["Archiv: keine Einsaetze"];
  if (fehlt.length) alarme.push(`Archiv: ${fehlt.length} im Lauf gesehene Einsaetze fehlen`);
  const schluessel = (z: Obj) => `${z.playerId}|${z.teamId}|${z.disciplineId}`;
  const soll = new Map(summenAusAuftritten(archiv).map((z) => [schluessel(z), z]));
  const ist = new Map(summen.map((z) => [schluessel(z), z]));
  const falsch = [...new Set([...soll.keys(), ...ist.keys()])].filter((k) => {
    const a = soll.get(k);
    const b = ist.get(k);
    return !a || !b || a.einsaetze !== b.einsaetze || Math.abs(a.punkte - b.punkte) > 0.05;
  });
  if (falsch.length) alarme.push(`Archiv: ${falsch.length} Summen je Spieler, Klub und Disziplin weichen ab (${falsch.slice(0, 3).join(", ")})`);
  const je = new Map<string, number>();
  for (const a of archiv) je.set(a.playerId, (je.get(a.playerId) ?? 0) + 1);
  const anders = rueckblick.filter((r) => typeof r.appearances === "number" && r.appearances !== (je.get(r.playerId) ?? 0));
  if (rueckblick.length === 0) alarme.push("Archiv: kein Saison-Rueckblick zum Vergleich");
  else if (anders.length) alarme.push(`Archiv: ${anders.length} Spieler mit anderer Einsatzzahl als im Rueckblick (${anders.slice(0, 3).map((r) => `${r.playerId} ${r.appearances}/${je.get(r.playerId) ?? 0}`).join(", ")})`);
  return alarme;
}

/** Liest das Archiv der Saison und prueft es; nur lesend. */
export function pruefeArchiv(datenbank: string, saveId: string, g: GameState, seasonId: string, gesehen: Iterable<Obj>): { alarme: string[]; einsaetze: number } {
  const db = new Database(datenbank, { readonly: true });
  try {
    const zeilen = (art: string) => leseSaisonChronik(db, saveId, { art, seasonId }).saisons.flatMap((s) => s.zeilen) as Obj[];
    const archiv = zeilen("auftritte");
    const snapshot = (g.seasonState.seasonSnapshots ?? []).find((s) => (s as unknown as Obj).seasonId === seasonId && (s as unknown as Obj).status !== "dry_run") as unknown as Obj | undefined;
    return { alarme: pruefeArchivZeilen(gesehen, archiv, zeilen("summen"), (snapshot?.playerPerformances ?? []) as Obj[]), einsaetze: archiv.length };
  } finally {
    db.close();
  }
}

export type SpielstandGroesse = {
  /** Bytes der SQLite-Datei samt WAL (Seiten, die der Lauf belegt). */
  datei: number;
  /** Ungepackte JSON-Zeichen je Tabelle. */
  tabellen: Record<string, number>;
  /** Ungepackte JSON-Zeichen je Feld des Saisonstands. */
  felder: Record<string, number>;
};

/** Groesse des Spielstands je Tabelle und je Feld in `season_states`, nur lesend. */
export function messeGroesse(datenbank: string, saveId: string): SpielstandGroesse {
  const db = new Database(datenbank, { readonly: true });
  try {
    const tabellen: Record<string, number> = {};
    for (const { name } of db.prepare("select name from sqlite_master where type='table'").all() as Array<{ name: string }>) {
      const spalten = (db.prepare(`pragma table_info("${name}")`).all() as Array<{ name: string }>).map((c) => c.name);
      if (!spalten.includes("save_id") || !spalten.includes("payload_json")) continue;
      // Das Archiv ist brotli-gepackt: hier zaehlen die gepackten Bytes.
      if (name === SAISON_CHRONIK_TABELLE) {
        tabellen[`${name} (gepackt)`] = (db.prepare(`select coalesce(sum(length(payload_json)), 0) as n from "${name}" where save_id = ?`).get(saveId) as { n: number }).n;
        continue;
      }
      let summe = 0;
      for (const z of db.prepare(`select payload_json as p from "${name}" where save_id = ?`).iterate(saveId) as Iterable<{ p: string | Uint8Array }>) summe += dekodiereJsonSpalte(z.p).length;
      tabellen[name] = summe;
    }
    const felder: Record<string, number> = {};
    const zeile = db.prepare("select payload_json as p from season_states where save_id = ?").get(saveId) as { p: string | Uint8Array } | undefined;
    if (zeile) for (const [k, v] of Object.entries(JSON.parse(dekodiereJsonSpalte(zeile.p)) as Obj)) felder[k] = JSON.stringify(v)?.length ?? 0;
    const datei = [datenbank, `${datenbank}-wal`].reduce((a, f) => a + (fs.existsSync(f) ? fs.statSync(f).size : 0), 0);
    return { datei, tabellen, felder };
  } finally {
    db.close();
  }
}

export type SaisonRegeln = RegelErgebnis & { saison: number; sekunden: number; wechselSekunden?: number; archivEinsaetze?: number; speicherSpitzeMb: number; groesse: SpielstandGroesse };

const mb = (x: number) => r1(x / 1e6);

/** Uebersicht aller geprueften Saisons; die Alarme der letzten stehen oben. */
export function regelnAlsMarkdown(alle: SaisonRegeln[]): string {
  const letzte = alle[alle.length - 1];
  if (!letzte) return "";
  const tab = (kopf: string[], zeilen: unknown[][]) => [`| ${kopf.join(" | ")} |`, `|${kopf.map(() => "---").join("|")}|`, ...zeilen.map((z) => `| ${z.join(" | ")} |`)].join("\n");
  const kopf = ["", ...alle.map((s) => `S${s.saison}`)];
  const zeile = (name: string, wert: (s: SaisonRegeln) => unknown) => [name, ...alle.map(wert)];
  const schluessel = (hole: (s: SaisonRegeln) => object) => [...new Set(alle.flatMap((s) => Object.keys(hole(s))))].sort();
  const groesste = (hole: (s: SaisonRegeln) => Record<string, number>, n: number) => Object.entries(hole(letzte)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
  return [
    `# Regelpruefung bis Saison ${letzte.saison}`,
    "",
    `## Alarme Saison ${letzte.saison}`,
    ...(letzte.alarme.length ? letzte.alarme.map((a) => `- ${a}`) : ["Keine."]),
    "",
    "## Kennzahlen",
    tab(kopf, [
      zeile("Alarme", (s) => s.alarme.length),
      zeile("Rechenzeit Saison (min)", (s) => r1(s.sekunden / 60)),
      zeile("Davon Saisonwechsel (s)", (s) => s.wechselSekunden ?? "-"),
      zeile("Einsaetze im Archiv", (s) => s.archivEinsaetze ?? "-"),
      zeile("Speicherspitze Prozess bisher (MB)", (s) => s.speicherSpitzeMb),
      zeile("Kader Mittel (Min–Max)", (s) => `${s.zahlen.kaderMittel} (${s.zahlen.kaderMin}–${s.zahlen.kaderMax})`),
      zeile("Klubs im Minus", (s) => s.zahlen.klubsImMinus),
      ...schluessel((s) => s.zahlen.gehaltZuEinnahmen).map((l) => zeile(`Gehalt zu Einnahmen ${l} (%)`, (s) => s.zahlen.gehaltZuEinnahmen[l] ?? "-")),
      zeile("Mittleres Alter unsere Kader", (s) => s.zahlen.alterUnsere),
      zeile("Anteil 33 und aelter (%)", (s) => Math.round(100 * s.zahlen.anteilAb33)),
      zeile("Spieler bis 20 (Welt)", (s) => s.zahlen.bisZwanzig),
      zeile("Nachfolger nach Karriereende (gesamt)", (s) => s.zahlen.wiedergeboren),
      zeile("Akten Ehemaliger", (s) => s.zahlen.ehemalige),
      zeile("Spieler gesamt", (s) => s.zahlen.spieler),
      ...schluessel((s) => s.zahlen.staerke).map((l) => zeile(`Staerke ${l} (Attributsumme)`, (s) => s.zahlen.staerke[l] ?? "-")),
    ]),
    "",
    "## Spielstandgroesse (MB, ungepackt)",
    tab(kopf, [
      zeile("Datei samt WAL", (s) => mb(s.groesse.datei)),
      ...groesste((s) => s.groesse.tabellen, 12).map((k) => zeile(`Tabelle ${k}`, (s) => mb(s.groesse.tabellen[k] ?? 0))),
      ...groesste((s) => s.groesse.felder, 20).map((k) => zeile(`Feld ${k}`, (s) => mb(s.groesse.felder[k] ?? 0))),
    ]),
    "",
  ].join("\n");
}
