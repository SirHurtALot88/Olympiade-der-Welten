/**
 * LIGA 1 GEGEN LIGA 2 (Chris, 20.12.): Einnahmen je Tabellenplatz, Aufsteiger, Absteiger (Fahrstuhl). Nur Modell, kein Messlauf am Spiel.
 *
 *   npx tsx scripts/wirtschafts-benchmark/liga1-liga2.ts [--seeds 6] [--out ordner]
 *
 * Das Modell kannte bisher keinen Tabellenplatz und keinen Auf- und Abstieg; `Parameter.aufAb` schaltet beides zu (Standard aus, alle alten Läufe unverändert).
 * Läuft das 40-Saisons-Konjunkturszenario (wie `konjunktur-40.ts`) mit mehreren Saaten und Varianten und schreibt `kennzahlen.json` und `tabellen.md`.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, ladeSpielerliste, type AufAbZeile, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 6);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/liga1-liga2");

const FAKTOREN = [
  0.98, 0.99, 0.98, 0.99, 0.98, 1.0, 1.1, 1.2, 1.24, 1.14, 1.0, 0.92, 1.05, 0.88, 1.08, 0.95, 0.98, 0.99, 0.98, 0.97, 0.88, 0.82, 0.82, 0.84, 0.9, 1.02, 1.06, 1.04, 1.02, 1.0,
  0.98, 1.0, 0.98, 0.99, 1.13, 1.24, 1.24, 0.94, 0.86, 0.84,
];
const SAISONS = FAKTOREN.length;
const KONT = ["OLY", "AUR", "SOL", "BRU", "VES"] as const;
type Kont = (typeof KONT)[number];
const roh = ladeSpielerliste();

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "–");
const pct = (x: number) => (Number.isFinite(x) ? `${(100 * x).toFixed(0)} %` : "–");

function spearman(a: number[], b: number[]): number {
  const n = a.length;
  const d2 = a.reduce((s, x, i) => s + (x - b[i]!) ** 2, 0);
  return 1 - (6 * d2) / (n * (n * n - 1));
}

type Variante = { id: string; titel: string; aufAb: NonNullable<Parameter["aufAb"]>; extra?: Partial<Parameter> };
const VARIANTEN: Variante[] = [
  { id: "basis", titel: "Basis: Rauschen 0,07, Ruf folgt dem Platz (25 %/Jahr), 3 Auf- und Absteiger", aufAb: { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 0 } },
  { id: "ohne-rufplatz", titel: "Einnahmen hängen nicht am Platz (Ruf folgt dem Platz nicht)", aufAb: { anzahl: 3, rauschen: 0.07, rufRang: 0, rufWechsel: 0 } },
  { id: "viel-zufall", titel: "Viel Zufall in der Tabelle (Rauschen 0,15)", aufAb: { anzahl: 3, rauschen: 0.15, rufRang: 0.25, rufWechsel: 0 } },
  { id: "kaum-zufall", titel: "Wenig Zufall (Rauschen 0,03)", aufAb: { anzahl: 3, rauschen: 0.03, rufRang: 0.25, rufWechsel: 0 } },
  { id: "ruf-wechsel", titel: "Ruf springt beim Wechsel (+8 Aufstieg, −8 Abstieg)", aufAb: { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 8 } },
  { id: "vorschlag-a", titel: "Vorschlag A: Sponsor-Topf der Liga 2 = 80 % der Liga-Gehälter (Liga 1 100 %), Liga-2-Zuschlag 21 → 14", aufAb: { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 0 }, extra: { sponsor: { satz: 1, mf: [25, 14], bremse: 0.06, satz2: 0.8 }, sponsorAusland: { satz: 1, mfAnteil: 0.28, satz2: 0.8 } } },
  { id: "vorschlag-b", titel: "Vorschlag B: Sponsor-Topf der Liga 2 = 65 % der Liga-Gehälter, Zuschlag 21 → 10", aufAb: { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 0 }, extra: { sponsor: { satz: 1, mf: [25, 10], bremse: 0.06, satz2: 0.65 }, sponsorAusland: { satz: 1, mfAnteil: 0.28, satz2: 0.65 } } },
];

const ERG: Record<string, AufAbZeile[][]> = {};
for (const v of VARIANTEN) {
  ERG[v.id] = Array.from({ length: seeds }, (_, i) => {
    const e = fuehreBenchmarkAus({ saisons: SAISONS, weltfaktor: FAKTOREN.join(","), seed: 1 + i, aufAb: v.aufAb, ...(v.extra ?? {}) }, roh);
    return e.aufAbLog!;
  });
  console.error(`${v.id}: ${seeds} Läufe fertig`);
}

// Index: je Lauf (Saat) Map von `${klub}|${saison}` → Zeile
const index = (log: AufAbZeile[]) => new Map(log.map((z) => [`${z.klub}|${z.saison}`, z] as const));

type Kenn = {
  steady: { stufe: 1 | 2; kont: Kont; platz: number; einn: number; t6: number; lohn: number; kasse: number }[];
  aufsteiger: { kont: Kont; k: number; inL1: boolean; platz: number | null; kasse: number | null; staerke: number | null; einn: number | null; einnVorher: number }[];
  absteiger: { kont: Kont; zurueck1: boolean; zurueck2: boolean; zurueck3: boolean; einnVorher: number; einnL2: number | null }[];
  rho: number[];
};

function auswerten(logs: AufAbZeile[][]): Kenn {
  const k: Kenn = { steady: [], aufsteiger: [], absteiger: [], rho: [] };
  for (const log of logs) {
    const idx = index(log);
    // Ligaschnitte der Kasse je Saison und Liga
    const kasseMittel = new Map<string, number>();
    const gruppen = new Map<string, number[]>();
    for (const z of log) {
      const key = `${z.liga}|${z.saison}`;
      (gruppen.get(key) ?? gruppen.set(key, []).get(key)!).push(z.kasse);
    }
    for (const [key, w] of gruppen) kasseMittel.set(key, mean(w));
    const proLiga = new Map<string, AufAbZeile[]>();
    for (const z of log) (proLiga.get(`${z.liga}|${z.saison}`) ?? proLiga.set(`${z.liga}|${z.saison}`, []).get(`${z.liga}|${z.saison}`)!).push(z);
    for (const zs of proLiga.values()) {
      const s = [...zs].sort((a, b) => a.platz - b.platz);
      k.rho.push(spearman(s.map((z) => z.platz), s.map((z) => z.staerkeRang)));
    }
    for (const z of log) {
      if (z.saison >= 5) k.steady.push({ stufe: z.stufe, kont: z.kont, platz: z.platz, einn: z.einn, t6: z.t6, lohn: z.gehaltsbudget, kasse: z.kasse });
      if (z.auf && z.saison >= 2) {
        for (let n = 1; n <= 3; n++) {
          const nach = idx.get(`${z.klub}|${z.saison + n}`);
          if (!nach) continue;
          const inL1 = nach.stufe === 1;
          const l1Mittel = log.filter((q) => q.saison === z.saison + n && q.liga === `${z.kont}-1`);
          k.aufsteiger.push({
            kont: z.kont, k: n, inL1,
            platz: inL1 ? nach.platz : null,
            kasse: nach.kasse - (kasseMittel.get(`${z.kont}-1|${z.saison + n}`) ?? NaN),
            staerke: nach.t6 / (l1Mittel.length ? mean(l1Mittel.map((q) => q.t6)) : NaN),
            einn: nach.einn,
            einnVorher: z.einn,
          });
        }
      }
      if (z.ab && z.saison >= 2) {
        const ab = { kont: z.kont, zurueck1: false, zurueck2: false, zurueck3: false, einnVorher: z.einn, einnL2: idx.get(`${z.klub}|${z.saison + 1}`)?.einn ?? null };
        // wieder in Liga 1 gespielt nach n Saisons: Aufstieg am Ende der Saison s+n-1 → Liga-1-Saison s+n
        const l1Nach = (n: number) => idx.get(`${z.klub}|${z.saison + n}`)?.stufe === 1;
        ab.zurueck1 = l1Nach(2) ?? false; // schnellster Weg: eine Saison in Liga 2, dann wieder oben
        ab.zurueck2 = ab.zurueck1 || (l1Nach(3) ?? false);
        ab.zurueck3 = ab.zurueck2 || (l1Nach(4) ?? false);
        if (idx.has(`${z.klub}|${z.saison + 4}`)) k.absteiger.push(ab);
      }
    }
  }
  return k;
}

const md: string[] = [];
const json: Record<string, unknown> = {};

for (const v of VARIANTEN) {
  const k = auswerten(ERG[v.id]!);
  json[v.id] = { titel: v.titel, rhoStaerkePlatz: mean(k.rho) };
  md.push("", `## Variante „${v.id}“: ${v.titel}`, "");
  md.push(`Rangtreue Stärke zu Tabelle (Spearman, Mittel aller Liga-Saisons): ${f(mean(k.rho), 2)}.`, "");

  md.push("### 0. Die beiden Ligen im Vergleich (Mittel je Klub, Saison 5–40)", "");
  md.push("| Kontinent | Einnahmen L1 | L2 | Verhältnis | Gehaltssumme L1 | L2 | Verhältnis | Top-6-Marktwert L1 | L2 | Verhältnis | Kasse L1 | L2 |", "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  const lig: Record<string, unknown> = {};
  for (const kont of KONT) {
    const a = k.steady.filter((x) => x.kont === kont && x.stufe === 1);
    const b = k.steady.filter((x) => x.kont === kont && x.stufe === 2);
    const m = (w: typeof a, g: (x: (typeof a)[number]) => number) => mean(w.map(g));
    lig[kont] = { einnahmen: m(a, (x) => x.einn) / m(b, (x) => x.einn), gehalt: m(a, (x) => x.lohn) / m(b, (x) => x.lohn), t6: m(a, (x) => x.t6) / m(b, (x) => x.t6) };
    md.push(`| ${kont} | ${f(m(a, (x) => x.einn), 0)} | ${f(m(b, (x) => x.einn), 0)} | ${f(m(a, (x) => x.einn) / m(b, (x) => x.einn), 2)} | ${f(m(a, (x) => x.lohn), 0)} | ${f(m(b, (x) => x.lohn), 0)} | ${f(m(a, (x) => x.lohn) / m(b, (x) => x.lohn), 2)} | ${f(m(a, (x) => x.t6), 0)} | ${f(m(b, (x) => x.t6), 0)} | ${f(m(a, (x) => x.t6) / m(b, (x) => x.t6), 2)} | ${f(m(a, (x) => x.kasse), 0)} | ${f(m(b, (x) => x.kasse), 0)} |`);
  }
  (json[v.id] as Record<string, unknown>).ligenVergleich = lig;
  md.push("");
  // Q1 Einnahmen je Platz (alle Kontinente einzeln und Welt)
  md.push("### 1. Einnahmen je Tabellenplatz (Mittel Saison 5–40, C je Klub und Saison)", "");
  const plaetze = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20];
  md.push(`| Liga | ${plaetze.map((p) => `Pl. ${p}`).join(" | ")} | Ø Liga |`, `| --- | ${plaetze.map(() => "---:").join(" | ")} | ---: |`);
  const kurve: Record<string, number[]> = {};
  for (const kont of KONT) {
    for (const stufe of [1, 2] as const) {
      const w = k.steady.filter((x) => x.kont === kont && x.stufe === stufe);
      const je = Array.from({ length: 20 }, (_, i) => mean(w.filter((x) => x.platz === i + 1).map((x) => x.einn)));
      kurve[`${kont}-${stufe}`] = je;
      md.push(`| ${kont}-${stufe} | ${plaetze.map((p) => f(je[p - 1]!, 0)).join(" | ")} | ${f(mean(w.map((x) => x.einn)), 0)} |`);
    }
  }
  md.push("", "Verhältnis und Entsprechung (Liga 2 gegen Liga 1):", "");
  md.push("| Kontinent | Ø Liga 1 ÷ Ø Liga 2 | Pl. 1 Liga 2 ÷ Pl. 1 Liga 1 | Pl. 1 Liga 2 ÷ Pl. 20 Liga 1 | Pl. 1 Liga 2 entspricht in Liga 1 ungefähr Platz | Pl. 20 Liga 1 ÷ Pl. 1 Liga 2 | Pl. 1 L1 ÷ Pl. 20 L2 |", "| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  const verh: Record<string, unknown> = {};
  for (const kont of KONT) {
    const a = kurve[`${kont}-1`]!;
    const b = kurve[`${kont}-2`]!;
    const mA = mean(a);
    const mB = mean(b);
    // Platz in Liga 1, dessen Einnahme der von Platz 1 Liga 2 am nächsten kommt
    let best = 1;
    for (let i = 0; i < 20; i++) if (Math.abs(a[i]! - b[0]!) < Math.abs(a[best - 1]! - b[0]!)) best = i + 1;
    const bestTxt = b[0]! > a[0]! ? "über Platz 1" : b[0]! < a[19]! ? "unter Platz 20" : String(best);
    verh[kont] = { l1DurchL2: mA / mB, l2p1DurchL1p1: b[0]! / a[0]!, l2p1DurchL1p20: b[0]! / a[19]!, entsprichtL1Platz: bestTxt };
    md.push(`| ${kont} | ${f(mA / mB, 2)} | ${f(b[0]! / a[0]!, 2)} | ${f(b[0]! / a[19]!, 2)} | ${bestTxt} | ${f(a[19]! / b[0]!, 2)} | ${f(a[0]! / b[19]!, 2)} |`);
  }
  (json[v.id] as Record<string, unknown>).einnahmenVerhaeltnis = verh;
  (json[v.id] as Record<string, unknown>).einnahmenKurve = kurve;

  // Q2 Aufsteiger
  md.push("", "### 2. Aufsteiger: halten sie sich in Liga 1?", "");
  md.push("Gemeint ist jeder Klub, der am Ende einer Saison aufsteigt (Saison 2–40). „Saison 1“ ist die erste Saison in Liga 1 (da ist jeder Aufsteiger per Definition drin); „noch in Liga 1“ in Saison 2 = Klassenerhalt nach dem ersten Jahr, Saison 3 = noch oben im dritten Jahr (auch wer zwischendurch abstieg und zurückkam, zählt nur, wenn er in Saison 3 oben spielt). Platz nur der in Liga 1 Spielenden. Kasse und Stärke gegen das Mittel der Liga 1 desselben Kontinents.", "");
  md.push("| Kontinent | Aufsteiger | Saison | spielt in Liga 1 | Ø Platz in Liga 1 | Kasse gegen Liga-1-Mittel | Top-6-MW gegen Liga-1-Mittel | Einnahmen gegen letzte Liga-2-Saison |", "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  const q2: Record<string, unknown> = {};
  for (const kont of [...KONT, "alle" as const]) {
    for (const n of [1, 2, 3]) {
      const w = k.aufsteiger.filter((x) => (kont === "alle" || x.kont === kont) && x.k === n);
      const l1 = w.filter((x) => x.inL1);
      q2[`${kont}-${n}`] = { n: w.length, inL1: l1.length / Math.max(1, w.length), platz: mean(l1.map((x) => x.platz!)), kasse: mean(w.map((x) => x.kasse!).filter(Number.isFinite)), staerke: mean(w.map((x) => x.staerke!).filter(Number.isFinite)) };
      md.push(`| ${kont} | ${n === 1 ? w.length : ""} | ${n} | ${pct(l1.length / Math.max(1, w.length))} | ${f(mean(l1.map((x) => x.platz!)), 1)} | ${f(mean(w.map((x) => x.kasse!).filter(Number.isFinite)), 0)} | ${pct(mean(w.map((x) => x.staerke!).filter(Number.isFinite)))} | ${pct(mean(w.map((x) => x.einn! / x.einnVorher).filter(Number.isFinite)))} |`);
    }
  }
  (json[v.id] as Record<string, unknown>).aufsteiger = q2;

  // Q3 Absteiger
  md.push("", "### 3. Absteiger: Fahrstuhl?", "");
  md.push("Anteil der Absteiger (Saison 2–36), die nach einer, höchstens zwei, höchstens drei Saisons in Liga 2 wieder in Liga 1 spielen.", "");
  md.push("| Kontinent | Absteiger | wieder oben nach 1 Saison Liga 2 | nach höchstens 2 | nach höchstens 3 | Einnahmen in Liga 2 gegen letzte Liga-1-Saison |", "| --- | ---: | ---: | ---: | ---: | ---: |");
  const q3: Record<string, unknown> = {};
  for (const kont of [...KONT, "alle" as const]) {
    const w = k.absteiger.filter((x) => kont === "alle" || x.kont === kont);
    q3[kont] = { n: w.length, z1: w.filter((x) => x.zurueck1).length / Math.max(1, w.length), z2: w.filter((x) => x.zurueck2).length / Math.max(1, w.length), z3: w.filter((x) => x.zurueck3).length / Math.max(1, w.length) };
    md.push(`| ${kont} | ${w.length} | ${pct(w.filter((x) => x.zurueck1).length / Math.max(1, w.length))} | ${pct(w.filter((x) => x.zurueck2).length / Math.max(1, w.length))} | ${pct(w.filter((x) => x.zurueck3).length / Math.max(1, w.length))} | ${pct(mean(w.filter((x) => x.einnL2 != null).map((x) => x.einnL2! / x.einnVorher)))} |`);
  }
  (json[v.id] as Record<string, unknown>).absteiger = q3;
}

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "tabellen.md"), `# Liga 1 gegen Liga 2 (Modell, ${SAISONS} Saisons, ${seeds} Saaten)\n${md.join("\n")}\n`);
fs.writeFileSync(path.join(ausgabe, "kennzahlen.json"), JSON.stringify(json, null, 1));
console.error(`geschrieben nach ${ausgabe}`);
