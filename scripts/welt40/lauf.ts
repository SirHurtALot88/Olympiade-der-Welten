/**
 * 40 Saisons, mehrere Zufallsstarts, Varianten und Stellschrauben.
 * Aufruf: npx tsx scripts/welt40/lauf.ts [--starts 12] [--saisons 40] [--aus /pfad/ergebnis] [--nur A,B]
 * Schreibt <aus>.json (Zahlen) und <aus>.md (Tabellen). Modell und Annahmen: modell.ts, Eichung: eichung.ts.
 */
import fs from "node:fs";

import { ladeStart, mittel, REGELN_NEU, simuliere, type Lauf, type LigaWert, type Regeln, type SaisonWert } from "@/scripts/welt40/modell";

const arg = (name: string, sonst: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1]! : sonst;
};
const STARTS = Number(arg("starts", "12"));
const SAISONS = Number(arg("saisons", "40"));
const AUS = arg("aus", "/tmp/welt40");
const NUR = arg("nur", "");

const A: Regeln = { ...REGELN_NEU, name: "A" };
const B: Regeln = { ...REGELN_NEU, name: "B", tvVielfaches: { AUR: 2.7, SOL: 1.8, BRU: 0.55, VES: 0.3 } };
/** Jede Stellschraube ändert genau eine Sache gegenüber A. */
export const VARIANTEN: Array<{ key: string; titel: string; regeln: Regeln }> = [
  { key: "A", titel: "Heutige Prämissen (TV Aurelien 3,2, Solmara 2,0)", regeln: A },
  { key: "B", titel: "TV Aurelien 2,7, Solmara 1,8", regeln: B },
  { key: "bremse-alt", titel: "Ohne neue Wachstumsbremse", regeln: { ...A, bremse: "alt" } },
  { key: "start-alt", titel: "Wiedergeborene starten bei 62 bis 80 %", regeln: { ...A, wiedergeburtStart: [0.62, 0.8] } },
  { key: "start-hoch", titel: "Ohne neue Bremse und Start 62 bis 80 %", regeln: { ...A, bremse: "alt", wiedergeburtStart: [0.62, 0.8] } },
  { key: "schere-2-1", titel: "Unsere Liga 2 zu 1", regeln: { ...A, liga2Anteil: { ...A.liga2Anteil, OLY: 0.5 } } },
  { key: "schere-eng", titel: "Unsere Liga 2 zu 1,5", regeln: { ...A, liga2Anteil: { ...A.liga2Anteil, OLY: 0.75 } } },
  { key: "klein-2-1", titel: "Brumeval und Vesperia 2 zu 1", regeln: { ...A, liga2Anteil: { OLY: 0.625 } } },
  { key: "tabelle-25", titel: "Nur 25 % des Ligageldes nach Tabelle", regeln: { ...A, tabellenAnteil: 0.25 } },
  { key: "tabelle-75", titel: "75 % des Ligageldes nach Tabelle", regeln: { ...A, tabellenAnteil: 0.75 } },
  { key: "ohne-bau", titel: "Keine Gebäude", regeln: { ...A, bau: "keins" } },
  { key: "weniger-wechsel", titel: "Halb so viele Gebote, keine Aufschläge", regeln: { ...A, kaufRunden: 2, ueberbieten: 1.0 } },
  { key: "apron-scharf", titel: "Abgabe schon ab Median (1,0 / 1,15)", regeln: { ...A, apron: [1.0, 1.15] } },
  { key: "klein-lohn", titel: "Brumeval und Vesperia zahlen 30 % mehr Gehalt", regeln: { ...A, lohnKleinFaktor: 1.3 } },
  { key: "zufall-klein", titel: "Annahme: Tabelle fast nur nach Stärke", regeln: { ...A, tabellenZufall: 0.8 } },
  { key: "zufall-gross", titel: "Annahme: Tabelle mit mehr Zufall", regeln: { ...A, tabellenZufall: 4 } },
  { key: "extra-minus", titel: "Annahme: Fan-Einnahmen 25 % niedriger", regeln: { ...A, olyExtra: [A.olyExtra[0] * 0.75, A.olyExtra[1] * 0.75] } },
  { key: "extra-plus", titel: "Annahme: Fan-Einnahmen 25 % höher", regeln: { ...A, olyExtra: [A.olyExtra[0] * 1.25, A.olyExtra[1] * 1.25] } },
  { key: "lohn-minus", titel: "Annahme: Gehälter 15 % niedriger", regeln: { ...A, lohnFaktor: 0.85 } },
  { key: "lohn-plus", titel: "Annahme: Gehälter 15 % höher", regeln: { ...A, lohnFaktor: 1.15 } },
];

const LIGEN = ["OLY1", "OLY2", "AUR1", "AUR2", "SOL1", "SOL2", "BRU1", "BRU2", "VES1", "VES2"];
const PUNKTE = [1, 5, 10, 20, 30, 40];

type Spanne = { m: number; von: number; bis: number };
const spanne = (w: number[]): Spanne => ({ m: mittel(w), von: Math.min(...w), bis: Math.max(...w) });

function werteAus(laeufe: Lauf[]) {
  const saisons = laeufe[0]!.saisons.length;
  const reihe = <T extends keyof SaisonWert>(feld: T) => Array.from({ length: saisons }, (_, s) => spanne(laeufe.map((l) => l.saisons[s]![feld] as number)));
  const ligen = Object.fromEntries(
    LIGEN.map((liga) => [
      liga,
      Object.fromEntries(
        (Object.keys(laeufe[0]!.saisons[0]!.ligen[liga]!) as Array<keyof LigaWert>).map((f) => [f, Array.from({ length: saisons }, (_, s) => spanne(laeufe.map((l) => l.saisons[s]!.ligen[liga]![f])))]),
      ) as Record<keyof LigaWert, Spanne[]>,
    ]),
  );
  const meister = Object.fromEntries(
    LIGEN.map((liga) => {
      const je = laeufe.map((l) => {
        const folge = l.meisterFolge[liga]!;
        const zahl = new Map<number, number>();
        for (const k of folge) zahl.set(k, (zahl.get(k) ?? 0) + 1);
        const titel = [...zahl.values()].sort((a, b) => b - a);
        return {
          verschiedene: titel.length,
          rekord: titel[0]!,
          top3: titel.slice(0, 3).reduce((a, b) => a + b, 0) / folge.length,
          wiederholt: folge.slice(1).filter((k, i) => k === folge[i]).length / Math.max(1, folge.length - 1),
        };
      });
      return [liga, { verschiedene: spanne(je.map((x) => x.verschiedene)), rekord: spanne(je.map((x) => x.rekord)), top3: spanne(je.map((x) => x.top3)), wiederholt: spanne(je.map((x) => x.wiederholt)) }];
    }),
  );
  return {
    ligen,
    meister,
    weltGeld: reihe("weltGeld"),
    weltKredit: reihe("weltKredit"),
    wechselMitAbloese: reihe("wechselMitAbloese"),
    wechselFrei: reihe("wechselFrei"),
    pleiten: reihe("pleiten"),
    neueKredite: reihe("neueKredite"),
    staerkeWelt: reihe("staerkeWelt"),
    spitzeWelt: reihe("spitzeWelt"),
    mwSumme: reihe("mwSumme"),
    fluss: Object.fromEntries(
      (Object.keys(laeufe[0]!.saisons[0]!.fluss) as Array<keyof SaisonWert["fluss"]>).map((f) => [f, Array.from({ length: saisons }, (_, s) => spanne(laeufe.map((l) => l.saisons[s]!.fluss[f])))]),
    ) as Record<keyof SaisonWert["fluss"], Spanne[]>,
    restMax: Math.max(...laeufe.flatMap((l) => l.saisons.map((x) => Math.abs(x.rest)))),
  };
}

const start = ladeStart();
const liste = VARIANTEN.filter((v) => !NUR || NUR.split(",").includes(v.key));
const ergebnis: Record<string, ReturnType<typeof werteAus> & { titel: string }> = {};
const t0 = Date.now();
for (const v of liste) {
  const laeufe = Array.from({ length: STARTS }, (_, i) => simuliere(start, v.regeln, SAISONS, i + 1));
  ergebnis[v.key] = { titel: v.titel, ...werteAus(laeufe) };
  console.log(`${v.key}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
fs.writeFileSync(`${AUS}.json`, JSON.stringify({ starts: STARTS, saisons: SAISONS, varianten: ergebnis }));

// ── Tabellen ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const z = (x: number, n = 0) => x.toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n });
const zs = (s: Spanne, n = 0) => `${z(s.m, n)} (${z(s.von, n)} bis ${z(s.bis, n)})`;
const punkte = PUNKTE.filter((p) => p <= SAISONS);
const tabelle = (kopf: string[], zeilen: string[][]) => [`| ${kopf.join(" | ")} |`, `|${kopf.map(() => "---").join("|")}|`, ...zeilen.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const teile: string[] = [`# 40-Saisons-Modell, ${STARTS} Zufallsstarts`];
for (const key of ["A", "B"].filter((k) => ergebnis[k])) {
  const e = ergebnis[key]!;
  teile.push(`## ${key}: ${e.titel}`);
  teile.push(
    "### Welt\n" +
      tabelle(
        ["Saison", "Geld aller Klubs", "Schulden", "Wechsel mit Ablöse", "Wechsel ohne Ablöse", "Pleiten", "neue Kredite", "Stärke im Schnitt", "Stärke Top 50", "Marktwert gesamt"],
        punkte.map((p) => {
          const i = p - 1;
          return [String(p), zs(e.weltGeld[i]!), z(e.weltKredit[i]!.m), zs(e.wechselMitAbloese[i]!), z(e.wechselFrei[i]!.m), z(e.pleiten[i]!.m, 1), z(e.neueKredite[i]!.m, 1), z(e.staerkeWelt[i]!.m, 1), z(e.spitzeWelt[i]!.m, 1), z(e.mwSumme[i]!.m)];
        }),
      ),
  );
  const felder: Array<[keyof LigaWert, string, number]> = [["kasse", "Kasse je Klub", 0], ["gehaltZuFest", "Gehalt zu festen Einnahmen in %", 0], ["kader", "Kadergröße", 1], ["kaderMin", "Kleinster Kader", 0], ["imKredit", "Klubs mit Kredit", 1], ["mw", "Kader-Marktwert", 0], ["staerke", "Stärke der besten 6", 1], ["spitze", "Stärke der besten 10 Spieler", 1], ["bau", "Gebäudestufen", 1]];
  for (const [f, titel, n] of felder) {
    teile.push(`### ${titel}\n` + tabelle(["Liga", ...punkte.map((p) => `S${p}`)], LIGEN.map((l) => [l, ...punkte.map((p) => z(e.ligen[l]![f][p - 1]!.m, n))])));
  }
  teile.push(
    "### Meister über alle Saisons\n" +
      tabelle(["Liga", "verschiedene Meister", "Titel des Rekordmeisters", "Anteil der drei Erfolgreichsten in %", "Titelverteidigung in %"], LIGEN.map((l) => {
        const m = e.meister[l]!;
        return [l, zs(m.verschiedene), zs(m.rekord), z(100 * m.top3.m), z(100 * m.wiederholt.m)];
      })),
  );
}
/** Kennzahlen je Variante, Mittel über die Saisons 10 bis 40. */
const spaet = (w: Spanne[]) => mittel(w.slice(Math.min(9, w.length - 1)).map((s) => s.m));
teile.push(
  "## Geldfluss aller Klubs je Saison (Mittel der Saisons 10 bis 40)\n" +
    tabelle(
      ["Variante", "Einnahmen", "Gehälter", "Handgeld", "Gebäude bauen", "Gebäude Unterhalt", "Sonstiges", "Zinsen", "Schulden erlassen", "Prüfrest"],
      Object.values(ergebnis).map((e) => [e.titel, ...(["einnahmen", "gehalt", "handgeld", "bau", "unterhalt", "sonstiges", "zinsen", "erlass"] as const).map((f) => z(spaet(e.fluss[f]))), z(e.restMax, 2)]),
    ),
);
teile.push(
  "## Stellschrauben (Mittel der Saisons 10 bis 40)\n" +
    tabelle(
      ["Variante", "Geld Welt", "Kasse unser L1", "Gehalt/fest L1 %", "Gehalt/fest L2 %", "Klubs mit Kredit L2", "Stärke L1", "Abstand L1 zu L2", "AUR L1 minus unser L1", "BRU L1 minus unser L1", "Wechsel mit Ablöse", "Titelverteidigung L1 %", "Stärke Welt"],
      Object.entries(ergebnis).map(([, e]) => {
        const l = (liga: string, f: keyof LigaWert) => spaet(e.ligen[liga]![f]);
        return [e.titel, z(spaet(e.weltGeld)), z(l("OLY1", "kasse")), z(l("OLY1", "gehaltZuFest")), z(l("OLY2", "gehaltZuFest")), z(l("OLY2", "imKredit"), 1), z(l("OLY1", "staerke"), 1), z(l("OLY1", "staerke") - l("OLY2", "staerke"), 1), z(l("AUR1", "staerke") - l("OLY1", "staerke"), 1), z(l("BRU1", "staerke") - l("OLY1", "staerke"), 1), z(spaet(e.wechselMitAbloese)), z(100 * e.meister.OLY1!.wiederholt.m), z(spaet(e.staerkeWelt), 1)];
      }),
    ),
);
fs.writeFileSync(`${AUS}.md`, teile.join("\n\n") + "\n");
console.log(`geschrieben: ${AUS}.json / .md`);
