/**
 * HORTEN-MESSUNG (Chris, 20.12.): Wie viel Kasse liegt herum, und was ändert eine kleine Notreserve?
 *
 *   npx tsx scripts/wirtschafts-benchmark/horten.ts [--seeds 3] [--saisons 40] [--out ordner]
 *
 * Fester Konjunktur-Verlauf über 40 Saisons (Krise, Boom), Fälle: heute, Notreserve kleiner, Ablöseanteil 100 %, dazu „Angriff“
 * (Überhang als Gehalts-/Transferbudget). Schreibt `horten.md`. Nur Messung am Modell, keine Spielregel wird geändert.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, ladeSpielerliste, type Ergebnis, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const saisons = Number(arg("--saisons") ?? 40);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/horten");
const roh = ladeSpielerliste();
const FOLGE = "0.98,0.99,0.98,0.99,0.98,1,1.1,1.2,1.24,1.14,1,0.92,1.05,0.88,1.08,0.95,0.98,0.99,0.98,0.97,0.88,0.82,0.82,0.84,0.9,1.02,1.06,1.04,1.02,1,0.98,1,0.98,0.99,1.13,1.24,1.24,0.94,0.86,0.84";

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const q = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
};
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "-");

type Fall = { name: string; extra: Partial<Parameter> };
const ALLE_FAELLE: Fall[] = [
  { name: "A heute", extra: {} },
  { name: "B Notreserve halb", extra: { ruecklageFaktor: 0.5, tbAnteil: 1 } },
  { name: "C Notreserve ein Drittel", extra: { ruecklageFaktor: 0.33, tbAnteil: 1 } },
  { name: "D = B + Angriff 20 %", extra: { ruecklageFaktor: 0.5, tbAnteil: 1, angriff: { ab: 0, anteil: 0.2, schwelle: 1, sonst: 0.2 } } },
  { name: "E = B + Angriff 35 %", extra: { ruecklageFaktor: 0.5, tbAnteil: 1, angriff: { ab: 0, anteil: 0.35, schwelle: 1, sonst: 0.35 } } },
  { name: "G = D + Gehälter folgen Konjunktur 0,5", extra: { ruecklageFaktor: 0.5, tbAnteil: 1, lohnKonjunktur: 0.5, angriff: { ab: 0, anteil: 0.2, schwelle: 1, sonst: 0.2 } } },
  { name: "H = D + Gehälter folgen Konjunktur 1,0", extra: { ruecklageFaktor: 0.5, tbAnteil: 1, lohnKonjunktur: 1, angriff: { ab: 0, anteil: 0.2, schwelle: 1, sonst: 0.2 } } },
  { name: "I = nur Gehälter folgen Konjunktur 1,0", extra: { lohnKonjunktur: 1 } },
  { name: "J = H mit Ablöse-Anteil 90 %", extra: { ruecklageFaktor: 0.5, tbAnteil: 0.9, lohnKonjunktur: 1, angriff: { ab: 0, anteil: 0.2, schwelle: 1, sonst: 0.2 } } },
  { name: "K = H mit Ablöse-Anteil 80 %", extra: { ruecklageFaktor: 0.5, tbAnteil: 0.8, lohnKonjunktur: 1, angriff: { ab: 0, anteil: 0.2, schwelle: 1, sonst: 0.2 } } },
  { name: "L = H mit Notreserve 0,75 und Anteil 90 %", extra: { ruecklageFaktor: 0.75, tbAnteil: 0.9, lohnKonjunktur: 1, angriff: { ab: 0, anteil: 0.2, schwelle: 1, sonst: 0.2 } } },
  { name: "F = C + Angriff 35 %", extra: { ruecklageFaktor: 0.33, tbAnteil: 1, angriff: { ab: 0, anteil: 0.35, schwelle: 1, sonst: 0.35 } } },
];

const nur = arg("--nur");
const FAELLE = nur ? ALLE_FAELLE.filter((x) => nur.split(",").includes(x.name.slice(0, 1))) : ALLE_FAELLE;
const md: string[] = [`# Horten und Notreserve (Modell, Lauf ${new Date().toISOString().slice(0, 10)})`, "", `${saisons} Saisons, ${seeds} Saaten, 200 Klubs, Weltfaktor wie Konjunktur-Szenario (Boom 7–10, Krise 21–25, Boom 35–37). Nur Modell.`, ""];

// ── Notkredite: wer nimmt sie? (Vorjahres-Kasse ÷ Einnahmen) ──
function notkreditWer(ls: Ergebnis[], titel: string) {
  const klassen: Array<[string, (r: number) => boolean]> = [["Kasse < 0,2 × Einn.", (r) => r < 0.2], ["0,2 bis 0,5", (r) => r >= 0.2 && r < 0.5], ["0,5 bis 1,0", (r) => r >= 0.5 && r < 1], ["über 1,0", (r) => r >= 1]];
  const zaehl = klassen.map(() => ({ n: 0, kred: 0, kasse: 0 }));
  let kredGes = 0, kredKasseSumme = 0, kredEinnSumme = 0, hortKasse = 0, hortN = 0;
  for (const e of ls) for (const z of e.zeilen) {
    if (z.saison < 3 || z.saison > 20) continue;
    const vor = new Map((e.zeilen[z.saison - 2]!.klubs ?? []).map((k) => [k.i, k]));
    for (const k of z.klubs ?? []) {
      const v = vor.get(k.i);
      if (!v) continue;
      const r = v.kasse / Math.max(1, v.einn);
      const idx = klassen.findIndex(([, fn]) => fn(r));
      zaehl[idx]!.n++;
      zaehl[idx]!.kasse += v.kasse;
      if (k.kSais > 0) { zaehl[idx]!.kred++; kredGes++; kredKasseSumme += v.kasse; kredEinnSumme += v.einn; }
      if (v.kasse > 1.5 * v.einn) { hortKasse += v.kasse; hortN++; }
    }
  }
  md.push(`### ${titel}`, "", "| Vorjahres-Kasse | Klub-Jahre | davon mit Notkredit | Anteil | Ø Kasse (C) |", "| --- | ---: | ---: | ---: | ---: |");
  klassen.forEach(([n], i) => md.push(`| ${n} | ${zaehl[i]!.n} | ${zaehl[i]!.kred} | ${f((100 * zaehl[i]!.kred) / Math.max(1, zaehl[i]!.n), 0)} % | ${f(zaehl[i]!.kasse / Math.max(1, zaehl[i]!.n), 0)} |`));
  md.push("", `Kreditnehmer hatten im Vorjahr Ø ${f(kredKasseSumme / Math.max(1, kredGes), 0)} C Kasse (Einnahmen Ø ${f(kredEinnSumme / Math.max(1, kredGes), 0)}). Horter (Kasse über 1,5 × Einnahmen): ${hortN} Klub-Jahre mit Ø ${f(hortKasse / Math.max(1, hortN), 0)} C.`, "");
}
function einnahmenAnteile(ls: Ergebnis[], titel: string) {
  md.push(`### ${titel}`, "", "| Liga | Phase | Einnahmen Ø | Sponsor % | Fans+Marketing % |", "| --- | --- | ---: | ---: | ---: |");
  for (const L of ["OLY-1", "OLY-2", "AUR-1", "VES-2"]) for (const [n, von, bis] of [["ruhig 1–6", 1, 6], ["Boom 7–10", 7, 10], ["Krise 21–25", 21, 25]] as Array<[string, number, number]>) {
    const kl = ls.flatMap((e) => e.zeilen.filter((z) => z.saison >= von && z.saison <= bis).flatMap((z) => (z.klubs ?? []).filter((k) => k.liga === L)));
    const ein = mean(kl.map((k) => k.einn));
    const sp = mean(kl.map((k) => k.sp));
    md.push(`| ${L} | ${n} | ${f(ein)} | ${f((100 * sp) / ein, 0)} % | ${f(100 - (100 * sp) / ein, 0)} % |`);
  }
  md.push("");
}

const rows: string[][] = [];
const phasen: Array<[string, number, number]> = [["ruhig 1–6", 1, 6], ["Boom 7–10", 7, 10], ["Krise 21–25", 21, 25], ["Boom 35–37", 35, 37], ["alle", 1, saisons]];
const detail: Record<string, string[][]> = {};
for (const fall of FAELLE) {
  const ls: Ergebnis[] = [];
  for (let i = 0; i < seeds; i++) ls.push(fuehreBenchmarkAus({ saisons, klubDaten: true, weltfaktor: FOLGE, ...fall.extra, seed: 1 + i }, roh));
  const zeilen = (von: number, bis: number) => ls.flatMap((e) => e.zeilen.filter((z) => z.saison >= von && z.saison <= bis));
  const ph: string[][] = [];
  for (const [n, von, bis] of phasen) {
    const zs = zeilen(von, bis);
    const kl = zs.flatMap((z) => z.klubs ?? []).filter((k) => k.liga.startsWith("OLY") || true);
    const kasse = kl.map((k) => k.kasse);
    const kzE = kl.map((k) => k.kasse / Math.max(1, k.einn));
    const gq = kl.map((k) => k.lohn / Math.max(1, k.einn));
    const olyTop6 = zs.flatMap((z) => (z.klubs ? [] : []));
    ph.push([n, f(mean(kasse)), f(q(kasse, 0.1), 0), f(q(kasse, 0.5), 0), f(q(kasse, 0.9), 0), f(mean(kzE), 2), f(100 * mean(gq), 0) + " %", f(100 * mean(zs.map((z) => z.horter ?? 0)), 0) + " %", f(mean(zs.map((z) => z.pleiten)), 2), f(mean(zs.map((z) => z.notkredite)), 1), f(mean(zs.map((z) => z.imMinus)), 1), f(mean(zs.map((z) => z.abloeseZuMw ?? 0)), 2), f(mean(zs.map((z) => z.kaderMittel)), 1), f(mean(zs.map((z) => z.gehaltMittel)), 2), f(mean(zs.map((z) => z.lohnIndex)), 2), f(mean(zs.map((z) => z.kasseGini)), 2)]);
    void olyTop6;
  }
  detail[fall.name] = ph;
  if (fall.name.startsWith("A ") || fall.name.startsWith("D ") || fall.name.startsWith("E ")) { md.push(`## Notkredite und Einnahmen: ${fall.name}`, ""); notkreditWer(ls, "Wer nimmt Notkredite (Saison 3 bis 20)"); if (fall.name.startsWith("A ")) einnahmenAnteile(ls, "Einnahmequellen"); }
  const alle = zeilen(1, saisons);
  const lz = alle.flatMap((z) => Object.values((z as unknown as { ligenFeld?: unknown }).ligenFeld ?? {}));
  void lz;
  const top6 = (liga: string) => mean(ls.flatMap((e) => e.zeilen.filter((z) => z.saison >= 5).map((z) => z.ligen[liga]!.top6)));
  const ausbau = mean(ls.flatMap((e) => e.zeilen.map((z) => z.buchung.ausbau)));
  const gehalt = mean(ls.flatMap((e) => e.zeilen.map((z) => z.buchung.lohn)));
  const ang = mean(ls.flatMap((e) => e.zeilen.flatMap((z) => ["OLY-1", "OLY-2", "AUR-1", "SOL-1", "BRU-1", "VES-1"].map((L) => z.ligen[L]!.angriffGeld))));
  const kaeufe = mean(ls.flatMap((e) => e.zeilen.map((z) => z.wechsel.unterKlubs)));
  rows.push([fall.name, f(top6("OLY-1"), 0), f(top6("OLY-2"), 0), f(top6("AUR-1"), 0), f(top6("VES-1"), 0), f(gehalt / 200, 1), f(ausbau / 200, 1), f(ang, 1), f(kaeufe, 0)]);
}
md.push("## Kasse und Gesundheit je Fall und Phase", "");
for (const fall of FAELLE) {
  md.push(`### ${fall.name}`, "", "| Phase | Kasse Ø | p10 | Median | p90 | Kasse ÷ Einn. | Gehalts-quote | Horter | Pleiten/S | Notkredite/S | im Minus | Ablöse÷MW | Kader Ø | Gehalt je Spieler | Lohnindex | Kasse-Gini |", `|${" ---:|".repeat(16)}`);
  for (const r of detail[fall.name]!) md.push(`| ${r.join(" | ")} |`);
  md.push("");
}
md.push("## Spielstärke und Geldfluss (ab Saison 5, Mittel)", "", "| Fall | Top 6 OLY-1 | Top 6 OLY-2 | Top 6 AUR-1 | Top 6 VES-1 | Gehälter je Klub | Ausbau je Klub | Angriffs-Geld je Team | Klub-Wechsel je Saison |", `|${" ---:|".repeat(9)}`);
for (const r of rows) md.push(`| ${r.join(" | ")} |`);
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "horten.md"), md.join("\n"));
console.log(md.join("\n"));
