/**
 * AUSWERTUNG der Testläufe A/B/C (22.12.): liest NUR die fünf Stände (`--staende` des Messskripts; dazu `meta.json` und `auslandsbuch.json` daneben) und schreibt
 * `ergebnis.json` (alles) und `ergebnis.md` (kurze Tabellen). Fehlt ein Stand oder ein Feld, steht „nicht vorhanden“ bzw. „nicht messbar (Grund)“, nie eine 0.
 *
 *   npx tsx scripts/test-22-12/auswertung.ts --lauf A [--staende <ordner>] [--ausgabe <ordner>] [--punkt 3=/pfad.sqlite.gz …]
 *
 * Punkte: 1 nach Draft, 2 nach Mitte S1, 3 Saisonende S1 (vor dem Wechsel), 4 Start S2, 5 nach Mitte S2.
 * Zeiträume: I „Saison 1 Mitte“ = 1→3, II „Saisonwechsel“ = 3→4, III „Saison 2 Mitte“ = 4→5.
 */
import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

const args = process.argv.slice(2);
const opt = (name: string): string | null => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : null;
};

const NAMEN = ["1-nach-draft", "2-mitte-s1", "3-ende-s1", "4-start-s2", "5-mitte-s2"];
const PUNKT_TEXT = ["nach Draft", "Mitte S1", "Ende S1", "Start S2", "Mitte S2"];
const NV = "nicht vorhanden";
const NEUE_STEMPEL = ["gehaltPuffer", "mehrWechsel", "geldVerteilung", "laufzeitPlan", "kaderSicherung", "wachstumsBremse"];
// Erst mit #2960: gezählt, sobald das Messskript sie in seiner Stempelliste führt.
const STEMPEL_SPAETER = ["auslandDirektkauf", "kiDirektAusland"];
const KATEGORIEN = ["Ablöse", "Tausch", "ablösefrei (Vertragsende)", "Vereinslose", "Auflösung", "Art nicht messbar"] as const;
type Kategorie = (typeof KATEGORIEN)[number];

type Auszug = {
  saveId: string; seasonId: string; spieltag: number | null; phase: string | null;
  stempel: Record<string, unknown>;
  faktoren: Array<{ seasonId: string; factor: number }>;
  gebiete: Record<string, string>;
  teams: Array<{ id: string; name: string; liga: string | null; mensch: boolean; kasse: number; fest: number | null; kader: Array<{ p: string; g: number; len: number | null }> }>;
  ausland: Array<{ id: string; name: string; k: string; liga: number; kasse: number; fest: number | null; ausbau: number; spieler: Array<{ p: string; g: number; e: number }>; kredite: Array<{ rest: number; rate: number }> | null }> | null;
  spieler: Record<string, [string, number, number | null, number | null]>;
  transfers: Array<{ id: string; p: string; saison: string; typ: string; von: string | null; nach: string | null; fee: number; buyout: number; quelle: string | null; grund: string | null; aufloesung: boolean; mw: number | null }>;
  angebote: Array<{ id: string; saison: string; art: string; kaeufer: string; verkaeufer: string; p: string; betrag: number; status: string; tausch: string | null }>;
  auslandsAngebote: Array<{ id: string; saison: string; team: string; p: string; klub: string; betrag: number; mw: number; status: string }>;
  zaehler: Array<Record<string, number | string>>;
  vertragsEreignisse: Array<{ id: string; saison: string; team: string; p: string; typ: string; grund: string | null; quelle: string }>;
  kredite: Array<{ id: string; team: string; geber: string; summe: number; rest: number; rate: number; status: string; seit: string }>;
  karriereEnden: string[];
  konto: { teams: Array<{ teamId: string; jeArt: Record<string, number> }>; klasse: Record<string, string>; verstoesse: string[] } | null;
  warnungen: string[];
};
type Buch = { bis: Record<string, number>; buchungen: Array<{ klub: string; art: string; betrag: number; gegenpartei?: string; gruppe?: string }> };

const r = (x: number, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const summe = (a: number[]) => a.reduce((x, y) => x + y, 0);
const mittel = (a: number[]) => (a.length ? summe(a) / a.length : null);
const median = (a: number[]) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const rund = (x: number | null, n = 1) => (x == null || !Number.isFinite(x) ? NV : r(x, n));
const kontinent = (id: string | null) => (id && /^(AUR|SOL|BRU|VES)-/.test(id) ? id.slice(0, 3) : null);

// ---------- Laden ----------
const lauf = opt("lauf") ?? "A";
const basis = `/mnt/project-files/messweg-saisonlauf/test-22-12/lauf-${lauf}`;
const staende = path.resolve(opt("staende") ?? path.join(basis, "staende"));
const ausgabe = path.resolve(opt("ausgabe") ?? path.dirname(staende));
const einzeln = new Map<number, string>();
args.forEach((a, i) => {
  if (a !== "--punkt") return;
  const [n, datei] = (args[i + 1] ?? "").split("=");
  if (n && datei) einzeln.set(Number(n), datei);
});

const meta = fs.existsSync(path.join(staende, "meta.json"))
  ? (JSON.parse(fs.readFileSync(path.join(staende, "meta.json"), "utf8")) as { saveId?: string; commit?: string; faktorMuster?: string; draftSaat?: string })
  : null;
const buch: Buch | null = fs.existsSync(path.join(staende, "auslandsbuch.json")) ? (JSON.parse(fs.readFileSync(path.join(staende, "auslandsbuch.json"), "utf8")) as Buch) : null;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "auswertung-"));
const punkte: Array<Auszug | null> = NAMEN.map((name, i) => {
  const datei = einzeln.get(i + 1) ?? (einzeln.size ? null : path.join(staende, `${name}.sqlite.gz`));
  if (!datei || !fs.existsSync(datei)) return null;
  const db = path.join(tmp, `${i + 1}.sqlite`);
  fs.writeFileSync(db, datei.endsWith(".gz") ? zlib.gunzipSync(fs.readFileSync(datei)) : fs.readFileSync(datei));
  const json = path.join(tmp, `${i + 1}.json`);
  console.log(`lese Punkt ${i + 1} (${datei})`);
  execFileSync("npx", ["tsx", path.join("scripts", "test-22-12", "extrakt.ts"), "--nach", json, ...(meta?.saveId ? ["--save", meta.saveId] : [])], {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, OLY_APP_SQLITE_PATH: db, OLY_LIGA_FORMAT: process.env.OLY_LIGA_FORMAT ?? "40", OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
  });
  const a = JSON.parse(fs.readFileSync(json, "utf8")) as Auszug;
  fs.rmSync(db, { force: true });
  return a;
});
fs.rmSync(tmp, { recursive: true, force: true });
if (!punkte.some(Boolean)) throw new Error(`keine Stände unter ${staende}`);
const [p1, p2, p3, p4, p5] = punkte;
const letzter = [...punkte].reverse().find(Boolean)!;
const erster = punkte.find(Boolean)!;

// ---------- Gruppen und Orte ----------
const gebietName = (k: string) => letzter.gebiete[k] ?? k;
const GRUPPEN = ["uns L1", "uns L2", ...["AUR", "SOL", "BRU", "VES"].flatMap((k) => [`${k} L1`, `${k} L2`])];
type Klub = { id: string; name: string; gruppe: string; uns: boolean; kasse: number; fest: number | null; gehalt: number; ids: string[] };
function klubs(a: Auszug): Klub[] {
  return [
    ...a.teams.map((t) => ({ id: t.id, name: t.name, gruppe: `uns ${t.liga === "liga1" ? "L1" : t.liga === "liga2" ? "L2" : "?"}`, uns: true, kasse: t.kasse, fest: t.fest, gehalt: summe(t.kader.map((k) => k.g)), ids: t.kader.map((k) => k.p) })),
    ...(a.ausland ?? []).map((t) => ({ id: t.id, name: t.name, gruppe: `${t.k} L${t.liga}`, uns: false, kasse: t.kasse, fest: t.fest, gehalt: summe(t.spieler.map((v) => v.g)), ids: t.spieler.map((v) => v.p) })),
  ];
}
function orte(a: Auszug): Map<string, string> {
  const m = new Map<string, string>();
  for (const k of klubs(a)) for (const id of k.ids) m.set(id, k.id);
  return m;
}
const mwIn = (a: Auszug, p: string) => a.spieler[p]?.[1] ?? 0;

// ---------- 1 Kopf ----------
const stempelListe = (() => {
  const text = fs.readFileSync(path.join("scripts", "messe-saisonlauf-echt.ts"), "utf8");
  const block = /const STEMPEL = \[([\s\S]*?)\] as const/.exec(text)?.[1] ?? "";
  for (const k of STEMPEL_SPAETER) if (block.includes(`"${k}"`)) NEUE_STEMPEL.push(k);
  return [...new Set([...NEUE_STEMPEL, ...[...block.matchAll(/"([A-Za-z0-9]+)"/g)].map((m) => m[1]!)])];
})();
function stempelStand(a: Auszug, k: string): "ok" | "alt" | "fehlt" {
  const v = a.stempel[k] as unknown;
  if (v == null) return "fehlt";
  if (typeof v === "string") return v === "alt" || v === "aus" ? "alt" : "ok";
  const w = (v as { wechsel?: Array<{ format?: string }> }).wechsel;
  return w?.length && w[w.length - 1]!.format === "alt" ? "alt" : "ok";
}
const stempelStaende = punkte.map((a) => (a ? Object.fromEntries(stempelListe.map((k) => [k, stempelStand(a, k)])) : null));
const faktorVon = (a: Auszug | null | undefined) => (a ? (a.faktoren[0]?.factor ?? NV) : NV);
const startP = p1 ?? erster;
const kopf = {
  lauf,
  commit: meta?.commit ?? execSync("git rev-parse HEAD", { encoding: "utf8" }).trim(),
  commitAus: meta?.commit ? "Lauf (meta.json)" : "Arbeitskopie der Auswertung",
  saveId: letzter.saveId,
  faktorMuster: meta?.faktorMuster ?? NV,
  weltfaktorS1: faktorVon(p1 ?? p2 ?? p3),
  weltfaktorS2: faktorVon(p4 ?? p5),
  draftSaat: meta?.draftSaat ?? NV,
  fehlendeStaende: NAMEN.filter((_, i) => !punkte[i]),
  stempel: { neu: Object.fromEntries(NEUE_STEMPEL.map((k) => [k, stempelStaende[punkte.indexOf(startP)]![k]!])), nichtOkAmStart: stempelListe.filter((k) => stempelStand(startP, k) !== "ok").map((k) => `${k}: ${stempelStand(startP, k)}`), jePunkt: stempelStaende },
  warnungen: [...new Set(punkte.flatMap((a) => a?.warnungen ?? []))],
};

// ---------- Zeiträume ----------
const ZEITRAEUME: Array<{ name: string; von: number; bis: number }> = [
  { name: "Saison 1 Mitte", von: 1, bis: 3 },
  { name: "Saisonwechsel S1→S2", von: 3, bis: 4 },
  { name: "Saison 2 Mitte", von: 4, bis: 5 },
];
function buchScheibe(von: number, bis: number): Buch["buchungen"] | null {
  if (!buch) return null;
  const a = buch.bis[NAMEN[von - 1]!];
  const b = buch.bis[NAMEN[bis - 1]!];
  return a == null || b == null ? null : buch.buchungen.slice(a, b);
}
const saisonNr = (id: string) => Number(/(\d+)$/.exec(id)?.[1] ?? NaN);

type Wechsel = { p: string; name: string; von: string; nach: string; art: Kategorie; fee: number | null; mw: number };
function wechselZwischen(a: Auszug, b: Auszug, scheibe: Buch["buchungen"] | null) {
  const oa = orte(a);
  const ob = orte(b);
  const alteIds = new Set(a.transfers.map((t) => t.id));
  const neue = b.transfers.filter((t) => !alteIds.has(t.id));
  const alteEreignisse = new Set(a.vertragsEreignisse.map((e) => e.id));
  const ereignisse = b.vertragsEreignisse.filter((e) => !alteEreignisse.has(e.id));
  const angebote = [...a.angebote, ...b.angebote];
  const aVertrag = new Map((a.ausland ?? []).flatMap((t) => t.spieler.map((v) => [v.p, v.e] as const)));
  const liste: Wechsel[] = [];
  let ohneKlub = 0;
  let wiedergeboren = 0;
  for (const p of new Set([...oa.keys(), ...ob.keys()])) {
    const von = oa.get(p) ?? "frei";
    const nach = ob.get(p) ?? "frei";
    if (von === nach) continue;
    const alterA = a.spieler[p]?.[2];
    const alterB = b.spieler[p]?.[2];
    if (alterA != null && alterB != null && alterB < alterA) {
      wiedergeboren += 1;
      continue;
    }
    if (nach === "frei") {
      ohneKlub += 1;
      continue;
    }
    const e = neue.filter((t) => t.p === p);
    const kauf = e.find((t) => t.typ === "buy" && t.nach === nach);
    const verkauf = e.find((t) => t.typ === "sell" && t.von === von);
    const gebucht = scheibe?.find((x) => x.klub === nach && x.art === "abloese_gezahlt" && x.gruppe?.endsWith(`:${p}`));
    const fee = Math.max(kauf?.fee ?? 0, verkauf?.fee ?? 0, gebucht ? -gebucht.betrag : 0);
    const tausch = angebote.some((x) => x.tausch && x.status === "ausgefuehrt" && ((x.tausch === p && x.verkaeufer === nach && ob.get(x.p) === x.kaeufer) || (x.p === p && x.kaeufer === nach && ob.get(x.tausch) === x.verkaeufer)));
    let art: Kategorie;
    if (von === "frei") art = "Vereinslose";
    else if (tausch) art = "Tausch";
    else if (fee > 0) art = "Ablöse";
    else if (e.some((t) => t.von === von && (t.quelle?.startsWith("contract_dissolution") || (t.aufloesung && t.buyout > 0)))) art = "Auflösung";
    else if (e.some((t) => t.von === von && t.typ === "contract_exit") || ereignisse.some((x) => x.team === von && x.p === p && x.typ === "contract_expired_exit")) art = "ablösefrei (Vertragsende)";
    else if (kontinent(von) && (aVertrag.get(p) ?? Infinity) < saisonNr(b.seasonId)) art = "ablösefrei (Vertragsende)";
    else art = "Art nicht messbar";
    liste.push({ p, name: b.spieler[p]?.[0] ?? p, von, nach, art, fee: fee > 0 ? fee : null, mw: mwIn(a, p) });
  }
  return { liste, ohneKlub, wiedergeboren };
}

// ---------- 2 Wechsel ----------
const jeZeitraum = ZEITRAEUME.map((z) => {
  const a = punkte[z.von - 1];
  const b = punkte[z.bis - 1];
  if (!a || !b) return { name: z.name, daten: null };
  const scheibe = buchScheibe(z.von, z.bis);
  const { liste, ohneKlub, wiedergeboren } = wechselZwischen(a, b, scheibe);
  const gruppeVon = new Map(klubs(b).map((k) => [k.id, k.gruppe] as const));
  const jeGruppe = Object.fromEntries(
    GRUPPEN.map((g) => [g, Object.fromEntries(KATEGORIEN.map((kat) => [kat, liste.filter((w) => gruppeVon.get(w.nach) === g && w.art === kat).length]))]),
  );
  const unsereIds = new Set(b.teams.map((t) => t.id));
  const zu = b.teams.map((t) => liste.filter((w) => w.nach === t.id).length);
  const zuAb = b.teams.map((t) => liste.filter((w) => w.nach === t.id || w.von === t.id).length);
  const abloesen = liste.filter((w) => w.fee != null).map((w) => w.fee!);
  return {
    name: z.name,
    daten: {
      gesamt: liste.length,
      jeArt: Object.fromEntries(KATEGORIEN.map((kat) => [kat, liste.filter((w) => w.art === kat).length])),
      jeGruppe,
      ohneNeuenKlub: ohneKlub,
      wiedergeborenNichtGezaehlt: wiedergeboren,
      abloesen: { zahl: abloesen.length, summe: r(summe(abloesen)), median: rund(median(abloesen), 2) },
      unsere: { zugaengeJeTeam: { mittel: rund(mittel(zu), 2), min: Math.min(...zu), max: Math.max(...zu) }, zuUndAbJeTeam: { mittel: rund(mittel(zuAb), 2), min: Math.min(...zuAb), max: Math.max(...zuAb) } },
      auslandBuchVorhanden: Boolean(scheibe),
      unsereListe: liste.filter((w) => unsereIds.has(w.nach) || unsereIds.has(w.von)),
    },
  };
});
const wechselSaison1 = (() => {
  if (!p1 || !p4) return NV;
  const zu = p4.teams.map((t) => wechselZwischen(p1, p4, buchScheibe(1, 4)).liste.filter((w) => w.nach === t.id).length);
  return { zugaengeJeTeam: { mittel: rund(mittel(zu), 2), min: Math.min(...zu), max: Math.max(...zu) } };
})();

// Gebote über Marktwert: Liste aus allen Punkten (je Saison auf 40 erledigte Vorgänge gekappt), Gesamtzahlen aus dem Verhandlungszähler.
const gebote = new Map<string, { saison: string; betrag: number; mw: number; status: string }>();
for (const a of punkte) if (a) for (const x of a.angebote) gebote.set(x.id, { saison: x.saison, betrag: x.betrag, mw: gebote.get(x.id)?.mw ?? mwIn(a, x.p), status: x.status });
const ueber = [...gebote.values()].filter((x) => x.mw > 0 && x.betrag > x.mw + 0.005);
const geboteUeberMw = {
  inListe: gebote.size,
  ueberMarktwert: gebote.size ? ueber.length : NV,
  davonAusgefuehrt: gebote.size ? ueber.filter((x) => x.status === "ausgefuehrt").length : NV,
  hinweis: "Untergrenze: je Saison bleiben höchstens 40 erledigte Vorgänge im Stand; Marktwert zum ersten Punkt, an dem das Gebot sichtbar ist",
  zaehler: letzter.zaehler.length ? letzter.zaehler : NV,
};

// ---------- 3 Ausland und wir ----------
const ausAng = new Map<string, Auszug["auslandsAngebote"][number]>();
for (const a of punkte) if (a) for (const x of a.auslandsAngebote) ausAng.set(x.id, x);
const quote = (l: number[]) => ({ median: rund(median(l), 2), max: l.length ? r(Math.max(...l), 2) : NV });
const angListe = [...ausAng.values()];
const kaeufe = jeZeitraum.flatMap((z) => z.daten?.unsereListe.filter((w) => kontinent(w.von) && !kontinent(w.nach)) ?? []);
const unsereGeboteAusland = [...punkte].flatMap((a) => a?.angebote.filter((x) => kontinent(x.verkaeufer)) ?? []);
const gebAusl = [...new Map(unsereGeboteAusland.map((x) => [x.id, x])).values()];
const ausland3 = {
  geboteAufUnsere: angListe.length
    ? {
        zahl: angListe.length,
        betragJeMarktwert: quote(angListe.filter((x) => x.mw > 0).map((x) => x.betrag / x.mw)),
        angenommen: angListe.filter((x) => x.status === "angenommen" || x.status === "vollzogen").length,
        abgelehnt: angListe.filter((x) => x.status === "abgelehnt" || x.status === "verfallen").length,
        offen: angListe.filter((x) => x.status === "offen").length,
        entfallen: angListe.filter((x) => x.status === "entfallen").length,
      }
    : letzter.stempel.auslandsAngebote == null ? NV : 0,
  zugaengeAusDemAusland: {
    zeitraeume: jeZeitraum.filter((z) => z.daten).map((z) => z.name),
    // Jeder Spieler, der am Anfang eines Zeitraums im Ausland unter Vertrag war und am Ende bei uns ist (mit Ablöse = Kauf; ohne = nach Vertragsende oder über den freien Markt).
    zahl: kaeufe.length,
    mitAbloese: kaeufe.filter((w) => w.fee != null).length,
    preisJeMarktwert: quote(kaeufe.filter((w) => w.fee != null && w.mw > 0).map((w) => w.fee! / w.mw)),
    gebote: stempelStand(letzter, "auslandDirektkauf") === "fehlt" ? `${NV} (Kaufweg ins Ausland fehlt im Stand, #2960)` : {
      zahl: gebAusl.length,
      angenommen: gebAusl.filter((x) => x.status === "ausgefuehrt" || x.status === "angenommen").length,
      abgelehnt: gebAusl.filter((x) => x.status === "abgelehnt" || x.status === "verfallen").length,
    },
  },
};

// ---------- 4 bis 6: Kader, Gehalt, Kasse je Gruppe und Punkt ----------
const jeGruppePunkt = punkte.map((a) => {
  if (!a) return null;
  const alle = klubs(a);
  return Object.fromEntries(
    GRUPPEN.map((g) => {
      const t = alle.filter((k) => k.gruppe === g);
      if (!t.length) return [g, null];
      const quoten = t.filter((k) => k.fest).map((k) => (100 * k.gehalt) / k.fest!);
      const fest = t.filter((k) => k.fest);
      return [g, {
        klubs: t.length,
        kader: { mittel: rund(mittel(t.map((k) => k.ids.length))), min: Math.min(...t.map((k) => k.ids.length)), unter11: t.filter((k) => k.ids.length < 11).length, unter12: t.filter((k) => k.ids.length < 12).length, namenUnter11: t.filter((k) => k.ids.length < 11).map((k) => `${k.name} (${k.ids.length})`) },
        gehaltZuFestPct: fest.length ? { mittel: rund((100 * summe(fest.map((k) => k.gehalt))) / summe(fest.map((k) => k.fest!))), min: rund(Math.min(...quoten)), max: rund(Math.max(...quoten)) } : NV,
        kasse: { mittel: rund(mittel(t.map((k) => k.kasse))), min: r(Math.min(...t.map((k) => k.kasse))), max: r(Math.max(...t.map((k) => k.kasse))), imMinus: t.filter((k) => k.kasse < 0).length, jeFesteEinnahmen: fest.length ? rund(summe(fest.map((k) => k.kasse)) / summe(fest.map((k) => k.fest!)), 2) : NV },
      }];
    }),
  );
});
const liga1InS2 = { startS2: (jeGruppePunkt[3]?.["uns L1"] as { gehaltZuFestPct: unknown } | null | undefined)?.gehaltZuFestPct ?? NV, mitteS2: (jeGruppePunkt[4]?.["uns L1"] as { gehaltZuFestPct: unknown } | null | undefined)?.gehaltZuFestPct ?? NV };

// ---------- 7 Kredite ----------
const klubName = new Map(klubs(letzter).map((k) => [k.id, k] as const));
const kredite = (() => {
  const alle = letzter.kredite;
  const aktiv = alle.filter((k) => k.status !== "paid");
  const jeTeam = new Map<string, number>();
  for (const k of aktiv) jeTeam.set(k.team, (jeTeam.get(k.team) ?? 0) + k.rest);
  return {
    stand: PUNKT_TEXT[punkte.indexOf(letzter)],
    zahl: alle.length,
    summe: r(summe(alle.map((k) => k.summe))),
    davonNotkredite: "nicht messbar (der Notkredit ist am Kredit nicht markiert)",
    jeLiga: Object.fromEntries(["uns L1", "uns L2"].map((g) => {
      const l = aktiv.filter((k) => klubName.get(k.team)?.gruppe === g);
      return [g, { kredite: l.length, restschuld: r(summe(l.map((k) => k.rest))), jahresrate: r(summe(l.map((k) => k.rate))) }];
    })),
    hoechstVerschuldet: [...jeTeam].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, rest]) => ({ klub: klubName.get(id)?.name ?? id, restschuld: r(rest) })),
    ausland: letzter.ausland?.some((x) => x.kredite?.length)
      ? Object.fromEntries(GRUPPEN.slice(2).map((g) => {
          const l = letzter.ausland!.filter((x) => `${x.k} L${x.liga}` === g).flatMap((x) => x.kredite ?? []);
          return [g, { kredite: l.length, restschuld: r(summe(l.map((k) => k.rest))), jahresrate: r(summe(l.map((k) => k.rate))) }];
        }))
      : `${NV} (keine Kredite bei Auslandsklubs; es gibt sie erst mit #2964)`,
  };
})();

// ---------- 8 Geldbilanz ----------
function bilanzUns(a: Auszug, b: Auszug) {
  if (!a.konto || !b.konto) return NV;
  const artA = new Map(a.konto.teams.map((t) => [t.teamId, t.jeArt] as const));
  const artB = new Map(b.konto.teams.map((t) => [t.teamId, t.jeArt] as const));
  const gruppeB = new Map(klubs(b).map((k) => [k.id, k.gruppe] as const));
  return Object.fromEntries(["uns L1", "uns L2"].map((g) => {
    // Feste Teamliste (Liga am Ende des Zeitraums), damit ein Auf- oder Abstieg nicht als Rest erscheint.
    const teams = b.teams.filter((t) => gruppeB.get(t.id) === g).map((t) => t.id);
    const start = summe(a.teams.filter((t) => teams.includes(t.id)).map((t) => t.kasse));
    const ende = summe(b.teams.filter((t) => teams.includes(t.id)).map((t) => t.kasse));
    const jeArt: Record<string, number> = {};
    for (const id of teams) {
      for (const art of new Set([...Object.keys(artA.get(id) ?? {}), ...Object.keys(artB.get(id) ?? {})])) {
        jeArt[art] = (jeArt[art] ?? 0) + (artB.get(id)?.[art] ?? 0) - (artA.get(id)?.[art] ?? 0);
      }
    }
    for (const k of Object.keys(jeArt)) if (Math.abs((jeArt[k] = r(jeArt[k]!, 2))) < 0.005) delete jeArt[k];
    const klasse = (n: string) => r(summe(Object.entries(jeArt).filter(([art]) => b.konto!.klasse[art] === n).map(([, v]) => v)), 1);
    const teile = { quellen: klasse("quelle"), senken: klasse("senke"), transfersUndUmlagenUeberLigagrenze: klasse("umlauf"), krediteNetto: klasse("kredit"), saisonendeNetto: klasse("netto"), startbudget: klasse("start") };
    return [g, { geldStart: r(start), ...teile, geldEnde: r(ende), rest: r(ende - start - summe(Object.values(teile))), jeArt }];
  }));
}
function bilanzAusland(a: Auszug, b: Auszug, scheibe: Buch["buchungen"] | null) {
  if (!a.ausland || !b.ausland) return NV;
  if (!scheibe) return "nicht messbar (Buchungen des Auslands stehen nicht im Spielstand; auslandsbuch.json fehlt)";
  const klasse: Record<string, "quelle" | "senke" | "umlauf"> = {};
  for (const x of scheibe) klasse[x.art] = x.art.startsWith("abloese") || x.art.startsWith("apron") ? "umlauf" : x.betrag > 0 ? "quelle" : "senke";
  return Object.fromEntries(GRUPPEN.slice(2).map((g) => {
    const ids = new Set(b.ausland!.filter((t) => `${t.k} L${t.liga}` === g).map((t) => t.id));
    const start = summe(a.ausland!.filter((t) => ids.has(t.id)).map((t) => t.kasse));
    const ende = summe(b.ausland!.filter((t) => ids.has(t.id)).map((t) => t.kasse));
    const jeArt: Record<string, number> = {};
    for (const x of scheibe) if (ids.has(x.klub)) jeArt[x.art] = r((jeArt[x.art] ?? 0) + x.betrag, 2);
    const teil = (n: string) => r(summe(Object.entries(jeArt).filter(([art]) => klasse[art] === n).map(([, v]) => v)));
    const teile = { quellen: teil("quelle"), senken: teil("senke"), transfersUndUmlagenUeberGrenze: teil("umlauf") };
    return [g, { geldStart: r(start), ...teile, geldEnde: r(ende), rest: r(ende - start - summe(Object.values(teile))), jeArt }];
  }));
}
const geldbilanz = ZEITRAEUME.map((z) => {
  const a = punkte[z.von - 1];
  const b = punkte[z.bis - 1];
  return a && b ? { name: z.name, uns: bilanzUns(a, b), ausland: bilanzAusland(a, b, buchScheibe(z.von, z.bis)) } : { name: z.name, uns: NV, ausland: NV };
});

// ---------- 9 Gebäude ----------
const gebaeude = (() => {
  const basisP = p1 ?? erster;
  if (!letzter.konto) return { uns: NV, ausland: NV };
  // Reich/arm nach festen Einnahmen am ersten Punkt (die Kasse schwankt mit jedem Kauf).
  const rang = [...basisP.teams].sort((a, b) => (b.fest ?? 0) - (a.fest ?? 0)).map((t) => t.id);
  const arten = new Map(letzter.konto.teams.map((t) => [t.teamId, t.jeArt] as const));
  const von = (ids: string[]) => ({
    klubs: ids.length,
    bauUndWartung: r(-summe(ids.map((id) => ["gebaeude_bau", "gebaeude_wartung", "gebaeude_rueckbau", "arena_ausbau"].reduce((a, k) => a + (arten.get(id)?.[k] ?? 0), 0)))),
    unterhalt: r(-summe(ids.map((id) => (arten.get(id)?.gebaeude_unterhalt_spieltag ?? 0) + (arten.get(id)?.gebaeude_unterhalt_saisonende ?? 0)))),
  });
  const gruppe = new Map(klubs(letzter).map((k) => [k.id, k.gruppe] as const));
  return {
    zeitraum: `Spielbeginn bis ${PUNKT_TEXT[punkte.indexOf(letzter)]}`,
    jeLiga: Object.fromEntries(["uns L1", "uns L2"].map((g) => [g, von(rang.filter((id) => gruppe.get(id) === g))])),
    nachReichtum: { "10 reichste": von(rang.slice(0, 10)), "20 mittlere": von(rang.slice(10, -10)), "10 ärmste": von(rang.slice(-10)) },
    auslandAusbaustufe: letzter.ausland && stempelStand(letzter, "geldVerteilung") !== "fehlt"
      ? Object.fromEntries(["AUR", "SOL", "BRU", "VES"].map((k) => {
          const s = letzter.ausland!.filter((t) => t.k === k).map((t) => t.ausbau);
          return [k, { mittel: rund(mittel(s), 2), max: s.length ? Math.max(...s) : NV, klubsMitAusbau: s.filter((x) => x > 0).length }];
        }))
      : `${NV} (Auslands-Ausbau gibt es erst mit dem Stempel geldVerteilung)`,
  };
})();

// ---------- 10 Ablösefrei verlorene gute Spieler ----------
const verloren = (() => {
  if (!p3 || !p4) return NV;
  const ob = orte(p4);
  const alte = new Set(p3.transfers.map((t) => t.id));
  const neue = p4.transfers.filter((t) => !alte.has(t.id));
  const enden = new Set(p3.karriereEnden.concat(p4.karriereEnden));
  const liste: Array<{ spieler: string; von: string; zu: string; mw: number; grund: string }> = [];
  let karriereEnde = 0;
  for (const t of p3.teams) {
    const top = [...t.kader].sort((a, b) => mwIn(p3, b.p) - mwIn(p3, a.p)).slice(0, 6);
    for (const k of top) {
      if (ob.get(k.p) === t.id) continue;
      const ereignis = p4.vertragsEreignisse.find((e) => e.team === t.id && e.p === k.p && e.typ === "contract_expired_exit" && e.saison === p3.seasonId);
      const exit = neue.find((x) => x.p === k.p && x.von === t.id && x.typ === "contract_exit");
      if (!ereignis && !exit) continue;
      if (enden.has(k.p)) {
        karriereEnde += 1;
        continue;
      }
      const ziel = ob.get(k.p);
      liste.push({ spieler: p3.spieler[k.p]?.[0] ?? k.p, von: t.name, zu: ziel ? (klubs(p4).find((x) => x.id === ziel)?.name ?? ziel) : "vereinslos", mw: r(mwIn(p3, k.p), 2), grund: ereignis?.grund ?? exit?.grund ?? "kein Grund gespeichert" });
    }
  }
  liste.sort((a, b) => b.mw - a.mw);
  return { zahl: liste.length, marktwertSumme: r(summe(liste.map((x) => x.mw))), karriereEndeNichtGezaehlt: karriereEnde, namen: liste.slice(0, 15) };
})();

// ---------- 11 Laufzeiten nach dem Wechsel ----------
const laufzeiten = (() => {
  if (!p4) return NV;
  const t: Record<string, Record<string, number>> = { "Rang 1–6": {}, "Rang 7–9": {}, "Rang ab 10": {} };
  for (const team of p4.teams) {
    [...team.kader].sort((a, b) => mwIn(p4, b.p) - mwIn(p4, a.p)).forEach((k, i) => {
      const zeile = t[i < 6 ? "Rang 1–6" : i < 9 ? "Rang 7–9" : "Rang ab 10"]!;
      const l = k.len == null ? "?" : k.len > 5 ? ">5" : String(k.len);
      zeile[l] = (zeile[l] ?? 0) + 1;
    });
  }
  return t;
})();

// ---------- 12 Entwicklung S1 (Punkt 1 gegen Start S2) ----------
const entwicklung = (() => {
  if (!p1 || !p4) return NV;
  const gruppen: Array<[string, number, number]> = [["bis 20", 0, 20], ["21–23", 21, 23], ["24–27", 24, 27], ["28–30", 28, 30], ["31–32", 31, 32], ["ab 33", 33, 999]];
  const paare: Array<{ name: string; alter: number; vorher: number; nachher: number }> = [];
  const wieder: number[] = [];
  for (const [id, [name, , alterA, schnittA]] of Object.entries(p1.spieler)) {
    const b = p4.spieler[id];
    if (!b || alterA == null || b[2] == null || schnittA == null || b[3] == null) continue;
    if (b[2] === alterA + 1) paare.push({ name, alter: alterA, vorher: schnittA, nachher: b[3] });
    else if (b[2] < alterA) wieder.push(b[3]);
  }
  if (!paare.length) return `${NV} (kein Spieler mit Alter +1)`;
  const welt = (a: Auszug) => Object.values(a.spieler).map((s) => s[3]).filter((x): x is number => x != null);
  return {
    spielerMitAlterPlus1: paare.length,
    zuwachsJeAlter: gruppen.map(([g, von, bis]) => {
      const l = paare.filter((x) => x.alter >= von && x.alter <= bis);
      return { alter: g, zahl: l.length, zuwachs: rund(mittel(l.map((x) => x.nachher - x.vorher)), 2) };
    }),
    groessteZuwaechse: [...paare].sort((a, b) => b.nachher - b.vorher - (a.nachher - a.vorher)).slice(0, 5).map((x) => ({ name: x.name, alter: x.alter, vorher: r(x.vorher), nachher: r(x.nachher) })),
    hoechsterSchnittDerWelt: r(Math.max(...welt(p4))),
    zahlUeber80: welt(p4).filter((x) => x > 80).length,
    weltSchnittVorher: rund(mittel(welt(p1)), 2),
    weltSchnittNachher: rund(mittel(welt(p4)), 2),
    wiedergeborene: { zahl: wieder.length, startSchnitt: rund(mittel(wieder), 2) },
  };
})();

// ---------- 13 Kräfteverhältnis ----------
const kraefte = [p1, p5].map((a, i) => {
  const punkt = i === 0 ? "nach Draft" : "Mitte S2";
  if (!a) return { punkt, daten: null };
  const alle = klubs(a);
  return {
    punkt,
    daten: Object.fromEntries(GRUPPEN.map((g) => {
      const s = alle.filter((k) => k.gruppe === g).map((k) => mittel(k.ids.map((id) => mwIn(a, id)).sort((x, y) => y - x).slice(0, 6)) ?? 0);
      return [g, s.length ? { besteSechsSchnitt: rund(mittel(s), 2), besterZuMittlerem: rund(Math.max(...s) / (median(s) || NaN), 2) } : null];
    })),
  };
});

// ---------- Ausgabe ----------
const kontoVerstoesse = Object.fromEntries(punkte.flatMap((a, i) => (a?.konto ? [[PUNKT_TEXT[i]!, { zahl: a.konto.verstoesse.length, beispiele: a.konto.verstoesse.slice(0, 5) }]] : [])));
const ergebnis = { kopf, kontoVerstoesse, wechsel: { jeZeitraum, saison1MitWechsel: wechselSaison1, geboteUeberMarktwert: geboteUeberMw }, ausland: ausland3, jeGruppePunkt: Object.fromEntries(PUNKT_TEXT.map((t, i) => [t, jeGruppePunkt[i] ?? NV])), liga1InSaison2: liga1InS2, kredite, geldbilanz, gebaeude, abloesefreiVerloren: verloren, laufzeitenNachWechsel: laufzeiten, entwicklungS1: entwicklung, kraefte };

const zelle = (x: unknown) => (x == null ? "–" : String(x));
const tab = (kopfzeile: string[], zeilen: unknown[][]) => [`|${kopfzeile.join("|")}|`, `|${kopfzeile.map(() => "-").join("|")}|`, ...zeilen.map((z) => `|${z.map(zelle).join("|")}|`)].join("\n");
const g = (i: number, gr: string) => jeGruppePunkt[i]?.[gr] as { kader: { mittel: unknown; min: number; unter11: number; unter12: number }; gehaltZuFestPct: { mittel: unknown; min: unknown; max: unknown } | string; kasse: { mittel: unknown; min: number; max: number; imMinus: number; jeFesteEinnahmen: unknown } } | null | undefined;
const jePunkt = (f: (x: NonNullable<ReturnType<typeof g>>) => string) => GRUPPEN.map((gr) => [gr, ...PUNKT_TEXT.map((_, i) => (g(i, gr) ? f(g(i, gr)!) : NV.replace("nicht vorhanden", "n. v.")))]);
const kurz = (s: string) => s.replace("ablösefrei (Vertragsende)", "Vertragsende");
const md: string[] = [
  `# Lauf ${lauf}`,
  `Commit ${String(kopf.commit).slice(0, 10)} · Save ${kopf.saveId} · Weltfaktor S1 ${kopf.weltfaktorS1}, S2 ${kopf.weltfaktorS2}`,
  `Neue Stempel: ${Object.entries(kopf.stempel.neu).map(([k, v]) => `${k} ${v}`).join(", ")}. Nicht ok am Start: ${kopf.stempel.nichtOkAmStart.join(", ") || "keiner"}.`,
  kopf.fehlendeStaende.length ? `Stände ${NV}: ${kopf.fehlendeStaende.join(", ")}` : "",
  "",
  "## Wechsel (Welt, je Spieler einmal)",
  tab(["Zeitraum", "gesamt", ...KATEGORIEN.map(kurz), "Ablöse Σ/Median", "Zugänge je Team Ø/min/max"], jeZeitraum.map((z) => (z.daten ? [z.name, z.daten.gesamt, ...KATEGORIEN.map((k) => z.daten!.jeArt[k]), `${z.daten.abloesen.summe}/${z.daten.abloesen.median}`, `${z.daten.unsere.zugaengeJeTeam.mittel}/${z.daten.unsere.zugaengeJeTeam.min}/${z.daten.unsere.zugaengeJeTeam.max}`] : [z.name, NV]))),
  tab(["Zugänge gesamt nach Gruppe", ...GRUPPEN], jeZeitraum.map((z) => [z.name, ...GRUPPEN.map((gr) => (z.daten ? summe(Object.values(z.daten.jeGruppe[gr] as Record<string, number>)) : NV))])),
  `Gebote über Marktwert: ${geboteUeberMw.ueberMarktwert} (ausgeführt ${geboteUeberMw.davonAusgefuehrt}) von ${geboteUeberMw.inListe} gelisteten; Untergrenze.`,
  `Ausland bietet bei uns: ${typeof ausland3.geboteAufUnsere === "object" ? `${ausland3.geboteAufUnsere.zahl} (Betrag/MW Median ${ausland3.geboteAufUnsere.betragJeMarktwert.median}, max ${ausland3.geboteAufUnsere.betragJeMarktwert.max}; angenommen ${ausland3.geboteAufUnsere.angenommen}, abgelehnt ${ausland3.geboteAufUnsere.abgelehnt})` : ausland3.geboteAufUnsere}. Unsere Zugänge aus dem Ausland: ${ausland3.zugaengeAusDemAusland.zeitraeume.length ? ausland3.zugaengeAusDemAusland.zahl : NV}, davon mit Ablöse ${ausland3.zugaengeAusDemAusland.mitAbloese} (Preis/MW Median ${ausland3.zugaengeAusDemAusland.preisJeMarktwert.median}, max ${ausland3.zugaengeAusDemAusland.preisJeMarktwert.max}); Direktgebote bei Auslandsklubs: ${typeof ausland3.zugaengeAusDemAusland.gebote === "string" ? ausland3.zugaengeAusDemAusland.gebote : `${ausland3.zugaengeAusDemAusland.gebote.zahl}, angenommen ${ausland3.zugaengeAusDemAusland.gebote.angenommen}, abgelehnt ${ausland3.zugaengeAusDemAusland.gebote.abgelehnt}`}.`,
  "",
  "## Kader Ø / kleinster / Klubs <11 / <12",
  tab(["Gruppe", ...PUNKT_TEXT], jePunkt((x) => `${x.kader.mittel}/${x.kader.min}/${x.kader.unter11}/${x.kader.unter12}`)),
  "## Gehalt zu festen Einnahmen %: Ø (min–max)",
  tab(["Gruppe", ...PUNKT_TEXT], jePunkt((x) => (typeof x.gehaltZuFestPct === "string" ? x.gehaltZuFestPct : `${x.gehaltZuFestPct.mittel} (${x.gehaltZuFestPct.min}–${x.gehaltZuFestPct.max})`))),
  "## Kasse Ø (min–max) / im Minus / Kasse je feste Einnahmen",
  tab(["Gruppe", ...PUNKT_TEXT], jePunkt((x) => `${x.kasse.mittel} (${x.kasse.min}–${x.kasse.max}) / ${x.kasse.imMinus} / ${x.kasse.jeFesteEinnahmen}`)),
  "",
  `## Kredite (${kredite.stand})`,
  `${kredite.zahl} Kredite, ${kredite.summe} C; Notkredite nicht messbar. ${Object.entries(kredite.jeLiga).map(([k, v]) => `${k}: Restschuld ${v.restschuld}, Jahresrate ${v.jahresrate}`).join("; ")}. Höchste: ${kredite.hoechstVerschuldet.map((x) => `${x.klub} ${x.restschuld}`).join(", ") || "keine"}.`,
  "## Geldbilanz (C)",
  tab(["Zeitraum/Gruppe", "Start", "Quellen", "Senken", "Transfers/Umlagen", "Kredite", "netto Saisonende/Start", "Ende", "Rest"], geldbilanz.flatMap((z) => {
    type Zeile = { geldStart: number; quellen: number; senken: number; transfersUndUmlagenUeberLigagrenze?: number; transfersUndUmlagenUeberGrenze?: number; krediteNetto?: number; saisonendeNetto?: number; startbudget?: number; geldEnde: number; rest: number };
    const zeile = (name: string, x: Zeile) => [name, x.geldStart, x.quellen, x.senken, x.transfersUndUmlagenUeberLigagrenze ?? x.transfersUndUmlagenUeberGrenze, x.krediteNetto, x.saisonendeNetto == null ? null : r(x.saisonendeNetto + (x.startbudget ?? 0)), x.geldEnde, x.rest];
    const uns = typeof z.uns === "string" ? [[`${z.name} uns`, z.uns]] : Object.entries(z.uns as Record<string, Zeile>).map(([k, v]) => zeile(`${z.name} ${k}`, v));
    const aus = typeof z.ausland === "string" ? [[`${z.name} Ausland`, z.ausland]] : Object.entries(z.ausland as Record<string, Zeile>).filter(([k]) => k.endsWith("L1")).map(([k]) => {
      const beide = [k, k.replace("L1", "L2")].map((n) => (z.ausland as Record<string, Zeile>)[n]!);
      return zeile(`${z.name} ${gebietName(k.slice(0, 3))}`, Object.fromEntries((["geldStart", "quellen", "senken", "transfersUndUmlagenUeberGrenze", "geldEnde", "rest"] as const).map((f) => [f, r(summe(beide.map((b) => b[f] ?? 0)))])) as unknown as Zeile);
    });
    return [...uns, ...aus];
  })),
  `Rest = Kassenänderung, die keine Buchung erklärt. Klubs mit Kasse ≠ Buchungen am letzten Punkt: ${letzter.konto ? letzter.konto.verstoesse.length : NV}.`,
  "",
  "## Gebäude (Bau / Unterhalt, C)",
  "uns" in gebaeude ? NV : [...Object.entries(gebaeude.jeLiga), ...Object.entries(gebaeude.nachReichtum)].map(([k, v]) => `${k} ${v.bauUndWartung}/${v.unterhalt}`).join(" · ") + (typeof gebaeude.auslandAusbaustufe === "object" ? `. Ausland Ausbaustufe Ø: ${Object.entries(gebaeude.auslandAusbaustufe).map(([k, v]) => `${gebietName(k)} ${v.mittel}`).join(", ")}` : ""),
  "## Ablösefrei verlorene Top-6-Spieler (Ende S1)",
  typeof verloren === "string" ? verloren : `${verloren.zahl} Spieler, MW ${verloren.marktwertSumme}: ${verloren.namen.slice(0, 8).map((x) => `${x.spieler} ${x.von}→${x.zu} (${x.mw}; ${x.grund})`).join("; ") || "keine"}`,
  "## Laufzeiten Start S2 (Jahre: Zahl)",
  typeof laufzeiten === "string" ? laufzeiten : tab(["Rang", "1", "2", "3", "4", "5", ">5", "?"], Object.entries(laufzeiten).map(([k, v]) => [k, ...["1", "2", "3", "4", "5", ">5", "?"].map((l) => v[l] ?? 0)])),
  "## Entwicklung S1",
  typeof entwicklung === "string" ? entwicklung : [
    `${entwicklung.zuwachsJeAlter.map((x) => `${x.alter}: ${x.zuwachs} (n=${x.zahl})`).join(" · ")}`,
    `Weltschnitt ${entwicklung.weltSchnittVorher} → ${entwicklung.weltSchnittNachher}; höchster ${entwicklung.hoechsterSchnittDerWelt}; über 80: ${entwicklung.zahlUeber80}; wiedergeboren ${entwicklung.wiedergeborene.zahl} (Start ${entwicklung.wiedergeborene.startSchnitt}).`,
    `Größte Zuwächse: ${entwicklung.groessteZuwaechse.map((x) => `${x.name} (${x.alter}) ${x.vorher}→${x.nachher}`).join(", ")}`,
  ].join("\n"),
  "## Beste sechs: MW Ø je Klub / bester zu mittlerem Klub",
  tab(["Punkt", ...GRUPPEN], kraefte.map((k) => [k.punkt, ...GRUPPEN.map((gr) => { const x = k.daten?.[gr] as { besteSechsSchnitt: unknown; besterZuMittlerem: unknown } | null | undefined; return x ? `${x.besteSechsSchnitt}/${x.besterZuMittlerem}` : NV; })])),
];

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "ergebnis.json"), JSON.stringify(ergebnis, null, 1));
fs.writeFileSync(path.join(ausgabe, "ergebnis.md"), `${md.filter((z) => z !== "").join("\n")}\n`);
console.log(`geschrieben: ${path.join(ausgabe, "ergebnis.md")} und ergebnis.json`);
