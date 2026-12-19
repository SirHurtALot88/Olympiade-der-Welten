/**
 * W1b (19.12.): Ablöse-Höhe im Modell normieren (Konzept 8a, 8c).
 *
 *   npx tsx scripts/wirtschafts-modell/normiere-abloese.ts [--laeufe 8] [--saisons 5] [--out ordner] [--zerlegung] [--kalibriere]
 *
 * Läuft die Szenarien N0 (W1-Stand H4) bis N6 bei den Faktoren 1,0 / 0,82 / 1,24, mittelt Saison 3 bis 5 und prüft gegen die Zielbänder:
 * Ø Ablöse ÷ MW etwa 0,97, mindestens 90 % der Mittelfeld-Ablösen zwischen 0,6 und 1,5 × MW, Ø Ablöse ÷ Richtpreis 1,05 bis 1,20,
 * Handel mindestens 30 zwischen Teams, Vermögen bei 1,0 zwischen −1 und +1 %, Notkredit höchstens 3.
 * `--nur N4,N12` rechnet nur diese Szenarien. `--zerlegung` zeigt je Szenario, welche Faktoren (Bracket, Vertrag, Verfügbarkeit, Wechselwunsch) die Ablöse drücken.
 * `--kalibriere` sucht den Faktor `richtNorm`, bei dem Ø Ablöse ÷ MW 0,97 trifft (Bisektion, Faktor 1,0).
 * Ergebnis: `bericht.md`, `normierung.json` im Ausgabeordner. Modellzahlen, keine Messung am Spiel.
 */
import fs from "node:fs";
import path from "node:path";

import { flach } from "./ausgabe";
import { fuehreLaufAus, kennzahlen, ladeRohdaten, STANDARD, vertragsFaktor, type ModellParameter, type TransferZeile } from "./kern";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}
const hat = (n: string) => process.argv.includes(n);

const laeufe = Number(arg("--laeufe") ?? 8);
const saisons = Number(arg("--saisons") ?? 5);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-modell/normierung");

/** Paket Z7 (PM 19.12.) plus freie Entwicklung wie W0b und Käufer-Bewertung 8c mit fünf Runden = Stand H4 aus W1. */
const H4: Partial<ModellParameter> = {
  vertragsende: "frei", ki: "neu", preis: "neu", handgeld: true,
  entwicklung: "frei", spreizung: 1.4, potenzialBindung: 1, schnittZiel: 0, mwModus: "rang", nettoProRating: 7,
  hebelTopf: 1.12, rueckfederung: 0.5, rueckModus: "sofort", auslandChance: 0.25,
  kaeufer: "8c", marktRunden: 5,
};
const norm = (p: Partial<ModellParameter>): Partial<ModellParameter> => ({ ...H4, ablNorm: "norm", ...p });

export type Szenario = { name: string; text: string; p: Partial<ModellParameter> };
export const SZENARIEN: Szenario[] = [
  { name: "N0 W1-Stand (H4)", text: "Vertragsfaktor 0 / 0,35 / 0,55 / 0,85 / 1,0, Abgabedruck aus allen Gründen (der Befund 0,4 × MW)", p: H4 },
  { name: "N1 nur Vertrag flach", text: "kein starrer Laufzeit-Abschlag (ab 20 Spieltagen Rest 1,0, bei 10 Spieltagen 0,65), Abgabedruck wie W1", p: { ...H4, ablNorm: "norm", druckNurUeberzaehlige: false } },
  { name: "N2 Vertrag flach + Druck nur Überzählige", text: "N1 und Abgabedruck nur für Überzählige (ab dem Wunschkader), andere Gründe lassen nur auf die Liste setzen", p: norm({}) },
  { name: "N3 N2 + Bracket halb", text: "wie N2, Bracket-Faktor nur mit halber Abweichung von 1 (0,83 bis 1,33 statt 0,65 bis 1,65): wer verkauft wird, steht meist unten in seiner Stufe", p: norm({ bracketStaerke: 0.5 }) },
  { name: "N4 N3 + Liste ohne Grundabschlag", text: "wie N3, gelistete Spieler ohne Abgabedruck ohne den Grundabschlag −5 % (Liste allein senkt den Preis nicht)", p: norm({ bracketStaerke: 0.5, listeBasis: 1 }) },
  { name: "N5 N4 + Niveau ×1,2", text: "wie N4, Richtpreis ×1,2 und Zahlungsbereitschaft der Käufer ×1,35 (Preisniveau und Zahlungsbereitschaft gemeinsam angehoben)", p: norm({ bracketStaerke: 0.5, listeBasis: 1, richtNorm: 1.2, nutzenNorm: 1.35 }) },
  { name: "N6 N4 + Niveau ×1,4", text: "wie N4, Richtpreis ×1,4 und Zahlungsbereitschaft ×1,6", p: norm({ bracketStaerke: 0.5, listeBasis: 1, richtNorm: 1.4, nutzenNorm: 1.6 }) },
  { name: "N7 N5 + 8 Runden", text: "wie N5 mit acht Gebotsrunden (mehr Handel bei höherem Preisniveau)", p: norm({ bracketStaerke: 0.5, listeBasis: 1, richtNorm: 1.2, nutzenNorm: 1.35, marktRunden: 8 }) },
  { name: "N8 N6 + 8 Runden", text: "wie N6 mit acht Gebotsrunden", p: norm({ bracketStaerke: 0.5, listeBasis: 1, richtNorm: 1.4, nutzenNorm: 1.6, marktRunden: 8 }) },
  { name: "N9 N7 + Halbjahr 0,8", text: "wie N7, Vertragsfaktor bei 10 Spieltagen Rest 0,8 statt 0,65 (ein Halbjahr Rest kostet 20 % statt 35 %)", p: norm({ bracketStaerke: 0.5, listeBasis: 1, richtNorm: 1.2, nutzenNorm: 1.35, marktRunden: 8, vertragHalb: 0.8 }) },
  { name: "N10 N9 + Wechselwunsch 0,85", text: "wie N9, Wechselwunsch ×0,85 statt ×0,75", p: norm({ bracketStaerke: 0.5, listeBasis: 1, richtNorm: 1.2, nutzenNorm: 1.35, marktRunden: 8, vertragHalb: 0.8, wunschFaktor: 0.85 }) },
  { name: "N11 N4 + 8 Runden", text: "wie N4 (Preisniveau ×1,0), acht Gebotsrunden", p: norm({ bracketStaerke: 0.5, listeBasis: 1, marktRunden: 8 }) },
  { name: "N12 N4 + 8 Runden + Halbjahr 0,8", text: "wie N11, Vertragsfaktor bei 10 Spieltagen Rest 0,8", p: norm({ bracketStaerke: 0.5, listeBasis: 1, marktRunden: 8, vertragHalb: 0.8 }) },
  { name: "N13 N12 + Niveau ×1,1", text: "wie N12, Richtpreis ×1,1 und Zahlungsbereitschaft ×1,2", p: norm({ bracketStaerke: 0.5, listeBasis: 1, marktRunden: 8, vertragHalb: 0.8, richtNorm: 1.1, nutzenNorm: 1.2 }) },
];

const nurListe = (arg("--nur") ?? "").split(",").filter(Boolean);
if (nurListe.length) {
  for (let i = SZENARIEN.length - 1; i >= 0; i -= 1) if (!nurListe.some((n) => SZENARIEN[i]!.name.split(" ")[0] === n)) SZENARIEN.splice(i, 1);
}
const roh = ladeRohdaten();

type Mittel = Record<string, number | null>;
function mittelwerte(listen: Array<Record<string, unknown>>[]): Mittel[] {
  // je Saison der Mittelwert über die Läufe
  const aus: Mittel[] = [];
  const n = listen[0]?.length ?? 0;
  for (let s = 0; s < n; s += 1) {
    const flachL = listen.map((l) => flach(l[s] as Record<string, unknown>));
    const z: Mittel = {};
    for (const k of Object.keys(flachL[0]!)) {
      const v = flachL.map((x) => x[k]).filter((x): x is number => typeof x === "number");
      z[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    }
    aus.push(z);
  }
  return aus;
}

type Zerlegung = { n: number; zuMw: number; bracket: number; vertrag: number; druckAbschlag: number; wunsch: number; rest: number };
function zerlege(tr: TransferZeile[], p: ModellParameter): { gesamt: Zerlegung; nachVerf: Record<string, Zerlegung>; nachRest: Record<string, Zerlegung> } {
  const l = tr.filter((x) => x.art === "verkauf" && x.gegenpartei != null && x.richtpreis != null);
  const z = (zeilen: TransferZeile[]): Zerlegung => {
    const n = zeilen.length;
    if (!n) return { n: 0, zuMw: 0, bracket: 0, vertrag: 0, druckAbschlag: 0, wunsch: 0, rest: 0 };
    const m = (f: (x: TransferZeile) => number) => zeilen.reduce((a, x) => a + f(x), 0) / n;
    const nm = p.ablNorm === "norm";
    return {
      n,
      zuMw: m((x) => x.preis / x.mw),
      bracket: m((x) => (nm ? 1 + p.bracketStaerke * ((x.bracket ?? 1) - 1) : (x.bracket ?? 1))),
      vertrag: m((x) => vertragsFaktor(x.restSpieltage ?? 0, nm ? { halb: p.vertragHalb } : undefined)),
      druckAbschlag: m((x) => (x.verf === "gelistet" ? (x.druck && x.druck > 0 ? 0.9 - 0.4 * x.druck * p.abgabeDruck : nm ? p.listeBasis : 0.95) : 1.2)),
      wunsch: m((x) => (x.wunsch ? (nm ? p.wunschFaktor : 0.75) : 1)),
      rest: m((x) => x.restSpieltage ?? 0),
    };
  };
  const gruppen = (key: (x: TransferZeile) => string) => {
    const o: Record<string, Zerlegung> = {};
    for (const k of [...new Set(l.map(key))].sort()) o[k] = z(l.filter((x) => key(x) === k));
    return o;
  };
  return {
    gesamt: z(l),
    nachVerf: gruppen((x) => `${x.verf ?? "?"}${x.verf === "gelistet" ? ((x.druck ?? 0) > 0 ? " mit Druck" : " ohne Druck") : ""}`),
    nachRest: gruppen((x) => ((x.restSpieltage ?? 0) >= 20 ? "≥ 20 Spieltage" : (x.restSpieltage ?? 0) >= 10 ? "10 bis 19" : "unter 10")),
  };
}

function lauf(sz: Szenario, faktor: number, extra: Partial<ModellParameter> = {}) {
  const alle: Array<Record<string, unknown>>[] = [];
  const trAlle: TransferZeile[] = [];
  let pLetzt: ModellParameter = STANDARD;
  for (let i = 0; i < laeufe; i += 1) {
    const p: ModellParameter = { ...STANDARD, ...sz.p, ...extra, seed: 100 + i, saisons, faktoren: [faktor] };
    pLetzt = p;
    const w = fuehreLaufAus(p, roh);
    alle.push(kennzahlen(w) as unknown as Array<Record<string, unknown>>);
    trAlle.push(...w.transfers.filter((x) => x.saison >= 3));
  }
  const ms = mittelwerte(alle).slice(2); // Saison 3 bis 5
  const avg = (k: string) => {
    const v = ms.map((m) => m[k]).filter((x): x is number => typeof x === "number");
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  return { avg, zerlegung: zerlege(trAlle, pLetzt), n: trAlle.length };
}

const kalMd: string[] = [];
if (hat("--kalibriere")) {
  const ziel = Number(arg("--ziel") ?? 0.97);
  const kopplung = Number(arg("--kopplung") ?? 1.15);
  const basis = SZENARIEN.find((s) => s.name.startsWith(arg("--basis") ?? "N4"))!;
  let lo = 0.8; let hi = 2.0; const schritte: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const mid = (lo + hi) / 2;
    const r = lauf(basis, 1.0, { richtNorm: mid, nutzenNorm: mid * kopplung });
    const v = r.avg("abloesen.zuMw") ?? 0;
    schritte.push(`richtNorm ${mid.toFixed(3)} (Nutzen ×${(mid * kopplung).toFixed(3)}) → Ablöse ÷ MW ${v.toFixed(3)} (zwischen Teams ${(r.avg("handel.zwischenTeams") ?? 0).toFixed(0)})`);
    if (v < ziel) lo = mid; else hi = mid;
  }
  const rn = Math.round(((lo + hi) / 2) * 100) / 100;
  kalMd.push("## Kalibrierung `richtNorm`", "", `Basis: ${basis.name}, Ziel Ø Ablöse ÷ MW ${ziel}, Faktor 1,0.`, "", ...schritte.map((x) => `- ${x}`), "", `**Ergebnis: richtNorm ≈ ${rn.toFixed(2)}** (läuft unten als Szenario NK)`, "");
  SZENARIEN.push({ name: "NK kalibriert", text: `${basis.name} mit richtNorm ${rn.toFixed(2)} und Nutzen ×${(rn * kopplung).toFixed(2)} (Ø Ablöse ÷ MW auf ${ziel} geeicht)`, p: { ...basis.p, richtNorm: rn, nutzenNorm: Math.round(rn * kopplung * 100) / 100 } });
}

const f2 = (x: number | null | undefined, d = 2) => (x == null ? "–" : x.toFixed(d));
const ok = (b: boolean | null) => (b == null ? "·" : b ? "✓" : "✗");

const faktoren = [1.0, 0.82, 1.24];
const zeilen: Array<Record<string, unknown>> = [];
const md: string[] = [];
md.push("# W1b: Ablöse-Höhe normieren", "", `${laeufe} Läufe je Zeile (Seeds 100 bis ${99 + laeufe}), ${saisons} Saisons, Mittel Saison 3 bis 5. **Modellzahlen, keine Messung am Spiel.**`, "");
md.push("## Szenarien", "", ...SZENARIEN.map((s) => `- **${s.name}**: ${s.text}`), "");
md.push("## Ergebnis", "", "| Szenario | Faktor | Ablöse ÷ MW | Mittelfeld im Band | Ablöse ÷ Richtpreis | Wechsel | zw. Teams | Vermögen %/Saison | Notkredit | Ablösen | über 2,0 × MW außerh. Spitze |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
const zerl: Record<string, ReturnType<typeof zerlege>> = {};
const t0 = Date.now();
for (const sz of SZENARIEN) {
  for (const f of faktoren) {
    const r = lauf(sz, f);
    const mw = r.avg("abloesen.zuMw"); const band = r.avg("abloesen.mittelfeldImBand"); const rp = r.avg("abloesen.zuRichtpreis");
    const zw = r.avg("handel.zwischenTeams"); const v = r.avg("veraenderungProzent"); const nk = r.avg("teamsMitNotkredit");
    zeilen.push({ szenario: sz.name, faktor: f, abloeseMw: mw, band, richtpreis: rp, wechsel: r.avg("handel.wechsel"), zwischenTeams: zw, vermoegen: v, notkredit: nk, n: r.avg("abloesen.n"), ueber2: r.avg("abloesen.ueber2AusserhalbSpitze") });
    md.push(`| ${sz.name} | ${f} | ${f2(mw)} | ${f2(band != null ? band * 100 : null, 0)} % | ${f2(rp)} | ${f2(r.avg("handel.wechsel"), 0)} | ${f2(zw, 0)} | ${f2(v, 1)} | ${f2(nk, 1)} | ${f2(r.avg("abloesen.n"), 0)} | ${f2(r.avg("abloesen.ueber2AusserhalbSpitze"), 1)} |`);
    if (f === 1.0) zerl[sz.name] = r.zerlegung;
  }
}
md.push("", "Zielbänder: Ablöse ÷ MW 0,90 bis 1,05 (Ziel 0,97), Mittelfeld im Band mindestens 90 %, Ablöse ÷ Richtpreis 1,05 bis 1,20, zwischen Teams mindestens 30, Vermögen bei 1,0 zwischen −1 und +1 %, Notkredit höchstens 3.", "");
const bandNr = (z: Record<string, unknown>) => {
  const g = (k: string) => (typeof z[k] === "number" ? (z[k] as number) : null);
  const a = g("abloeseMw"); const b = g("band"); const c = g("richtpreis");
  return [a != null && a >= 0.9 && a <= 1.05, b != null && b >= 0.9, c != null && c >= 1.05 && c <= 1.2, (g("zwischenTeams") ?? 0) >= 30,
    z.faktor === 1 ? (g("vermoegen") ?? 99) >= -1 && (g("vermoegen") ?? 99) <= 1 : null, (g("notkredit") ?? 99) <= (z.faktor === 0.82 ? 10 : 3)];
};
md.push("## Band-Prüfung", "", "| Szenario | Faktor | Ablöse÷MW | Mittelfeld | ÷Richtpreis | zw. Teams ≥ 30 | Vermögen | Notkredit |", "| --- | --- | --- | --- | --- | --- | --- | --- |");
for (const z of zeilen) md.push(`| ${z.szenario} | ${z.faktor} | ${bandNr(z).map((b) => ok(b)).join(" | ")} |`);
md.push("", "(Notkredit bei 0,82: höchstens 10, sonst höchstens 3.)", "");

if (hat("--zerlegung") || true) {
  md.push("## Zerlegung (Faktor 1,0, Saison 3 bis 5, alle Läufe)", "", "Mittel je Ablöse: Preis ÷ MW, Bracket-Faktor des Verkäufers, Vertragsfaktor, Verfügbarkeit (gelistet = 0,95 oder Abgabedruck-Abschlag, Aufpreis = 1,2 als Näherung), Wechselwunsch.", "");
  md.push("| Szenario | Gruppe | Anzahl | Preis ÷ MW | Bracket | Vertrag | Verfügbarkeit | Wechselwunsch | Ø Rest (Spieltage) |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const [name, r] of Object.entries(zerl)) {
    const zl = (g: string, z: Zerlegung) => `| ${name} | ${g} | ${z.n} | ${f2(z.zuMw)} | ${f2(z.bracket)} | ${f2(z.vertrag)} | ${f2(z.druckAbschlag)} | ${f2(z.wunsch)} | ${f2(z.rest, 0)} |`;
    md.push(zl("alle", r.gesamt));
    for (const [g, z] of Object.entries(r.nachVerf)) md.push(zl(g, z));
    for (const [g, z] of Object.entries(r.nachRest)) md.push(zl(`Rest ${g}`, z));
  }
  md.push("");
}

md.push(...kalMd);
md.push(`Rechenzeit ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
fs.writeFileSync(path.join(ausgabe, "normierung.json"), JSON.stringify({ laeufe, saisons, zeilen, zerlegung: zerl }, null, 2));
console.log(md.join("\n"));
