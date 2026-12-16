/**
 * AUSWERTUNG DER BAUFREIGABE-MESSUNG (13.12., Konzept Abschnitt 9): vergleicht Laeufe von `scripts/miss-teamfinanzen-saison.ts`
 * (A = ohne Regel, B = Kassensturz mit Anteil = Quote, C = halber Anteil), je Saatstamm paarweise auf derselben Basis.
 *
 *   npx tsx scripts/auswerte-baufreigabe-messung.ts <A.json> <B.json> [<C.json>] [--md ausgabe.md]
 *
 * Kennzahlen je Saison (Schnappschuss „nach den Spieltagen“) und Lauf:
 *   Baufreigabe (Summe, davon verbaut, Teams mit Freigabe), Gebaeudestufen (Summe), Gebaeude-Unterhalt,
 *   Liga-Wert = Summe(Kasse + Marktwert des Kaders), Kaderstaerke oberes / unteres Viertel (Viertel nach der Staerke zum Saisonstart des Laufs A),
 *   Abstand Kasse oberes - unteres Viertel, Teams mit Kasse < 0, mit Kader unter dem Pflichtkader, mit Schulden.
 * Abbruch-Kriterien des Konzepts: Liga-Wert ausserhalb +-3 % gegen A; Kaderstaerke unteres Viertel um mehr als 1 % unter A;
 * mehr als zwei Teams unter dem Pflichtkader oder im Notkredit.
 */
import fs from "node:fs";

type Snap = { teamId: string; cash: number; marktwert: number; kader: number; staerke: number; schuld: number; gebaeude: Array<{ id: string; stufe: number }>; gebaeudeUnterhalt: number; bau?: { gesamt: number; verbaut: number; offen: number; termineMitFreigabe: number } };
type Lauf = { label: string; phasen: Record<string, { snap: Record<string, Snap> }> };

const args = process.argv.slice(2).filter((a) => !a.startsWith("--") && !a.endsWith(".md"));
const mdIdx = process.argv.indexOf("--md");
const mdOut = mdIdx > 0 ? process.argv[mdIdx + 1] : null;
const laeufe: Lauf[] = args.map((f) => JSON.parse(fs.readFileSync(f, "utf8")) as Lauf);
const A = laeufe[0]!;
const PFLICHT_KADER = 10;

const saisonPhasen = (l: Lauf) => Object.keys(l.phasen).filter((k) => /^s\d+_03_nach_spieltagen$/.test(k)).sort();
const start = (l: Lauf, s: string) => l.phasen[`${s}_02_saisonstart`]?.snap ?? l.phasen[`${s}_01_nach_draft`]?.snap;
const summe = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mittel = (xs: number[]) => (xs.length ? summe(xs) / xs.length : 0);
const f1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
const f2 = (v: number) => (Math.round(v * 100) / 100).toFixed(2);

const zeilen: string[] = [];
const out = (s: string) => {
  console.log(s);
  zeilen.push(s);
};

out(`| Saison | Lauf | Baufreigabe Σ C | davon verbaut C | Teams mit Freigabe | Gebäudestufen Σ | Unterhalt Σ C | Liga-Wert Σ C | Δ Liga-Wert | Stärke oberes Viertel | Stärke unteres Viertel | Δ unteres Viertel | Abstand Kasse oben − unten | Kasse < 0 | Kader < ${PFLICHT_KADER} | mit Schulden |`);
out("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const phase of saisonPhasen(A)) {
  const s = phase.slice(0, 2);
  const startA = start(A, s)!;
  const rang = Object.values(startA).sort((a, b) => b.staerke - a.staerke).map((t) => t.teamId);
  const viertel = Math.floor(rang.length / 4);
  const oben = new Set(rang.slice(0, viertel));
  const unten = new Set(rang.slice(-viertel));
  let ligaA = 0;
  let untenA = 0;
  for (const l of laeufe) {
    const sn = l.phasen[phase]?.snap;
    if (!sn) continue;
    const alle = Object.values(sn);
    const liga = summe(alle.map((t) => t.cash + t.marktwert));
    const st = (menge: Set<string>) => mittel(alle.filter((t) => menge.has(t.teamId)).map((t) => t.staerke));
    const ks = (menge: Set<string>) => mittel(alle.filter((t) => menge.has(t.teamId)).map((t) => t.cash));
    if (l === A) {
      ligaA = liga;
      untenA = st(unten);
    }
    out(
      `| ${s} | ${l.label} | ${f1(summe(alle.map((t) => t.bau?.gesamt ?? 0)))} | ${f1(summe(alle.map((t) => t.bau?.verbaut ?? 0)))} | ${alle.filter((t) => (t.bau?.gesamt ?? 0) > 0).length} | ${summe(alle.map((t) => summe(t.gebaeude.map((g) => g.stufe))))} | ${f1(summe(alle.map((t) => t.gebaeudeUnterhalt)))} | ${f1(liga)} | ${l === A ? "–" : `${f2(((liga - ligaA) / ligaA) * 100)} %`} | ${f2(st(oben))} | ${f2(st(unten))} | ${l === A ? "–" : `${f2(((st(unten) - untenA) / untenA) * 100)} %`} | ${f1(ks(oben) - ks(unten))} | ${alle.filter((t) => t.cash < 0).length} | ${alle.filter((t) => t.kader < PFLICHT_KADER).length} | ${alle.filter((t) => t.schuld > 0).length} |`,
    );
  }
}
if (mdOut) fs.writeFileSync(mdOut, `${zeilen.join("\n")}\n`);
