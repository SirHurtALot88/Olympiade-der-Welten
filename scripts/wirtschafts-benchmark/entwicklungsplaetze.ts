/**
 * ENTWICKLUNGSPLÄTZE (Chris, 20.12.): Modellrechnung „16 normale Plätze plus 2 Entwicklungsplätze für junge Spieler, Schnitt 14 nach dem Draft“.
 *
 *   npx tsx scripts/wirtschafts-benchmark/entwicklungsplaetze.ts [--saisons 30] [--seeds 4] [--out ordner]
 *
 * Rechnet fünf Varianten gegeneinander (A heute, B Kaderziel 14 ohne Entwicklungsplätze, C mit zwei Entwicklungsplätzen U23, D wie C mit halber
 * Budget-Last und ohne Apron, E wie C mit zugesichertem Einsatz) und schreibt `bericht.md` und `kennzahlen.json`. Kein Spielcode, nur Modell.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, ladeSpielerliste, type Ergebnis, type LigaZeile, type Parameter, type WeltZeile } from "./modell";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}
const saisons = Number(arg("--saisons") ?? 30);
const seeds = Number(arg("--seeds") ?? 4);
const ausgabe = path.resolve(arg("--out") ?? "outputs/entwicklungsplaetze");
const roh = ladeSpielerliste();

const ENTW = { plaetze: 2, maxAlter: 23, lust: 0.8, minLuecke: 8, budgetAnteil: 1, apron: "zaehlt" as const, einsatz: "bank" as const };
/** Gemeinsam für B bis E: Gehälter so, dass 14 bezahlbar sind (Lohnindex-Start 0,60), Zielband der Freien 150 bis 300. */
const NEU14: Partial<Parameter> = { poolBand: [150, 300], lohnIndexStart: 0.6 };
const VARIANTEN: Array<{ id: string; name: string; p: Partial<Parameter> }> = [
  { id: "A", name: "heute (Kaderziel wie im Modell, ohne Entwicklungsplätze)", p: {} },
  { id: "B", name: "Kaderziel 14 nach dem Draft, ohne Entwicklungsplätze", p: { ...NEU14, startKader: 14, kaderVerschiebung: 0.5 } },
  { id: "C", name: "2 Entwicklungsplätze (U23), normale Plätze Ziel ~12, Gesamt ~14 nach dem Draft", p: { ...NEU14, startKader: 14.5, entw: ENTW } },
  { id: "D", name: "wie C, Gehalt belastet das Vorstands-Budget nur zur Hälfte, Apron ohne", p: { ...NEU14, startKader: 14.5, entw: { ...ENTW, budgetAnteil: 0.5, apron: "ohne" } } },
  { id: "E", name: "wie C, Einsatzquote 0,40 zugesichert (statt Bank)", p: { ...NEU14, startKader: 14.5, entw: { ...ENTW, einsatz: 0.4 } } },
  { id: "F", name: "Kaderziel 14 bei heutigem Gehaltsniveau (Lohnindex 0,80), ohne Entwicklungsplätze", p: { poolBand: [150, 300], startKader: 14, kaderVerschiebung: 0.5 } },
];

const KONT = ["OLY", "AUR", "SOL", "BRU", "VES"] as const;
const f = (x: number | null | undefined, d = 1) => (x == null || !Number.isFinite(x) ? "-" : x.toFixed(d));
const mittel = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

type Lauf = { v: (typeof VARIANTEN)[number]; e: Ergebnis[] };
const laeufe: Lauf[] = [];
for (const v of VARIANTEN) {
  const e: Ergebnis[] = [];
  for (let s = 1; s <= seeds; s++) e.push(fuehreBenchmarkAus({ ...v.p, saisons, seed: s }, roh));
  laeufe.push({ v, e });
  process.stderr.write(`Variante ${v.id} fertig\n`);
}

/** Mittel über die Saaten einer Saison-Kennzahl. */
const m = (l: Lauf, s: number, fn: (z: WeltZeile) => number) => mittel(l.e.map((x) => fn(x.zeilen[s - 1]!)));
/** Mittel über Saaten und beide Ligen eines Kontinents. */
const mk = (l: Lauf, s: number, k: string, fn: (z: LigaZeile) => number) => mittel(l.e.flatMap((x) => [1, 2].map((st) => fn(x.zeilen[s - 1]!.ligen[`${k}-${st}`]!))));
const zeig = [1, 2, 5, 10, 20, saisons].filter((s, i, a) => s <= saisons && a.indexOf(s) === i);
const md: string[] = [];
const kopf = (t: string) => md.push("", `## ${t}`, "");
const tab = (spalten: string[], zeilen: string[][]) => {
  md.push(`| ${spalten.join(" | ")} |`, `|${spalten.map(() => " ---:").join("|")}|`);
  for (const z of zeilen) md.push(`| ${z.join(" | ")} |`);
};

md.push(`# Entwicklungsplätze: Modellrechnung (Chris, 20.12.)`, "");
md.push(`${saisons} Saisons, ${seeds} Saaten (Mittel), 200 Klubs, Spielerliste mit ${laeufe[0]!.e[0]!.start.spielerGesamt} Spielern. Modell \`scripts/wirtschafts-benchmark/modell.ts\` (Schalter \`entw\`, \`startKader\`, \`kaderVerschiebung\`), kein Spielcode.`, "");
for (const l of laeufe) md.push(`- **${l.v.id}**: ${l.v.name}`);

kopf("1. Direkt nach dem Draft (vor Saison 1)");
tab(
  ["Variante", "Spieler", "vergeben", "Freie", "Freie MW <20", "20–35", "35–50", "50–75", "ab 75", "Freie bis 23", "Kader Ø", "davon Entw.-Plätze", "Klubs mit Entw.", "Kader min–max", "Lohnindex"],
  laeufe.map((l) => {
    const st = (fn: (s: Ergebnis["start"]) => number) => mittel(l.e.map((x) => fn(x.start)));
    return [l.v.id, f(st((s) => s.spielerGesamt), 0), f(st((s) => s.vergeben), 0), f(st((s) => s.frei), 0), ...[0, 1, 2, 3, 4].map((b) => f(st((s) => s.freiBand[b]!), 0)), f(st((s) => s.freiJung), 0), f(st((s) => s.kaderMittel), 2), f(st((s) => s.entwBelegt), 0), f(st((s) => s.klubsMitEntw), 0), `${f(st((s) => s.kaderMin), 0)}–${f(st((s) => s.kaderMax), 0)}`, f(l.e[0]!.parameter.lohnIndexStart, 2)];
  }),
);

kopf("2. Freie je Saison und MW-Klasse (Saisonende)");
for (const l of laeufe) {
  md.push(`**${l.v.id}**`, "");
  tab(
    ["Saison", "Freie", "<20", "20–35", "35–50", "50–75", "ab 75", "bis 23", "Kader Ø", "Lohnindex", "Gehalt Ø"],
    zeig.map((s) => [String(s), f(m(l, s, (z) => z.pool), 0), ...[0, 1, 2, 3, 4].map((b) => f(m(l, s, (z) => z.poolBand[b]!), 0)), f(m(l, s, (z) => z.poolJung), 0), f(m(l, s, (z) => z.kaderMittel), 2), f(m(l, s, (z) => z.lohnIndex), 2), f(m(l, s, (z) => z.gehaltMittel), 2)]),
  );
  md.push("");
}

kopf("3. Kasse (Ø je Klub) und Gehaltsquote je Kontinent");
for (const s of [1, 10, saisons].filter((x, i, a) => a.indexOf(x) === i && x <= saisons)) {
  md.push(`**Saison ${s}** (Kasse Ø | Gehaltsquote in %)`, "");
  tab(
    ["Variante", ...KONT.map((k) => k)],
    laeufe.map((l) => [l.v.id, ...KONT.map((k) => `${f(mk(l, s, k, (z) => z.kasse), 0)} / ${f(100 * mk(l, s, k, (z) => z.gehaltsquote), 0)} %`)]),
  );
  md.push("");
}

kopf("4. Pleiten, Kredite, Welt-Kasse");
tab(
  ["Variante", "Pleiten (Investor) Σ 30 S.", "Notkredite Σ", "Klubs im Minus Σ", "im Minus S10 / S30", "Welt-Kasse S1", "S10", "S30", "Gini Kasse S30", "Apron OLY Ø je Team S10"],
  laeufe.map((l) => {
    const summeS = (fn: (z: WeltZeile) => number) => mittel(l.e.map((x) => x.zeilen.reduce((a, z) => a + fn(z), 0)));
    return [l.v.id, f(summeS((z) => z.pleiten), 1), f(summeS((z) => z.notkredite), 1), f(summeS((z) => z.imMinus), 1), `${f(m(l, 10, (z) => z.imMinus), 1)} / ${f(m(l, saisons, (z) => z.imMinus), 1)}`, f(m(l, 1, (z) => z.kasseSumme), 0), f(m(l, 10, (z) => z.kasseSumme), 0), f(m(l, saisons, (z) => z.kasseSumme), 0), f(m(l, saisons, (z) => z.kasseGini), 2), f(mittel(["OLY-1", "OLY-2"].map((L) => m(l, 10, (z) => z.ligen[L]!.apronAbgabe))), 2)];
  }),
);

kopf("5. Talente auf den Entwicklungsplätzen");
md.push(`Netto = Netto-Punkte je Spieler und Saison wie im Spiel (Rating × ${7.1}). Vergleichsgruppen: junge Talente (bis 23, Lücke zum Potenzial ≥ 8) auf normalem Platz, und dieselben ohne Verein.`, "");
for (const l of laeufe.filter((x) => x.v.p.entw)) {
  md.push(`**${l.v.id}**`, "");
  tab(
    ["Saison", "Spieler auf Entw.-Plätzen", "Klubs mit", "Alter", "Stärke", "Potenzial", "Reife", "MW", "Gehalt Ø", "Anteil Gehaltssumme %", "Netto Entw.", "Netto normal", "Netto ohne Verein", "Lücke geschlossen % Entw.", "normal", "ohne Verein", "Zugänge", "Absolventen", "MW-Gewinn je Absolvent", "Reife beim Abgang"],
    zeig.map((s) => {
      const g = (fn: (e: WeltZeile["entwPl"]) => number) => m(l, s, (z) => fn(z.entwPl));
      return [String(s), f(g((e) => e.nEs), 0), f(g((e) => e.klubsMit), 0), f(g((e) => e.alter), 1), f(g((e) => e.rating), 1), f(g((e) => e.pot), 1), f(g((e) => e.reife), 2), f(g((e) => e.mw), 1), f(g((e) => e.lohn), 2), f(100 * g((e) => e.lohnAnteil), 1), f(g((e) => e.nettoEs), 1), f(g((e) => e.nettoNorm), 1), f(g((e) => e.nettoPool), 1), f(100 * g((e) => e.luckeEs), 1), f(100 * g((e) => e.luckeNorm), 1), f(100 * g((e) => e.luckePool), 1), f(g((e) => e.zug), 1), f(g((e) => e.grad), 1), f(g((e) => e.gradGewinn), 1), f(g((e) => e.gradReife), 2)];
    }),
  );
  md.push("");
}
md.push(`Vergleich der Netto-Entwicklung über alle Saisons (Mittel), Talente bis 23 mit Lücke ≥ 8:`, "");
tab(
  ["Variante", "auf Entw.-Platz", "auf normalem Platz", "ohne Verein", "Lücke geschlossen % Entw.", "normal", "ohne Verein", "Anzahl normal je Saison", "Anzahl ohne Verein je Saison"],
  laeufe.map((l) => {
    const alle = (fn: (z: WeltZeile) => number) => mittel(l.e.flatMap((x) => x.zeilen.map((z) => fn(z))));
    return [l.v.id, l.v.p.entw ? f(alle((z) => z.entwPl.nettoEs), 1) : "-", f(alle((z) => z.entwPl.nettoNorm), 1), f(alle((z) => z.entwPl.nettoPool), 1), l.v.p.entw ? f(100 * alle((z) => z.entwPl.luckeEs), 1) : "-", f(100 * alle((z) => z.entwPl.luckeNorm), 1), f(100 * alle((z) => z.entwPl.luckePool), 1), f(alle((z) => z.entwPl.anzNorm), 0), f(alle((z) => z.entwPl.anzPool), 0)];
  }),
);

kopf("6. Spitze: Top-100 nach Marktwert und Stärke");
tab(
  ["Variante", ...zeig.map((s) => `MW Top-100 S${s}`), ...zeig.map((s) => `Rating Top-10 S${s}`), "Alter Top-100 S30"],
  laeufe.map((l) => [l.v.id, ...zeig.map((s) => f(m(l, s, (z) => z.top100Mw), 1)), ...zeig.map((s) => f(m(l, s, (z) => z.entw.ratingTop10), 1)), f(m(l, saisons, (z) => z.alterTop100), 1)]),
);

kopf("7. Kader und Gehälter");
tab(
  ["Variante", "Kader Ø S1", "S10", "S30", "Klubs über 18 (S10)", "Normal Ø S10", "Gehaltssumme Welt S10 (Σ Lohn je Saison)", "Einnahmen Σ S10", "Gehalts-Quote Welt %", "Wechsel S10", "Ablöse÷MW S10"],
  laeufe.map((l) => [l.v.id, f(m(l, 1, (z) => z.kaderMittel), 2), f(m(l, 10, (z) => z.kaderMittel), 2), f(m(l, saisons, (z) => z.kaderMittel), 2), f(m(l, 10, (z) => z.entwPl.ueber18), 1), f(m(l, 10, (z) => z.entwPl.normMittel), 2), f(m(l, 10, (z) => z.buchung.lohn), 0), f(m(l, 10, (z) => z.buchung.einn), 0), f(100 * m(l, 10, (z) => z.buchung.lohn / z.buchung.einn), 1), f(m(l, 10, (z) => z.wechsel.gesamt), 0), f(m(l, 10, (z) => z.abloeseZuMw ?? 0), 2)]),
);
md.push("", `Wächter Geld bleibt erhalten (größte Abweichung aller Läufe): ${Math.max(...laeufe.flatMap((l) => l.e.flatMap((x) => x.zeilen.map((z) => Math.abs(z.rest))))).toExponential(1)}`, "");

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
fs.writeFileSync(path.join(ausgabe, "kennzahlen.json"), JSON.stringify(laeufe.map((l) => ({ id: l.v.id, name: l.v.name, parameter: l.v.p, saaten: l.e.map((x) => ({ start: x.start, zeilen: x.zeilen.map((z) => ({ saison: z.saison, pool: z.pool, poolBand: z.poolBand, kader: z.kaderMittel, lohnIndex: z.lohnIndex, pleiten: z.pleiten, kasse: z.kasseSumme, top100Mw: z.top100Mw, entwPl: z.entwPl, ligen: Object.fromEntries(Object.entries(z.ligen).map(([k, v]) => [k, { kasse: v.kasse, gehaltsquote: v.gehaltsquote, kader: v.kader }])) })) })) })), null, 0));
console.log(`geschrieben: ${path.join(ausgabe, "bericht.md")}`);
