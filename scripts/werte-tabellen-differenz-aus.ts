// ===================================================================================
// TABELLEN-DIFFERENZ: AUSWERTUNG UND KALIBRIERUNG (07.12., docs/design/tabellen-differenz-07-12.md).
//
// Liest die JSONL-Abzuege von scripts/miss-tabellen-differenz.ts und
//   (ohne Schalter)          druckt je Disziplin und Anker-Variante die Verteilung der Siegmarge (Groesse der Knoten) und der
//                            nativen Sieger-Differenz (Seitenstand): n, Median, p75, p90, p97, p99, Max -- dazu, was die
//                            Abbildung daraus macht (Tabellen-Differenz an diesen Stellen, mit den committeten Knoten).
//   --schreibe               zieht die Knoten (Lagen TABELLEN_DIFFERENZ_LAGEN) je (Disziplin, duell|pod, Variante) und je
//                            Feldgroesse und schreibt data/generated/tabellen-differenz-skala.json
//   --md                     druckt die Tabellen als Markdown (fuer Doku und PR)
//
//   npx tsx scripts/werte-tabellen-differenz-aus.ts [--schreibe] [--md] <abzug.jsonl> [...]
//
// Duell: je Begegnung EINE Siegmarge (die Zeile des Siegers; Remis zaehlt nicht). Pod: je Pod die Paar-Abstaende aller
// Team-Paare (Summe der Luecken zwischen zwei Plaetzen), s. `podPaarAbstaende`.
// ===================================================================================
import { readFileSync, writeFileSync } from "node:fs";

import {
  betragAusMarge,
  podPaarAbstaende,
  TABELLEN_DIFFERENZ_KURVE,
  TABELLEN_DIFFERENZ_LAGEN,
  TABELLEN_DIFFERENZ_MIN_N,
  tabellenDifferenzKnoten,
} from "@/lib/resolve/tabellen-differenz-skala";

type Zeile = {
  quelle: string;
  klon: number;
  saveId: string;
  md: string;
  d: string;
  seite: string;
  team: string;
  gegner: string | null;
  seiten: [number, number] | null;
  verhaeltnis: number | null;
  pod: { id: string; platz: number } | null;
  variante: string;
  marge: number;
  feld: number | null;
  wertungsModus: "team" | "solo" | null;
};

const args = process.argv.slice(2);
const SCHREIBE = args.includes("--schreibe");
const MD = args.includes("--md");
const dateien = args.filter((a) => !a.startsWith("--"));
const zeilen: Zeile[] = dateien.flatMap((f) =>
  readFileSync(f, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Zeile),
);

const q = (l: number[], p: number) => {
  const s = [...l].sort((a, b) => a - b);
  if (!s.length) return NaN;
  const i = Math.min(s.length - 1, Math.max(0, p * (s.length - 1)));
  const a = Math.floor(i);
  const b = Math.ceil(i);
  return s[a]! + (s[b]! - s[a]!) * (i - a);
};
const r = (x: number, n = 4) => (Number.isFinite(x) ? Math.round(x * 10 ** n) / 10 ** n : x);

type Messung = { margen: number[]; nativ: number[]; jeFeld: Map<number, number[]>; quellen: Set<string> };
const messungen = new Map<string, Messung>();
const holen = (k: string) => {
  let m = messungen.get(k);
  if (!m) messungen.set(k, (m = { margen: [], nativ: [], jeFeld: new Map(), quellen: new Set() }));
  return m;
};

// DUELLE: je Begegnung die Zeile des Siegers.
for (const z of zeilen) {
  if (z.pod || !(typeof z.verhaeltnis === "number" && z.verhaeltnis > 0)) continue;
  const m = holen(`${z.d}|duell|${z.variante}`);
  // Solo: die Duellbilanz selbst (wie die Buchung seit 07.12., ohne Dauer-Faktor); Abzuege vor dieser Aenderung trugen die geteilte Marge.
  const marge = z.wertungsModus === "solo" && z.seiten ? Math.abs(z.seiten[0] - z.seiten[1]) : z.marge;
  m.margen.push(marge);
  if (z.seiten) m.nativ.push(Math.abs(z.seiten[0] - z.seiten[1]));
  if (z.feld != null) m.jeFeld.set(z.feld, [...(m.jeFeld.get(z.feld) ?? []), marge]);
  m.quellen.add(z.quelle);
}
// PODS: Paar-Abstaende je Pod.
const pods = new Map<string, Zeile[]>();
for (const z of zeilen) {
  if (!z.pod) continue;
  const k = `${z.saveId}|${z.md}|${z.d}|${z.seite}|${z.pod.id}`;
  pods.set(k, [...(pods.get(k) ?? []), z]);
}
for (const liste of pods.values()) {
  const s = [...liste].sort((a, b) => a.pod!.platz - b.pod!.platz);
  const z0 = s[0]!;
  const abst = podPaarAbstaende(s.map((z, i) => (i === 0 ? 0 : z.marge))).filter((x) => x > 0);
  const m = holen(`${z0.d}|pod|${z0.variante}`);
  m.margen.push(...abst);
  if (z0.feld != null) m.jeFeld.set(z0.feld, [...(m.jeFeld.get(z0.feld) ?? []), ...abst]);
  m.quellen.add(z0.quelle);
}

const LAGEN = TABELLEN_DIFFERENZ_LAGEN;
const knotenAus = (l: number[]) => LAGEN.map((p) => r(q(l, p)));

// ---------------------------------------------------------------- Ausgabe
const schluessel = [...messungen.keys()].sort();
const kopf = ["Disziplin", "Format", "Variante", "n", "Median", "p75", "p90", "p97", "p99", "Max", "nativ Median", "nativ p90", "nativ Max"];
const tabelle: string[][] = [];
for (const k of schluessel) {
  const [d, format, variante] = k.split("|") as [string, "duell" | "pod", string];
  const m = messungen.get(k)!;
  const l = m.margen;
  const n = m.nativ;
  tabelle.push([
    d,
    format,
    variante,
    String(l.length),
    ...[0.5, 0.75, 0.9, 0.97, 0.99].map((p) => String(r(q(l, p), 3))),
    String(r(Math.max(...l), 3)),
    n.length ? String(r(q(n, 0.5), 1)) : "–",
    n.length ? String(r(q(n, 0.9), 1)) : "–",
    n.length ? String(r(Math.max(...n), 1)) : "–",
  ]);
}
const druck = (k: string[], t: string[][]) =>
  MD
    ? [`| ${k.join(" | ")} |`, `|${k.map(() => "---").join("|")}|`, ...t.map((z) => `| ${z.join(" | ")} |`)].join("\n")
    : [k.join("\t"), ...t.map((z) => z.join("\t"))].join("\n");
console.log(`Zeilen ${zeilen.length}, Schluessel ${schluessel.length}, Quellen ${[...new Set(zeilen.map((z) => z.quelle))].join("+")}`);
console.log(druck(kopf, tabelle));

if (SCHREIBE) {
  const disziplinen: Record<string, Record<string, Record<string, unknown>>> = {};
  for (const k of schluessel) {
    const [d, format, variante] = k.split("|") as [string, string, string];
    const m = messungen.get(k)!;
    if (m.margen.length < 20) continue;
    const feldgroessen: Record<string, { knoten: number[]; n: number }> = {};
    for (const [f, l] of [...m.jeFeld.entries()].sort((a, b) => a[0] - b[0])) {
      if (l.length >= TABELLEN_DIFFERENZ_MIN_N) feldgroessen[String(f)] = { knoten: knotenAus(l), n: l.length };
    }
    disziplinen[d] ??= {};
    disziplinen[d]![format] ??= {};
    disziplinen[d]![format]![variante] = { knoten: knotenAus(m.margen), n: m.margen.length, ...(Object.keys(feldgroessen).length ? { feldgroessen } : {}) };
  }
  const datei = "data/generated/tabellen-differenz-skala.json";
  const alt = JSON.parse(readFileSync(datei, "utf8")) as Record<string, unknown>;
  writeFileSync(
    datei,
    JSON.stringify(
      {
        hinweis:
          "Tabellen-Differenz (docs/design/tabellen-differenz-07-12.md, lib/resolve/tabellen-differenz-skala.ts): je Disziplin, Format (duell|pod) und Anker-Variante die Knoten der Siegmarge (Duell; Groesse wie E1 sie liest) bzw. der Paar-Abstaende (Pod) an den Lagen `lagen`, gemessen an echten Spieltagen (scripts/miss-tabellen-differenz.ts, Auswertung scripts/werte-tabellen-differenz-aus.ts). Feldgroessen nur ab n >= 60.",
        gemessenAm: new Date().toISOString().slice(0, 10),
        saatstaemme: [...new Set(zeilen.map((z) => `${z.quelle}:${z.saveId}`))].length,
        quellen: [...new Set(zeilen.map((z) => z.quelle))],
        kurve: TABELLEN_DIFFERENZ_KURVE,
        lagen: LAGEN,
        disziplinen,
        ...(alt.nachtrag ? { nachtrag: alt.nachtrag } : {}),
      },
      null,
      1,
    ) + "\n",
  );
  console.log(`geschrieben: ${datei}`);
} else {
  // Was die (committete) Abbildung an Median/p90/p99 der Messung macht.
  const t2: string[][] = [];
  for (const k of schluessel) {
    const [d, format, variante] = k.split("|") as [string, "duell" | "pod", string];
    const kn = tabellenDifferenzKnoten(d, format, variante as never, null);
    if (!kn) continue;
    const l = messungen.get(k)!.margen;
    t2.push([d, format, variante, kn.quelle, ...[0.25, 0.5, 0.75, 0.9, 0.97, 0.99, 1].map((p) => String(r(betragAusMarge(q(l, p), kn), 1)))]);
  }
  console.log("\nAbbildung (Tabellen-Differenz an den Stellen der Messung):");
  console.log(druck(["Disziplin", "Format", "Variante", "Knoten", "p25", "Median", "p75", "p90", "p97", "p99", "Max"], t2));
}
